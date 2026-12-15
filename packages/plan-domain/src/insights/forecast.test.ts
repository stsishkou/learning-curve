import { describe, expect, test } from 'vitest'

import { MIN_LOGGED } from '../core/accuracy'
import { DAY, HOUR, parseLocal, startOfDay, toLocalString, weekday, ymd } from '../core/dates'
import { applyEdits, emptyEdits, type EventPatch } from '../core/edits'
import { isSession, referenceClass } from '../core/progress'
import { groupOf } from '../core/sittings'
import { studyTimeOf } from '../core/study-time'
import { windowsByDay } from '../core/study-window'
import type { Plan, PlanEvent } from '../core/types'
import { fixtureBase, itemAt } from '../fixtures'
import {
  coursePace,
  finishRange,
  forecastAccuracy,
  forecastPools,
  newCoursePace,
  paceForecast,
  restRatio,
} from './forecast'

const base = fixtureBase
const before = parseLocal('2026-11-22T00:00')
const studyOf = (calendar: string) =>
  base.events.filter((e) => e.calendar === calendar && isSession(e) && e.kind === 'study')
const certs = studyOf('certs')
const minutesOf = (e: PlanEvent) => (parseLocal(e.end) - parseLocal(e.start)) / 60_000

/** These sessions done, each logged at its planned length times the ratio paired with it. */
const took = (sessions: PlanEvent[], ratios: number[]) =>
  sessions.map((e, i): [string, EventPatch] => [
    e.uid,
    { done: true, actual: Math.round(minutesOf(e) * (ratios[i % ratios.length] ?? 1)) },
  ])

const planOf = (...patches: [string, EventPatch][][]): Plan =>
  applyEdits(base, { ...emptyEdits(), events: Object.fromEntries(patches.flat()) }).plan

const at = (ratio: number, plan = planOf(took(certs.slice(0, MIN_LOGGED), [ratio]))) =>
  paceForecast(plan, before, 'certs')

describe('paceForecast', () => {
  test('sessions that run a little long end the course on its planned day', () => {
    const forecast = at(1.05)
    expect(forecast.needed).toBeGreaterThan(forecast.remaining)
    expect(forecast.finish).toBe(forecast.planned)
  })

  test('work the days cannot hold moves the finish, and more of it moves it further', () => {
    const [double, triple] = [at(2), at(3)]
    expect(double.finish).toBeGreaterThan(double.planned ?? Infinity)
    expect(triple.finish).toBeGreaterThan(double.finish ?? Infinity)
  })

  test('a course that ends earlier is forecast earlier: what is over goes to the next days with room', () => {
    // The last week of the course is brought a week forward, onto days that hold sessions already.
    const sessions = base.events.filter((e) => e.calendar === 'certs' && isSession(e))
    const end = Math.max(...sessions.map((e) => parseLocal(e.start)))
    const lastWeek = sessions.filter((e) => parseLocal(e.start) >= end - 6 * DAY)
    const sooner = lastWeek.map((e): [string, EventPatch] => [
      e.uid,
      { start: toLocalString(parseLocal(e.start) - 7 * DAY), end: toLocalString(parseLocal(e.end) - 7 * DAY) },
    ])
    const moved = at(1.05, planOf(took(certs.slice(0, MIN_LOGGED), [1.05]), sooner))
    expect(moved.planned).toBeLessThan(at(1.05).planned ?? 0)
    expect(moved.finish).toBeLessThan(at(1.05).finish ?? 0)
  })

  test('a day off takes none of the work that is over', () => {
    const plain = at(2)
    const day = toLocalString(plain.finish ?? 0).slice(0, 10)
    const plan = planOf(took(certs.slice(0, MIN_LOGGED), [2]))
    const off = { ...plan, meta: { ...plan.meta, holidays: [...plan.meta.holidays, day] } }
    expect(paceForecast(off, before, 'certs').finish).toBeGreaterThan(plain.finish ?? Infinity)
  })
})

describe('finishRange', () => {
  test(`says nothing while fewer than ${MIN_LOGGED} sessions are logged in all`, () => {
    const plan = planOf(took(certs.slice(0, MIN_LOGGED - 1), [2]))
    expect(finishRange(plan, before, { calendar: 'certs' })).toBeNull()
    expect(finishRange(plan, before)).toBeNull()
  })

  test('without spread in its own logged times, both ends are the day the pace forecast gives', () => {
    const plan = planOf(took(certs.slice(0, MIN_LOGGED), [2]), took(studyOf('hfllm').slice(0, MIN_LOGGED), [1]))
    const range = finishRange(plan, before, { calendar: 'certs' })
    const day = paceForecast(plan, before, 'certs').finish
    expect(range).toEqual({ likely: day, late: day, scope: 'course' })
  })

  test('a spread puts nine in ten of the futures later than half of them', () => {
    const plan = planOf(took(certs.slice(0, MIN_LOGGED), [1, 3]))
    const range = finishRange(plan, before, { calendar: 'certs' })
    expect(range?.late).toBeGreaterThan(range?.likely ?? Infinity)
  })

  test('a long session weighs as much in the draw as the hours it covers, so the middle stays with the pace', () => {
    const [long, ...short] = certs.slice(0, MIN_LOGGED)
    const longer: [string, EventPatch][] = long
      ? [[long.uid, { end: toLocalString(parseLocal(long.start) + 5 * HOUR), done: true, actual: 5 * 60 * 3 }]]
      : []
    const plan = planOf(longer, took(short, [1]))
    const likely = finishRange(plan, before, { calendar: 'certs' })?.likely ?? 0
    expect(Math.abs(likely - (paceForecast(plan, before, 'certs').finish ?? 0))).toBeLessThanOrEqual(7 * DAY)
  })

  test('the fewer the logged sessions, the less sure the range: it carries the doubt about their typical ratio', () => {
    // The calendar is the same: certs has none logged and draws from 24 done hfllm sessions, of which 6 or all are logged.
    const done = studyOf('hfllm').slice(0, 4 * MIN_LOGGED)
    const width = (count: number) => {
      const unlogged = done.slice(count).map((e): [string, EventPatch] => [e.uid, { done: true }])
      const plan = planOf(took(done.slice(0, count), [1, 3]), unlogged)
      const range = finishRange(plan, before, { calendar: 'certs' })
      return (range?.late ?? 0) - (range?.likely ?? 0)
    }
    expect(width(MIN_LOGGED)).toBeGreaterThan(1.25 * width(4 * MIN_LOGGED))
  })

  test('the same seed gives the same range', () => {
    const plan = planOf(took(certs.slice(0, MIN_LOGGED), [1, 1.5, 3]))
    expect(finishRange(plan, before, { seed: 7 })).toEqual(finishRange(plan, before, { seed: 7 }))
  })

  test('a course with too few logged sessions of its own draws from those of every course', () => {
    const plan = planOf(took(certs.slice(0, MIN_LOGGED), [2]))
    const range = finishRange(plan, before, { calendar: 'hfllm' })
    expect(range?.scope).toBe('all')
    expect(finishRange(plan, before)?.scope).toBe('all')
  })

  test('a paced session already holds its pace: only the spread around it is drawn', () => {
    const paced = certs.slice(MIN_LOGGED).map((e): [string, EventPatch] => [e.uid, { paced: true }])
    const plan = planOf(took(certs.slice(0, MIN_LOGGED), [2]), paced)
    const day = paceForecast(plan, before, 'certs').finish
    expect(finishRange(plan, before, { calendar: 'certs' })).toMatchObject({ likely: day, late: day })
  })

  test('logged times older than about six months drop out', () => {
    const later = parseLocal('2027-07-01T00:00')
    const recent = studyOf('pypy').slice(-MIN_LOGGED)
    // The other courses' weeks did all their work, so the weeks ahead do all of theirs.
    const others = base.events
      .filter((e) => isSession(e) && e.calendar !== 'certs' && !recent.includes(e))
      .map((e): [string, EventPatch] => [e.uid, { done: true }])
    const [slow, even] = [3, 1].map((old) => planOf(took(certs.slice(0, MIN_LOGGED), [old]), took(recent, [1]), others))
    const range = finishRange(slow ?? base, later, { calendar: 'certs' })
    expect(range?.scope).toBe('all')
    expect(range).toEqual(finishRange(even ?? base, later, { calendar: 'certs' }))
  })
})

/** A sitting added to continue `session`, `minutes` long from `start` */
const sitting = (session: PlanEvent, uid: string, start: string, minutes: number, fields: Partial<PlanEvent>) => ({
  ...session,
  uid,
  start,
  end: toLocalString(parseLocal(start) + minutes * 60_000),
  from: session.uid,
  ...fields,
})

test('a finished group of three sittings counts as one logged session, an open one as none', () => {
  const root = itemAt(certs)
  const open = itemAt(certs, 1)
  const others = certs.slice(2, 1 + MIN_LOGGED)
  // 50 + 40 + 30 minutes on a 60-minute plan: ×2 as a whole, ×0.83, ×1.33 and ×2 sitting by sitting.
  const plan = applyEdits(base, {
    ...emptyEdits(),
    events: {
      ...Object.fromEntries(took(others, [2])),
      [root.uid]: { done: true, actual: 50, unfinished: true },
      [open.uid]: { done: true, actual: 25, unfinished: true },
    },
    added: [
      sitting(root, 'sitting-2@learning-curve', '2026-11-24T18:00', 30, { done: true, actual: 40, unfinished: true }),
      sitting(root, 'sitting-3@learning-curve', '2026-11-25T18:00', 15, { done: true, actual: 30 }),
      sitting(open, 'sitting-4@learning-curve', '2026-11-26T18:00', 30, { done: true, actual: 20, unfinished: true }),
    ],
  }).plan
  const forecast = paceForecast(plan, before, 'certs')
  expect(forecast.logged).toBe(MIN_LOGGED)
  expect(forecast.pace).toBeCloseTo(2)
  // Every draw is the ×2 of a whole session: no sitting's own ratio spreads the range.
  expect(finishRange(plan, before, { calendar: 'certs' })).toEqual({
    likely: forecast.finish,
    late: forecast.finish,
    scope: 'course',
  })
})

describe('one pool for the date and the range (SC-forecast-one-pool, SC-forecast-plan)', () => {
  test("a course's date and its range take one pace: its own from six logged, else every course's", () => {
    // Every certs session took twice its plan; hfllm has none of its own, so both of its numbers borrow ×2.
    const plan = planOf(took(certs.slice(0, MIN_LOGGED), [2]))
    const date = paceForecast(plan, before, 'hfllm')
    const planned = paceForecast(planOf(), before, 'hfllm')
    expect(date.basis).toBe('all')
    expect(date.needed).toBeCloseTo(2 * date.remaining)
    expect(date.finish).toBeGreaterThan(planned.finish ?? Infinity)
    expect(finishRange(plan, before, { calendar: 'hfllm' })).toEqual({
      likely: date.finish,
      late: date.finish,
      scope: 'all',
    })
    const own = paceForecast(plan, before, 'certs')
    expect(own.basis).toBe('course')
    expect(finishRange(plan, before, { calendar: 'certs' })).toMatchObject({ likely: own.finish, scope: 'course' })
  })

  test('below six logged sessions in all, the date is the plan at ×1 and there is no range', () => {
    const plan = planOf(took(certs.slice(0, MIN_LOGGED - 1), [3]))
    const forecast = paceForecast(plan, before, 'certs')
    expect(forecast.basis).toBe('plan')
    expect(forecast.needed).toBeCloseTo(forecast.remaining)
    expect(forecast.finish).toBe(forecast.planned)
    expect(finishRange(plan, before, { calendar: 'certs' })).toBeNull()
    expect(paceForecast(plan, before).basis).toBe('plan')
  })

  test('a forecast of several courses borrows when one of them does', () => {
    const plan = planOf(took(certs.slice(0, MIN_LOGGED), [1.5]))
    expect(paceForecast(plan, before).basis).toBe('all')
    expect(finishRange(plan, before)?.scope).toBe('all')
  })

  test('logged times older than the horizon leave the date as they leave the range', () => {
    const later = parseLocal('2027-07-01T00:00')
    const plan = planOf(took(certs.slice(0, MIN_LOGGED), [3]))
    const forecast = paceForecast(plan, later, 'certs')
    expect(forecast.basis).toBe('plan')
    expect(forecast.needed).toBeCloseTo(forecast.remaining)
  })

  test('a course with nothing open has no date, no range and no pace named (SC-forecast-finished)', () => {
    const every = base.events.filter((e) => e.calendar === 'certs' && isSession(e))
    const plan = planOf(took(every, [1.5]))
    expect(paceForecast(plan, before, 'certs')).toMatchObject({ finish: null, planned: null, basis: null })
    expect(finishRange(plan, before, { calendar: 'certs' })).toBeNull()
    expect(paceForecast(plan, before, 'hfllm').basis).toBe('all')
  })

  test('logged times older than the horizon leave the pace and its count as they leave the date (SC-forecast-horizon)', () => {
    const plan = planOf(took(certs.slice(0, MIN_LOGGED), [2]))
    const now = parseLocal('2026-12-20T00:00')
    expect(forecastAccuracy(plan, now, 'certs')).toMatchObject({ logged: MIN_LOGGED, done: MIN_LOGGED })
    expect(forecastAccuracy(plan, now, 'certs').pace).toBeCloseTo(2)
    expect(paceForecast(plan, now, 'certs')).toMatchObject({ logged: MIN_LOGGED, basis: 'course' })

    const later = parseLocal('2027-07-01T00:00')
    expect(forecastAccuracy(plan, later, 'certs')).toMatchObject({ done: 0, logged: 0, pace: null })
    expect(paceForecast(plan, later, 'certs')).toMatchObject({ pace: 1, logged: 0, basis: 'plan' })
  })
})

describe('one pace for Focus and Progress (SC-pace-focus)', () => {
  const labs = base.events.filter((e) => e.calendar === 'certs' && isSession(e) && e.kind === 'lab')

  test("a session is told its course's pace as Progress shows it: every kind of its sessions, not its own kind", () => {
    const plan = planOf(took(certs.slice(0, MIN_LOGGED), [1.5]), took(labs, [0.5]))
    const shown = forecastAccuracy(plan, before, 'certs')
    expect(coursePace(plan, before, 'certs')).toEqual({ pace: shown.pace, logged: shown.logged, basis: 'course' })
    expect(shown.logged).toBe(MIN_LOGGED + labs.length)
    expect(coursePace(plan, before, 'certs')?.pace).toBeCloseTo(paceForecast(plan, before, 'certs').pace, 9)
    expect(coursePace(plan, before, 'certs')?.pace).toBeLessThan(1.4)
  })

  test("a course with fewer than six of its own is told every course's pace, and nothing below six in all", () => {
    const plan = planOf(took(certs.slice(0, MIN_LOGGED), [2]))
    const every = forecastAccuracy(plan, before)
    expect(coursePace(plan, before, 'hfllm')).toEqual({ pace: every.pace, logged: every.logged, basis: 'all' })
    expect(coursePace(planOf(took(certs.slice(0, MIN_LOGGED - 1), [2])), before, 'certs')).toBeNull()
  })

  test('logged times older than the horizon leave the pace a session is told', () => {
    const plan = planOf(took(certs.slice(0, MIN_LOGGED), [2]))
    expect(coursePace(plan, parseLocal('2027-07-01T00:00'), 'certs')).toBeNull()
  })
})

test('New course offers the pace every course logged, and ×1 by plan below six (IN-pace-pool)', () => {
  expect(newCoursePace(planOf(took(certs.slice(0, MIN_LOGGED - 1), [1.5])), before)).toEqual({
    pace: 1,
    basis: 'plan',
    logged: MIN_LOGGED - 1,
  })
  const plan = planOf(took(certs.slice(0, MIN_LOGGED), [1.5]))
  const offered = newCoursePace(plan, before)
  expect(offered).toMatchObject({ basis: 'all', logged: MIN_LOGGED })
  expect(offered.pace).toBeCloseTo(1.5, 1)
  // The same pace a course with nothing logged of its own borrows for its forecast.
  expect(offered.pace).toBeCloseTo(at(1.5, plan).pace, 5)
})

describe('the rest of a session', () => {
  // Half the logged sessions took their plan and half twice it: the pool's pace is ×1.5, their typical ratio ×1.41.
  const plan = planOf(took(certs.slice(0, MIN_LOGGED), [1, 2]))
  const later = itemAt(certs, MIN_LOGGED)
  const withLater = (more: Partial<PlanEvent>): Plan => ({
    ...plan,
    events: plan.events.map((e) => (e.uid === later.uid ? { ...e, ...more } : e)),
  })
  const ratioOf = (of: Plan) => {
    const group = groupOf(of, later.uid)
    if (!group) throw new Error('no group')
    return restRatio(of, before, group)
  }
  const pace = forecastPools(plan, before).of('certs')?.pace ?? 0

  test("is booked at the pace of its course's pool, the one its forecast takes (PL-rest-pace)", () => {
    expect(pace).toBeCloseTo(1.5, 2)
    expect(ratioOf(plan)).toBeCloseTo(pace, 5)
    expect(ratioOf(plan)).not.toBeCloseTo(referenceClass(plan, later)?.typical.ratio ?? 0, 2)
  })

  test('takes that pace on the stated length a session keeps, and none on one a catch-up paced (PL-rest-pace)', () => {
    const planned = minutesOf(later)
    expect(ratioOf(withLater({ stated: 45 })) * planned).toBeCloseTo(45 * pace, 5)
    expect(ratioOf(withLater({ paced: true }))).toBe(1)
  })

  test('is booked as planned while too few sessions are logged', () => {
    expect(ratioOf(planOf(took(certs.slice(0, MIN_LOGGED - 1), [2])))).toBe(1)
  })
})

const certsWeekOf = (start: string) =>
  base.events.filter(
    (e) =>
      e.calendar === 'certs' &&
      isSession(e) &&
      e.start >= start &&
      parseLocal(e.start) < parseLocal(`${start}T00:00`) + 7 * DAY,
  )

const openCourses = (plan: Plan) => [
  ...new Set(plan.events.filter((e) => isSession(e) && !e.done && e.calendar !== 'personal').map((e) => e.calendar)),
]
const twoWeeksLater = (moment: string) => toLocalString(parseLocal(moment) + 14 * DAY)
/** Every study day from `now` to the last session of a course, or of the plan, that holds no open session of any course */
const freeDays = (plan: Plan, now: number, calendar?: string): string[] => {
  const booked = new Set(plan.events.filter((e) => isSession(e) && !e.done).map((e) => e.start.slice(0, 10)))
  const windows = windowsByDay(studyTimeOf(plan))
  const last = paceForecast(plan, now, calendar).planned ?? 0
  const days: string[] = []
  for (let day = startOfDay(now); day <= last; day += DAY) {
    const key = ymd(day)
    if (!booked.has(key) && !plan.meta.holidays.includes(key) && windows.has(weekday(day))) days.push(key)
  }
  return days
}
const withHolidays = (plan: Plan, days: readonly string[]): Plan => ({
  ...plan,
  meta: { ...plan.meta, holidays: [...plan.meta.holidays, ...days] },
})
/** The plan with every day a study day, so the study days from today are the days. */
const everyDay = (plan: Plan): Plan => ({
  ...plan,
  meta: {
    ...plan.meta,
    holidays: [],
    studyTime: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, from: '09:00', to: '21:00' })),
  },
})

/** Every day with two hours of room, and a budget that never binds */
const roomy = (plan: Plan): Plan => {
  const days = everyDay(plan)
  return { ...days, meta: { ...days.meta, dayLimit: 2, weeklyBudgetHours: 100 } }
}

/** The plan with only the certificates' sessions left open */
const certsAlone = (plan: Plan): Plan => ({
  ...plan,
  events: plan.events.filter((e) => e.calendar === 'certs' || !isSession(e) || e.done),
})
/** The plan with none of the certificates' sessions left open */
const certsDone = (plan: Plan): Plan => ({
  ...plan,
  events: plan.events.filter((e) => e.calendar !== 'certs' || !isSession(e) || e.done),
})

describe('the share of its work a week ahead does (SC-forecast-worked-hours, SC-forecast-worked-plan)', () => {
  const monday = parseLocal('2026-12-21T00:00')
  const weeks = ['2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14']
  /**
   * Each week's sessions: a share of their hours done, each logged at its planned length × `ratio`, and the rest
   * skipped. Without `logTimes` only the first is logged; from `from` on, a week's done sessions are logged, so the
   * weeks before it are no worked weeks. `also` are more patches.
   */
  const worked = (
    shares: number[],
    { ratio = 1, logTimes = true, from = 0, also = [] as [string, EventPatch][] } = {},
  ) =>
    planOf(
      also,
      ...weeks.map((start, i) => {
        const sessions = certsWeekOf(start)
        const total = sessions.reduce((sum, e) => sum + minutesOf(e), 0)
        let left = total * (shares[i % shares.length] ?? 1)
        return sessions.map((e): [string, EventPatch] => {
          const done = left >= minutesOf(e)
          left -= done ? minutesOf(e) : 0
          if (!done) return [e.uid, { done: true, skipped: true }]
          const logged = i >= from && (logTimes || e === certs[0])
          return [e.uid, logged ? { done: true, actual: Math.round(minutesOf(e) * ratio) } : { done: true }]
        })
      }),
    )

  test('below four worked weeks a week ahead does all its work, and the forecast says how many weeks there are', () => {
    const plan = worked([0.6])
    const forecast = paceForecast(plan, parseLocal('2026-12-14T00:00'))
    expect(forecast.week).toEqual({ basis: 'budget', weeks: 3, share: 1 })
  })

  test('from four, a week ahead does the mean share of its work the worked weeks did, so less finishes later', () => {
    const slow = paceForecast(worked([0.6]), monday)
    const full = paceForecast(worked([1]), monday)
    expect(slow.week).toMatchObject({ basis: 'worked', weeks: 4 })
    expect(slow.week.share).toBeCloseTo(0.6)
    expect(full.week).toEqual({ basis: 'worked', weeks: 4, share: 1 })
    expect(full.finish).toBe(full.planned)
    expect(slow.planned).toBe(full.planned)
    expect(slow.finish).toBeGreaterThan(full.finish ?? Infinity)
  })

  test("a week that did all it asked does it all ahead, however long its sessions took: the budget's dates and range", () => {
    for (const ratio of [0.8, 1.5]) {
      const four = worked([1], { ratio })
      const three = worked([1], { ratio, from: 1 })
      expect(paceForecast(four, monday).week).toEqual({ basis: 'worked', weeks: 4, share: 1 })
      expect(paceForecast(three, monday).week).toMatchObject({ basis: 'budget', weeks: 3 })
      for (const calendar of [undefined, ...openCourses(four)]) {
        expect(paceForecast(four, monday, calendar).finish).toBe(paceForecast(three, monday, calendar).finish)
      }
      expect(finishRange(four, monday)).toEqual(finishRange(three, monday))
    }
  })

  test("the share leaves (1 − share) of the budget's hours undone, which each later day pays at the share of its room", () => {
    // The certificates alone are left, so the plan pays one hour a day at a share of 0.5.
    const half = roomy(certsAlone(worked([0.5])))
    const budget = roomy(certsAlone(worked([0.5], { from: 1 })))
    expect(openCourses(half)).toEqual(['certs'])
    const forecast = paceForecast(half, monday)
    expect(forecast.week.share).toBe(0.5)
    const atBudget = paceForecast(budget, monday).finish ?? 0
    expect(forecast.finish).toBe(atBudget + Math.ceil(forecast.needed / 2 - 1e-9) * DAY)
  })

  test('two weeks off for the whole plan with its sessions left on them move no date: the plan studies on them', () => {
    const plan = worked([0.5])
    const first = parseLocal('2027-01-04T00:00')
    const january = Array.from({ length: 14 }, (_, i) => ymd(first + i * DAY))
    const off: Plan = { ...plan, meta: { ...plan.meta, holidays: [...plan.meta.holidays, ...january] } }
    expect(paceForecast(off, monday).week.share).toBe(0.5)
    for (const calendar of [undefined, ...openCourses(plan)]) {
      expect(paceForecast(off, monday, calendar).finish).toBe(paceForecast(plan, monday, calendar).finish)
    }
  })

  // So that the pace is each course's own, not the plan's, at a share where few sessions are done.
  const logged = took(studyOf('pypy').slice(-MIN_LOGGED), [1])

  // At a pace of ×1 with nothing over, the budget's date of a course, or of the plan, is its last session's day. The
  // certificates' sessions end on 23 Dec, so from then on they catch up on the free days: without them, every course's
  // budget's date comes after all of those days.

  test("a day off with nothing booked before every course's budget's date leaves every date where it was", () => {
    for (const share of [0.2, 0.5]) {
      const plan = certsDone(worked([share], { also: logged }))
      expect(paceForecast(plan, monday).week).toMatchObject({ basis: 'worked', share })
      const first = Math.min(...openCourses(plan).map((id) => paceForecast(plan, monday, id).planned ?? 0))
      const free = freeDays(plan, monday).filter((day) => parseLocal(`${day}T00:00`) < first)
      expect(free.length).toBeGreaterThanOrEqual(4)
      for (const calendar of [undefined, ...openCourses(plan)]) {
        const date = paceForecast(plan, monday, calendar).finish
        for (const day of free) {
          expect(paceForecast(withHolidays(plan, [day]), monday, calendar).finish).toBe(date)
          if (!calendar) continue
          const paused: Plan = {
            ...plan,
            calendars: plan.calendars.map((c) => (c.id === calendar ? { ...c, pauses: [{ from: day, to: day }] } : c)),
          }
          expect(paceForecast(paused, monday, calendar).finish).toBe(date)
        }
      }
    }
  })

  test('taking every study day with nothing booked off, at a share of 0.2, brings no date earlier', () => {
    const plan = worked([0.2], { also: logged })
    const free = freeDays(plan, monday)
    const off = withHolidays(plan, free)
    expect(free.length).toBeGreaterThanOrEqual(4)
    // The certificates end on 23 Dec by the budget, before any of the free days: those are days they catch up on, so
    // taking them off puts the certificates off, and the courses below them in the queue with them.
    expect(paceForecast(plan, monday, 'certs').planned).toBe(parseLocal('2026-12-23T00:00'))
    for (const calendar of [undefined, ...openCourses(plan)]) {
      expect(paceForecast(off, monday, calendar).finish).toBeGreaterThanOrEqual(
        paceForecast(plan, monday, calendar).finish ?? Infinity,
      )
    }
    expect(paceForecast(off, monday, 'certs').finish).toBeGreaterThan(
      paceForecast(plan, monday, 'certs').finish ?? Infinity,
    )
  })

  test("a course's pause that keeps its sessions on it moves none of its dates, at 0.2 or at 0.5", () => {
    for (const share of [0.2, 0.5]) {
      const plan = worked([share], { also: logged })
      const paused: Plan = {
        ...plan,
        calendars: plan.calendars.map((c) =>
          c.id === 'pypy' ? { ...c, pauses: [{ from: '2027-01-04', to: '2027-01-15' }] } : c,
        ),
      }
      for (const calendar of [undefined, ...openCourses(plan)]) {
        expect(paceForecast(paused, monday, calendar).finish).toBe(paceForecast(plan, monday, calendar).finish)
      }
    }
  })

  test('a break whose sessions moved past it moves every date by its length, once', () => {
    const start = parseLocal('2027-01-04T00:00')
    const days = Array.from({ length: 14 }, (_, i) => ymd(start + i * DAY))
    const later = (day: string) =>
      parseLocal(`${day}T00:00`) >= start ? ymd(parseLocal(`${day}T00:00`) + 14 * DAY) : day
    for (const share of [0.2, 0.5, 1]) {
      const plan = worked([share], { also: logged })
      // The days off after the break move with its sessions, so the weeks after it are the weeks before, two weeks on.
      const moved: Plan = {
        ...plan,
        meta: { ...plan.meta, holidays: [...plan.meta.holidays.map(later), ...days] },
        events: plan.events.map((e) =>
          isSession(e) && !e.done && parseLocal(e.start) >= start
            ? { ...e, start: twoWeeksLater(e.start), end: twoWeeksLater(e.end) }
            : e,
        ),
      }
      for (const calendar of [undefined, ...openCourses(plan)]) {
        const date = paceForecast(plan, monday, calendar).finish ?? 0
        expect(paceForecast(moved, monday, calendar).finish).toBe(date >= start ? date + 14 * DAY : date)
      }
    }
  })

  test('the plan ends with its last course, at any share and any pace: the courses pay their shortfalls in one pass (SC-forecast-plan-last)', () => {
    for (const share of [1, 0.5, 0.2]) {
      for (const ratio of [1, 1.5]) {
        const plan = worked([share], { ratio, also: logged })
        const dates = openCourses(plan).map((calendar) => paceForecast(plan, monday, calendar).finish ?? Infinity)
        expect(paceForecast(plan, monday).finish).toBe(Math.max(...dates))
      }
    }
  })

  test('where courses catch up in the same days, the one higher in the queue catches up first', () => {
    const plan = worked([0.5], { also: logged })
    const first = (id: string, other: string): Plan => ({
      ...plan,
      meta: { ...plan.meta, queue: [id, other, ...openCourses(plan).filter((c) => c !== id && c !== other)] },
    })
    for (const [id, other] of [
      ['hfllm', 'hfagents'],
      ['hfagents', 'hfllm'],
    ] as const) {
      const ahead = paceForecast(first(id, other), monday, id).finish ?? Infinity
      const behind = paceForecast(first(other, id), monday, id).finish ?? 0
      expect(ahead).toBeLessThan(behind)
    }
  })

  test('a course never finishes after the plan, at any share and any pace (SC-forecast-plan-last)', () => {
    for (const share of [1, 0.6, 0.3]) {
      for (const ratio of [0.5, 1, 1.5]) {
        const plan = worked([share], { ratio })
        const whole = paceForecast(plan, monday).finish ?? 0
        for (const calendar of openCourses(plan)) {
          expect(paceForecast(plan, monday, calendar).finish).toBeLessThanOrEqual(whole)
        }
      }
    }
    // One course quicker than its plan, another slower: the plan waits for the last of them all the same.
    const mixed = planOf(
      took(certs.slice(0, MIN_LOGGED), [0.5]),
      took(studyOf('hfllm').slice(0, MIN_LOGGED), [2]),
      took(studyOf('pypy').slice(0, MIN_LOGGED), [0.5]),
    )
    const whole = paceForecast(mixed, before).finish ?? 0
    for (const calendar of openCourses(mixed)) {
      expect(paceForecast(mixed, before, calendar).finish).toBeLessThanOrEqual(whole)
    }
  })

  test('a forecast by plan does all of each week ahead, whatever the worked weeks', () => {
    const plan = worked([0.6], { logTimes: false })
    const forecast = paceForecast(plan, monday)
    expect(forecast.basis).toBe('plan')
    expect(forecast.week).toEqual({ basis: 'budget', weeks: 4, share: 1 })
    expect(forecast.finish).toBe(forecast.planned)
  })

  test('each future draws its weeks from the worked ones: a spread of them spreads the range past the date', () => {
    const even = finishRange(worked([1]), monday)
    const spread = finishRange(worked([0.4, 1, 0.6, 1]), monday)
    const date = paceForecast(worked([0.4, 1, 0.6, 1]), monday)
    expect(even?.likely).toBe(even?.late)
    expect(spread?.late).toBeGreaterThan(spread?.likely ?? Infinity)
    expect(spread?.late).toBeGreaterThan(even?.late ?? Infinity)
    expect(Math.abs((spread?.likely ?? 0) - (date.finish ?? 0))).toBeLessThanOrEqual(7 * DAY)
    expect(finishRange(worked([0.4, 1, 0.6, 1]), monday)).toEqual(spread)
  })

  test('weeks that did none of their work give no date and no range, never the day the forecast gives up (SC-forecast-no-date)', () => {
    // The first logged session is on a Tuesday, so the worked weeks start the Monday after; the rest are in March.
    const first = certsWeekOf('2026-11-23').find((e) => e.start >= '2026-11-24')
    const idle = planOf(took(first ? [first] : [], [1]), took(studyOf('pypy').slice(-MIN_LOGGED), [1]))
    const now = parseLocal('2027-01-11T09:00')
    const forecast = paceForecast(idle, now)
    expect(forecast.week).toMatchObject({ basis: 'worked', share: 0 })
    expect(forecast.week.weeks).toBeGreaterThanOrEqual(4)
    expect(forecast.basis).not.toBeNull()
    expect(forecast.finish).toBeNull()
    expect(paceForecast(idle, now, 'hfllm').finish).toBeNull()
    expect(finishRange(idle, now)).toMatchObject({ beyond: true })
  })

  test('a date with one future in ten unfinished within three years has no range, and says so (SC-forecast-no-range)', () => {
    // Three weeks of four did nothing: a future that draws only those never finishes, about one in three of them.
    // Sessions logged in March make the pace a course's own, so the forecast is not by plan.
    const also = took(studyOf('pypy').slice(-MIN_LOGGED), [1])
    const plan = worked([0.5, 0, 0, 0], { also })
    const forecast = paceForecast(plan, monday)
    expect(forecast.week).toMatchObject({ basis: 'worked', weeks: 4 })
    expect(forecast.week.share).toBeCloseTo(0.125)
    expect(forecast.finish).not.toBeNull()
    expect(finishRange(plan, monday)).toEqual({ beyond: true, scope: forecast.basis })
    const even = finishRange(worked([0.5], { also }), monday)
    expect(even?.scope).toBe(forecast.basis)
    expect(even?.beyond).toBeUndefined()
    expect(even?.late).toBeLessThan(Infinity)
  })
})
