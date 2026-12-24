import { expect, test } from 'vitest'

import { applyChange, type PlanChange } from '../core/changes'
import { DAY, HOUR, mondayOf, parseLocal, startOfDay, toLocalString, ymd } from '../core/dates'
import { applyEdits, emptyEdits, parseEdits, type PlanEdits } from '../core/edits'
import { isSession } from '../core/progress'
import type { Plan, PlanEvent, WeekCapacity, WeekNote } from '../core/types'
import { fixtureNow, fixturePlan } from '../fixtures'
import { studyProgress } from './progress'
import { SPARE_EVERY, streakShown, studyStreak, weekBar, weekOutlook, weekStreak } from './streak'

test('every past study day of the fixture is done, so the run is as long as those days', () => {
  const streak = studyStreak(fixturePlan, fixtureNow)
  const studied = streak.days.filter((d) => d.day <= startOfDay(fixtureNow) && d.done > 0)
  expect(streak.current).toBe(studied.length)
  expect(streak.best).toBe(streak.current)
  expect(streak.days.length % 7).toBe(0)
})

test('a missed study day ends the run and a day with no session does not', () => {
  const missed = fixturePlan.events.find((e) => isSession(e) && e.done)
  if (!missed) throw new Error('The fixture has no done session')
  const day = startOfDay(parseLocal(missed.start))
  const plan = {
    ...fixturePlan,
    events: fixturePlan.events.map((e) =>
      isSession(e) && startOfDay(parseLocal(e.start)) === day ? { ...e, done: false } : e,
    ),
  }
  const before = studyStreak(fixturePlan, fixtureNow)
  const after = studyStreak(plan, fixtureNow)
  expect(after.current).toBeLessThan(before.current)
  expect(studyStreak(fixturePlan, fixtureNow + 3 * DAY).current).toBeLessThanOrEqual(before.current)
})

// Mondays of the weeks the tests lay out: 2 Nov 2026 is week 0.
const WEEK0 = parseLocal('2026-11-02T00:00')
const mondayAt = (week: number) => WEEK0 + week * 7 * DAY

const sessionAt = (uid: string, start: number, extra: Partial<PlanEvent> = {}): PlanEvent => ({
  uid,
  calendar: 'c',
  title: `Тема ${uid}`,
  start: toLocalString(start),
  end: toLocalString(start + HOUR),
  description: '',
  kind: 'study',
  availability: 'busy',
  ...extra,
})

/** A week of one-hour sessions, `planned` of them, the first `done` ticked: Monday to Friday at 10:00, then 11:00. */
const week = (n: number, planned: number, done = 0): PlanEvent[] =>
  Array.from({ length: planned }, (_, i) =>
    sessionAt(
      `w${n}-${i}`,
      mondayAt(n) + (i % 5) * DAY + (10 + Math.floor(i / 5)) * HOUR,
      i < done ? { done: true } : {},
    ),
  )

const planOf = (
  events: PlanEvent[],
  extra: { holidays?: string[]; weekNotes?: WeekNote[]; weekCapacity?: Record<string, WeekCapacity> } = {},
): Plan => ({
  meta: {
    ...fixturePlan.meta,
    weeklyBudgetHours: 12,
    holidays: extra.holidays ?? [],
    ...(extra.weekCapacity ? { weekCapacity: extra.weekCapacity } : {}),
  },
  calendars: [{ id: 'c', name: 'Курс', color: '#336699', isNew: false }],
  events,
  ...(extra.weekNotes ? { weekNotes: extra.weekNotes } : {}),
})

// Saturday noon of week `n`: the week is under way and its sessions are over.
const saturdayOf = (n: number) => mondayAt(n) + 5 * DAY + 12 * HOUR

const note = (n: number, planned: number, done: number): WeekNote => ({
  week: ymd(mondayAt(n)),
  note: '',
  planned,
  done,
  spent: done,
  missed: 0,
  skipped: 0,
  goals: 0,
  goalsMet: 0,
})

test('a week counts toward the run once half of its plan is done (REW-week-bar)', () => {
  expect(weekBar(planOf(week(0, 6, 3)), mondayAt(0))).toMatchObject({ plan: 6, bar: 3, done: 3, met: true })
  expect(weekBar(planOf(week(0, 6, 2)), mondayAt(0))).toMatchObject({ bar: 3, done: 2, met: false })
  expect(weekStreak(planOf([...week(0, 6, 3), ...week(1, 4, 2)]), saturdayOf(1)).current).toBe(2)
})

test('a week needs a done session, however small its bar; hours a review kept stand for theirs (REW-week-bar)', () => {
  const end = toLocalString(mondayAt(0) + 10.5 * HOUR)
  const half = (extra: Partial<PlanEvent> = {}) => [sessionAt('h', mondayAt(0) + 10 * HOUR, { end, ...extra })]
  expect(weekBar(planOf(half()), mondayAt(0))).toMatchObject({ bar: 0.25, done: 0, met: false })
  expect(weekBar(planOf(half({ done: true })), mondayAt(0))).toMatchObject({ bar: 0.25, done: 0.5, met: true })
  expect(weekBar(planOf(half({ done: true, skipped: true })), mondayAt(0))).toMatchObject({ done: 0, met: false })
  // Ticked when the week was reviewed and opened again since: the review's done hours still count.
  const reopened = planOf(half(), { weekNotes: [note(0, 0.5, 0.5)] })
  expect(weekBar(reopened, mondayAt(0))).toMatchObject({ bar: 0.25, done: 0.5, met: true })
})

test("a week's bar is never more than half its budget, which a weekday off lowers by a fifth (REW-week-bar)", () => {
  expect(weekBar(planOf(week(0, 14, 6)), mondayAt(0))).toMatchObject({ plan: 14, budget: 12, bar: 6, met: true })
  const holiday = planOf(week(0, 10, 5), { holidays: [ymd(mondayAt(0) + 2 * DAY)] })
  expect(weekBar(holiday, mondayAt(0))).toMatchObject({ plan: 10, budget: 9.5, bar: 4.75, met: true })
  // A week the person lowered counts at its lowered capacity: its bar is half of the plan or the capacity, the less.
  const lowered = { weekCapacity: { [ymd(mondayAt(0))]: { share: 0.5 } } }
  expect(weekBar(planOf(week(0, 10, 3), lowered), mondayAt(0))).toMatchObject({
    plan: 10,
    budget: 6,
    bar: 3,
    met: true,
  })
  expect(weekBar(planOf(week(0, 4, 1), lowered), mondayAt(0))).toMatchObject({ plan: 4, budget: 6, bar: 2, met: false })
})

test('a reviewed week keeps the plan its review kept, and never fewer done hours (REW-week-kept)', () => {
  // Week 0 planned 10 hours when it was reviewed; eight of its missed sessions moved on to week 1 since.
  const moved = planOf([...week(0, 2, 2), ...week(1, 8)], { weekNotes: [note(0, 10, 2)] })
  expect(weekBar(moved, mondayAt(0))).toMatchObject({ plan: 10, bar: 5, done: 2, met: false })
  const ticked = planOf(week(0, 6, 4), { weekNotes: [note(0, 6, 5)] })
  expect(weekBar(ticked, mondayAt(0))).toMatchObject({ done: 5, met: true })
})

test('a week with nothing planned, or no budget, neither adds to the run nor ends it (REW-week-empty)', () => {
  const offs = [0, 1, 2, 3, 4].map((d) => ymd(mondayAt(1) + d * DAY))
  const plan = planOf([...week(0, 4, 4), ...week(2, 4, 4), ...week(3, 4, 4)])
  const streak = weekStreak(plan, saturdayOf(3))
  expect(streak.weeks.map((w) => w.state)).toEqual(['met', 'empty', 'met', 'met'])
  expect(streak.current).toBe(3)
  const saturday = sessionAt('sat', mondayAt(1) + 5 * DAY + 10 * HOUR)
  const weekendOnly = planOf([...week(0, 4, 4), saturday, ...week(2, 4, 4)], { holidays: offs })
  expect(weekStreak(weekendOnly, saturdayOf(2)).weeks.map((w) => w.state)).toEqual(['met', 'empty', 'met'])
})

test('a week of sick leave over its weekdays and a paused week neither count nor break the run; off, the count is kept but not shown (REW-away-week, REW-streak-pause, REW-streak-off)', () => {
  // met, paused (nothing done), sick all week (nothing done), met: the run is 2 and the spare week is still unspent
  const events = [...week(0, 4, 4), ...week(1, 4, 0), ...week(2, 4, 0), ...week(3, 4, 4)]
  const base = planOf(events)
  const sick = { id: 'sick', kind: 'sick' as const, from: ymd(mondayAt(2)), to: ymd(mondayAt(2) + 6 * DAY) }
  const plan: Plan = {
    ...base,
    meta: { ...base.meta, days: [sick], streak: { paused: [ymd(mondayAt(1))] } },
  }
  const streak = weekStreak(plan, saturdayOf(3))
  expect(streak.weeks.map((w) => w.state)).toEqual(['met', 'paused', 'empty', 'met'])
  expect(streak.current).toBe(2)
  expect(streak.spare.ready).toBe(true)
  expect(studyProgress(plan, saturdayOf(3)).weeks).toBe(2)
  const hidden: Plan = { ...plan, meta: { ...plan.meta, streak: { ...plan.meta.streak, off: true } } }
  expect(streakShown(hidden)).toBe(false)
  expect(studyProgress(hidden, saturdayOf(3)).weeks).toBe(0)
  expect(weekStreak(hidden, saturdayOf(3)).current).toBe(2)
})

test("the answer's week is on track while its sessions still to come could meet its bar, whatever the plan behind it (PRG-answer)", () => {
  // Week 1 plans 6 h, a bar of 3 h, with 1 h done; weeks before it left a lot undone.
  const plan = planOf([...week(0, 10, 0), ...week(1, 6, 1)])
  const wednesday = mondayAt(1) + 2 * DAY + 12 * HOUR
  expect(weekOutlook(plan, wednesday)).toMatchObject({ done: 1, bar: 3, left: 2, onTrack: true })
  const friday = mondayAt(1) + 4 * DAY + 12 * HOUR
  expect(weekOutlook(plan, friday)).toMatchObject({ done: 1, left: 0, onTrack: false })
})

test('the current week adds to the run once met and never ends it (REW-week-open)', () => {
  const open = weekStreak(planOf([...week(0, 4, 4), ...week(1, 6, 1)]), mondayAt(1) + 2 * DAY)
  expect(open.current).toBe(1)
  expect(open.thisWeek).toMatchObject({ state: 'open', bar: 3, done: 1 })
  const met = weekStreak(planOf([...week(0, 4, 4), ...week(1, 6, 3)]), mondayAt(1) + 2 * DAY)
  expect(met.current).toBe(2)
  expect(met.thisWeek?.state).toBe('met')
})

test('a short week is a spare week while the run is above 0, one in eight weeks (REW-spare)', () => {
  // met, met, short (spare), met, met, short (the spare is spent: the run ends), met
  const plan = planOf([
    ...week(0, 4, 4),
    ...week(1, 4, 4),
    ...week(2, 4, 1),
    ...week(3, 4, 4),
    ...week(4, 4, 4),
    ...week(5, 4, 0),
    ...week(6, 4, 4),
  ])
  const streak = weekStreak(plan, saturdayOf(6))
  expect(streak.weeks.map((w) => w.state)).toEqual(['met', 'met', 'spare', 'met', 'met', 'short', 'met'])
  expect(streak.current).toBe(1)
  expect(streak.best).toBe(4)
  expect(streak.spare).toEqual({ ready: false, used: mondayAt(2), back: mondayAt(2 + SPARE_EVERY) })
})

test('the spare week is back eight weeks after the week it kept (REW-spare)', () => {
  const events = [...week(0, 4, 4), ...week(1, 4, 0)]
  for (let n = 2; n < 9; n++) events.push(...week(n, 4, 4))
  events.push(...week(9, 4, 0), ...week(10, 4, 4))
  const streak = weekStreak(planOf(events), saturdayOf(10))
  expect(streak.weeks.at(1)?.state).toBe('spare')
  expect(streak.weeks.at(9)?.state).toBe('spare')
  expect(streak.current).toBe(9)
  expect(streak.spare).toEqual({ ready: false, used: mondayAt(9), back: mondayAt(9 + SPARE_EVERY) })
})

test('a short week with no run spends no spare week (REW-spare)', () => {
  const streak = weekStreak(planOf([...week(0, 4, 0), ...week(1, 4, 4)]), saturdayOf(1))
  expect(streak.weeks.map((w) => w.state)).toEqual(['short', 'met'])
  expect(streak.spare).toEqual({ ready: true, used: null, back: null })
  expect(streak.current).toBe(1)
})

test('a plan with no session has no week and no run', () => {
  expect(weekStreak(planOf([]), saturdayOf(0))).toMatchObject({ current: 0, best: 0, weeks: [], thisWeek: null })
})

test('a skipped session is not done hours', () => {
  const skipped = planOf(week(0, 4, 4).map((e, i) => (i < 3 ? { ...e, skipped: true } : e)))
  expect(weekBar(skipped, mondayAt(0))).toMatchObject({ done: 1, met: false })
})

const skip = (e: PlanEvent): PlanEvent => (e.done === true ? e : { ...e, done: true, skipped: true })

/** The instant of a Minsk wall-clock moment, as `applyChange` takes its clock */
const instant = (wall: number) => wall - 3 * HOUR

/** Moves the open sessions of week `from` to week `to`, at `at` (Minsk wall clock), one a day from its Monday */
function moveOn(base: Plan, edits: PlanEdits, from: number, to: number, at: number): PlanEdits {
  const open = applyEdits(base, edits).plan.events.filter(
    (e) => isSession(e) && e.done !== true && mondayOf(parseLocal(e.start)) === mondayAt(from),
  )
  return open.reduce((sofar, e, i) => {
    const start = mondayAt(to) + (i % 6) * DAY + (14 + Math.floor(i / 6)) * HOUR
    const patch = { start: toLocalString(start), end: toLocalString(start + HOUR) }
    return applyChange(base, sofar, { type: 'event.patch', uid: e.uid, patch }, instant(at))
  }, edits)
}

test('sessions of two missed weeks moved on end the run, as skipping them would (REW-week-frozen)', () => {
  const base = planOf([...week(0, 4, 4), ...week(1, 4, 4), ...week(2, 4), ...week(3, 4)])
  // Each Monday morning the week before's open sessions go on to the week that has begun.
  const once = moveOn(base, emptyEdits(), 2, 3, mondayAt(3) + 9 * HOUR)
  const twice = moveOn(base, once, 3, 4, mondayAt(4) + 9 * HOUR)
  const moved = weekStreak(applyEdits(base, twice).plan, saturdayOf(4))
  expect(moved.weeks.map((w) => w.state)).toEqual(['met', 'met', 'spare', 'short', 'empty'])
  expect(moved.current).toBe(0)
  const skipped = weekStreak({ ...base, events: base.events.map(skip) }, saturdayOf(4))
  expect(skipped.weeks.slice(0, 4).map((w) => w.state)).toEqual(['met', 'met', 'spare', 'short'])
  expect(skipped.current).toBe(moved.current)
  const stored = JSON.stringify(twice)
  expect(parseEdits(JSON.parse(stored))).toEqual(twice)
})

test("a session added after the week's Monday raises no bar; one added before it does (REW-week-frozen)", () => {
  const base = planOf(week(0, 2, 1))
  const start = mondayAt(0) + 2 * DAY + 14 * HOUR
  const event = { calendar: 'c', title: 'Ещё', start: toLocalString(start), end: toLocalString(start + 4 * HOUR) }
  const add: PlanChange = { type: 'event.add', event: { ...event, description: '', availability: 'busy' } }
  const late = applyChange(base, emptyEdits(), add, instant(mondayAt(0) + DAY))
  expect(weekBar(applyEdits(base, late).plan, mondayAt(0))).toMatchObject({ plan: 2, bar: 1, done: 1, met: true })
  const early = applyChange(base, emptyEdits(), add, instant(mondayAt(0) - DAY))
  expect(weekBar(applyEdits(base, early).plan, mondayAt(0))).toMatchObject({ plan: 6, bar: 3, met: false })
})
