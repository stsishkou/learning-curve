import { DEFAULT_CONFIG, buildPlan } from '@lc/plan-content'
import {
  DAY,
  HOUR,
  mondayOf,
  occurrences,
  parseLocal,
  spanOf,
  studyDayOf,
  toLocalString,
  weekBudget,
  weekday,
  weeklyHours,
  windowsByDay,
  ymd,
  type BusyBlock,
  type Plan,
  type PlanChange,
  type PlanEvent,
  type SessionMove,
  applyChange,
  applyEdits,
  blockedDays,
  emptyEdits,
  isSession,
} from '@lc/plan-domain'
import { fixtureNow, fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import { pullStep } from '@lc/plan-domain/focus'
import { easeWeeks, planOutlook, returnOffer } from '@lc/plan-domain/insights'
import {
  RHYTHMS,
  frozenUntil,
  soundSlot,
  WORK_DAYS,
  movingSessions,
  rebalanceOptions,
  planRebalance,
  rebalanceChange,
  roomOf,
  studyTimeOf,
  windowsOn,
  type RebalanceRequest,
  type RebalanceResult,
} from '@lc/plan-domain/rebalance'
import { describe, expect, test } from 'vitest'

import { solveLp } from './solver'

const MONDAY = parseLocal('2026-12-07T00:00')
const BEFORE_IT = parseLocal('2026-12-07T08:00')

/** A small seeded generator (mulberry32), so every failing case can be replayed. */
function random(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

const event = (calendar: string, uid: string, start: number, length: number, extra: Partial<PlanEvent> = {}) => ({
  uid,
  calendar,
  title: `${calendar} ${uid}`,
  start: toLocalString(start),
  end: toLocalString(start + length),
  description: '',
  kind: 'study' as const,
  availability: 'busy' as const,
  ...extra,
})

const planOf = (events: PlanEvent[], holidays: string[] = [], calendars = 3): Plan => ({
  meta: {
    title: 'Generated',
    version: 1,
    timezone: 'Europe/Minsk',
    generated: '2026-11-22',
    weeklyBudgetHours: 12,
    holidays,
    planEnd: '2027-12-31',
  },
  calendars: Array.from({ length: calendars }, (_, i) => ({
    id: `c${i}`,
    name: `Course ${i}`,
    color: '#2F5BEA',
    isNew: false,
  })),
  events,
})

/** `count` sessions of `c0`, one a weekday from `from`, a lab now and then. */
function course(count: number, next: () => number, from = MONDAY): PlanEvent[] {
  const sessions: PlanEvent[] = []
  let day = from
  for (let i = 0; i < count; i++) {
    while (weekday(day) % 6 === 0) day += DAY
    const lab = next() < 0.15
    const hour = lab ? 11 : 11 + Math.floor(next() * 3)
    sessions.push(
      event('c0', `c0-${String(i).padStart(3, '0')}`, day + hour * HOUR, (lab ? 2 : 1) * HOUR, {
        kind: lab ? 'lab' : 'study',
      }),
    )
    day += DAY
  }
  return sessions
}

/** A plan of 2–4 calendars: `c0` is re-balanced, the others are fixed ground, with holidays now and then. */
function generated(seed: number): { plan: Plan; request: RebalanceRequest } {
  const next = random(seed)
  const calendars = 2 + Math.floor(next() * 3)
  const sessions = course(10 + Math.floor(next() * 31), next)
  const fixed: PlanEvent[] = []
  for (let c = 1; c < calendars; c++) {
    for (let k = 0; k < 20; k++) {
      const day = MONDAY + Math.floor(next() * 70) * DAY
      if (weekday(day) % 6 === 0) continue
      const hour = 9 + Math.floor(next() * 7)
      fixed.push(
        event(`c${c}`, `c${c}-${k}`, day + hour * HOUR, HOUR, { availability: next() < 0.2 ? 'free' : 'busy' }),
      )
    }
  }
  const holidays = Array.from({ length: Math.floor(next() * 3) }, () => ymd(MONDAY + Math.floor(next() * 40) * DAY))
  const deadlineMode = next() < 0.5
  const perDay = itemAt(RHYTHMS, Math.floor(next() * RHYTHMS.length))
  const request: RebalanceRequest = {
    calendar: 'c0',
    from: '2026-12-07',
    deadline: deadlineMode ? ymd(MONDAY + Math.ceil(sessions.length * 1.2) * DAY) : undefined,
    target: deadlineMode ? { mode: 'deadline' } : { mode: 'rhythm', perDay },
    overBudget: next() < 0.3,
    windows: windowsOn(WORK_DAYS, next() < 0.5 ? { from: '11:00', to: '14:00' } : { from: '10:00', to: '15:00' }),
  }
  return { plan: planOf([...sessions, ...fixed], holidays, calendars), request }
}

const rebalance = (plan: Plan, request: RebalanceRequest, now = BEFORE_IT, busy: BusyBlock[] = []) =>
  planRebalance(plan, request, now, busy, solveLp)

const withMoves = (plan: Plan, moves: SessionMove[]): Plan => {
  const to = new Map(moves.map((m) => [m.uid, m]))
  return {
    ...plan,
    events: plan.events.map((e) => {
      const move = to.get(e.uid)
      return move ? { ...e, start: move.start, end: move.end } : e
    }),
  }
}

/** Every rule a re-balanced calendar must keep, checked on the plan with the moves applied. */
function expectValid(plan: Plan, request: RebalanceRequest, result: RebalanceResult, now: number, busy: BusyBlock[]) {
  const before = movingSessions(plan, request)
  const after = withMoves(plan, result.moves)
  const moving = new Set(before.map((e) => e.uid))
  const sessions = after.events.filter((e) => moving.has(e.uid))
  const moved = new Set(result.moves.map((m) => m.uid))

  // The order of the course is kept.
  const byStart = sessions.toSorted((a, b) => a.start.localeCompare(b.start) || a.uid.localeCompare(b.uid))
  expect(byStart.map((e) => e.uid)).toEqual(before.map((e) => e.uid))

  const away = new Set(busy.filter((b) => b.allDay).map((b) => ymd(b.s)))
  const end = parseLocal('2028-01-01T00:00')
  const others = occurrences(after, MONDAY, end, new Set()).filter(
    (o) => !moving.has(o.uid) && !o.allDay && o.availability !== 'free',
  )
  const byDay = windowsByDay(request.windows)
  for (const e of sessions.filter((s) => moved.has(s.uid))) {
    const s = parseLocal(e.start)
    const t = parseLocal(e.end)
    const dayStart = studyDayOf(s, byDay)
    const day = ymd(dayStart)
    expect(after.meta.holidays, e.uid).not.toContain(day)
    expect(away.has(day), e.uid).toBe(false)
    expect(
      request.windows.some((w) => w.day === weekday(dayStart)),
      `${e.uid} on ${day}`,
    ).toBe(true)
    expect(s, e.uid).toBeGreaterThanOrEqual(now)
    const inside = request.windows.some((w) => {
      const { open, close } = spanOf(w)
      return w.day === weekday(dayStart) && s - dayStart >= open * 60_000 && t - dayStart <= close * 60_000
    })
    expect(inside, `${e.uid} at ${e.start} inside one study window`).toBe(true)
    const clash = [...others, ...busy.filter((b) => !b.allDay)].find((o) => o.s < t && s < o.e)
    expect(clash, `${e.uid} at ${e.start}`).toBeUndefined()
    const twin = sessions.find((o) => o.uid !== e.uid && o.start < e.end && e.start < o.end)
    expect(twin, `${e.uid} at ${e.start}`).toBeUndefined()
  }

  if (!request.overBudget && result.report.unplaced === 0) {
    const total = weeklyHours(after)
    const without = weeklyHours({ ...after, events: after.events.filter((e) => !moving.has(e.uid)) })
    for (const [week, hours] of Object.entries(total)) {
      if (week < ymd(mondayOf(MONDAY))) continue
      expect(hours, week).toBeLessThanOrEqual(Math.max(12, without[week] ?? 0) + 1e-6)
    }
  }
}

const SEEDS = [1, 2, 3, 4, 5, 6]

// A level may take its two seconds, and a case solves up to three rounds of them.
describe('planRebalance on generated plans', { timeout: 20_000 }, () => {
  test.each(SEEDS)('seed %i keeps the order, the room, the budget and the study hours', async (seed) => {
    const { plan, request } = generated(seed)
    const result = await rebalance(plan, request)
    expectValid(plan, request, result, BEFORE_IT, [])
    const change = rebalanceChange(result, request.calendar)
    if (change) expect(() => applyChange(plan, emptyEdits(), change, BEFORE_IT)).not.toThrow()
  })

  test.each(SEEDS.slice(0, 3))('seed %i: asking again moves nothing, and the same answer comes twice', async (seed) => {
    const { plan, request } = generated(seed)
    const first = await rebalance(plan, request)
    expect(await rebalance(plan, request)).toEqual(first)
    const again = await rebalance(withMoves(plan, first.moves), request)
    if (first.report.unplaced === 0) expect(again.moves).toEqual([])
  })
})

describe('planRebalance in particular cases', () => {
  test('a course that starts later keeps its start, however far the deadline', async () => {
    const start = MONDAY + 28 * DAY
    const sessions = course(10, random(7), start)
    const plan = planOf(sessions)
    for (const deadline of ['2027-01-29', '2027-03-31']) {
      const request: RebalanceRequest = {
        calendar: 'c0',
        from: '2026-12-07',
        deadline,
        target: { mode: 'deadline' },
        overBudget: false,
        windows: windowsOn(WORK_DAYS, { from: '11:00', to: '14:00' }),
      }
      // oxlint-disable-next-line no-await-in-loop -- two deadlines, one after the other
      const result = await rebalance(plan, request)
      const first = withMoves(plan, result.moves)
        .events.map((e) => e.start)
        .toSorted()[0]
      expect(first?.slice(0, 10), deadline).toBe(ymd(start))
    }
  })

  test('never on another busy event, a holiday, a day away or a weekend', async () => {
    const next = random(42)
    const sessions = course(12, next)
    const meeting = event('c1', 'meeting', parseLocal('2026-12-08T11:00'), 3 * HOUR)
    const plan = planOf([...sessions, meeting], ['2026-12-09'])
    const busy: BusyBlock[] = [
      { title: 'Trip', s: parseLocal('2026-12-10T00:00'), e: parseLocal('2026-12-11T00:00'), allDay: true },
      { title: 'Call', s: parseLocal('2026-12-11T11:00'), e: parseLocal('2026-12-11T12:30') },
    ]
    const request: RebalanceRequest = {
      calendar: 'c0',
      from: '2026-12-07',
      target: { mode: 'rhythm', perDay: 2 },
      overBudget: false,
      windows: windowsOn(WORK_DAYS, { from: '11:00', to: '14:00' }),
    }
    const result = await rebalance(plan, request, BEFORE_IT, busy)
    expect(result.report.unplaced).toBe(0)
    expectValid(plan, request, result, BEFORE_IT, busy)
    expect(result.report.reasons).toContainEqual({ kind: 'days-off', days: ['2026-12-09', '2026-12-10'] })
  })

  test('at half a session a day the sessions are two study days apart', async () => {
    const plan = planOf(course(10, () => 0.5))
    const request: RebalanceRequest = {
      calendar: 'c0',
      from: '2026-12-07',
      target: { mode: 'rhythm', perDay: 1 / 2 },
      overBudget: false,
      windows: windowsOn(WORK_DAYS, { from: '11:00', to: '14:00' }),
    }
    const result = await rebalance(plan, request)
    const room = roomOf(plan, request, movingSessions(plan, request), BEFORE_IT, [])
    const index = new Map(room.days.map((d) => [d.day, d.index]))
    const days = movingSessions(withMoves(plan, result.moves), request).map((e) => index.get(e.start.slice(0, 10)) ?? 0)
    expect(days.slice(1).map((d, i) => d - (days[i] ?? 0))).toEqual(Array.from({ length: 9 }, () => 2))
  })

  test('a session at 21:00 whose day stays keeps 21:00, and reviews never move', async () => {
    const sessions = course(8, () => 0.5)
    const late = event('c0', 'c0-late', parseLocal('2026-12-17T21:00'), HOUR)
    const review = event('c0', 'c0-review', parseLocal('2026-12-08T13:00'), HOUR / 2, { kind: 'review' })
    const plan = planOf([...sessions.filter((e) => !e.start.startsWith('2026-12-17')), late, review])
    const request: RebalanceRequest = {
      calendar: 'c0',
      from: '2026-12-07',
      target: { mode: 'rhythm', perDay: 1 },
      overBudget: false,
      windows: windowsOn(WORK_DAYS, { from: '11:00', to: '14:00' }),
    }
    const { moves } = await rebalance(plan, request)
    expect(moves.map((m) => m.uid)).not.toContain('c0-late')
    expect(moves.map((m) => m.uid)).not.toContain('c0-review')
  })

  test('hours the person names take in every session that stands outside them, and each says why', async () => {
    const sessions = course(8, () => 0.5)
    const plan = planOf(sessions)
    const request: RebalanceRequest = {
      calendar: 'c0',
      from: '2026-12-07',
      target: { mode: 'rhythm', perDay: 1 },
      overBudget: false,
      windows: windowsOn(WORK_DAYS, { from: '15:00', to: '18:00' }),
    }
    const kept = await rebalance(plan, request)
    expect(kept.moves).toEqual([])
    const { moves, report } = await rebalance(plan, { ...request, intoHours: true })
    expect(moves.map((m) => m.uid)).toEqual(sessions.map((e) => e.uid))
    expect(moves.every((m) => m.start.slice(11) >= '15:00' && m.end.slice(11) <= '18:00')).toBe(true)
    expect(moves.map((m, i) => m.start.slice(0, 10) === sessions[i]?.start.slice(0, 10))).not.toContain(false)
    expect(new Set(Object.values(report.causes))).toEqual(new Set(['outside-hours']))
  })

  test('a calendar with nothing left to move returns no moves and says so', async () => {
    const plan = planOf(course(5, () => 0.5).map((e) => ({ ...e, done: true })))
    const request: RebalanceRequest = {
      calendar: 'c0',
      from: '2026-12-07',
      target: { mode: 'rhythm', perDay: 1 },
      overBudget: false,
      windows: windowsOn(WORK_DAYS, { from: '11:00', to: '14:00' }),
    }
    const result = await rebalance(plan, request)
    expect(result.moves).toEqual([])
    expect(result.report.reasons).toEqual([{ kind: 'nothing-to-move' }])
  })

  test('a session missed earlier today goes to a slot that is still ahead', async () => {
    const plan = planOf(course(6, () => 0))
    // The first session is a lab, 11:00 to 13:00: by 13:10 it is over, not under way.
    const now = parseLocal('2026-12-07T13:10')
    const request: RebalanceRequest = {
      calendar: 'c0',
      from: '2026-12-07',
      target: { mode: 'rhythm', perDay: 1 },
      overBudget: false,
      windows: windowsOn(WORK_DAYS, { from: '11:00', to: '14:00' }),
    }
    const result = await rebalance(plan, request, now)
    const missed = result.moves.find((m) => m.uid === 'c0-000')
    expect(missed && parseLocal(missed.start)).toBeGreaterThanOrEqual(now)
    expectValid(plan, request, result, now, [])
  })

  test('refuses more than 300 sessions', async () => {
    const plan = planOf(course(301, () => 0.5))
    const request: RebalanceRequest = {
      calendar: 'c0',
      from: '2026-12-07',
      target: { mode: 'rhythm', perDay: 3 },
      overBudget: false,
      windows: windowsOn(WORK_DAYS, { from: '11:00', to: '14:00' }),
    }
    await expect(rebalance(plan, request)).rejects.toThrow('at most 300 sessions')
  })
})

/**
 * The best a deadline can get on a small case, by trying every placement: each session on one of the study days
 * before it in order, within each day's room, one lab a day, and each week's room. The fewest sessions the busiest
 * day of such a placement must hold, or null when none finishes in time.
 */
function bruteForce(plan: Plan, request: RebalanceRequest): number | null {
  const sessions = movingSessions(plan, request)
  const room = roomOf(plan, request, sessions, BEFORE_IT, [])
  const days = room.days.filter((d) => room.deadline !== null && d.day < room.deadline)
  const hours = sessions.map((e) => (parseLocal(e.end) - parseLocal(e.start)) / HOUR)
  let best: number | null = null
  const pick = (i: number, first: number, chosen: number[]) => {
    if (i === sessions.length) {
      const load = new Map<number, number>()
      const labs = new Map<number, number>()
      for (const [k, d] of chosen.entries()) {
        load.set(d, (load.get(d) ?? 0) + (hours[k] ?? 0))
        if (sessions[k]?.kind === 'lab') labs.set(d, (labs.get(d) ?? 0) + 1)
      }
      for (const [d, h] of load) {
        const day = days[d]
        if (!day || h > day.cap + 1e-9 || (labs.get(d) ?? 0) > (day.lab ? 1 : 0)) return
      }
      for (const [week, { left }] of room.weeks) {
        const placed = [...load].filter(([d]) => days[d]?.week === week).reduce((sum, [, h]) => sum + h, 0)
        if (placed > left + 1e-9) return
      }
      const count = new Map<number, number>()
      for (const d of chosen) count.set(d, (count.get(d) ?? 0) + 1)
      const busiest = Math.max(...count.values())
      if (best === null || busiest < best) best = busiest
      return
    }
    for (let d = first; d < days.length; d++) pick(i + 1, d, [...chosen, d])
  }
  pick(0, 0, [])
  return best
}

describe('towards a deadline, against every possible placement', () => {
  test.each([11, 12, 13, 14, 15])(
    'seed %i finishes in time whenever that is possible, no day busier than it must',
    async (seed) => {
      const next = random(seed)
      const sessions = course(3 + Math.floor(next() * 4), next)
      const fixed = Array.from({ length: 8 }, (_, k) =>
        event('c1', `c1-${k}`, MONDAY + Math.floor(next() * 10) * DAY + (11 + Math.floor(next() * 3)) * HOUR, HOUR),
      )
      const plan = planOf([...sessions, ...fixed])
      // Eight study days before the deadline: two weeks of weekdays less two days.
      const request: RebalanceRequest = {
        calendar: 'c0',
        from: '2026-12-07',
        deadline: '2026-12-17',
        target: { mode: 'deadline' },
        overBudget: false,
        windows: windowsOn(WORK_DAYS, { from: '11:00', to: '14:00' }),
      }
      const best = bruteForce(plan, request)
      const result = await rebalance(plan, request)
      if (best === null) return
      expect(result.report.late).toBe(0)
      expect(result.report.unplaced).toBe(0)
      expect(crowd(plan, request, result)).toBe(best)
    },
  )
})

/** The day of each moving session once the moves are applied, in order. */
const daysAfter = (plan: Plan, request: RebalanceRequest, result: RebalanceResult) =>
  movingSessions(withMoves(plan, result.moves), request).map((e) => e.start.slice(0, 10))

/** The most sessions of the course on one day once the moves are applied. */
const crowd = (plan: Plan, request: RebalanceRequest, result: RebalanceResult) => {
  const count = new Map<string, number>()
  for (const day of daysAfter(plan, request, result)) count.set(day, (count.get(day) ?? 0) + 1)
  return Math.max(0, ...count.values())
}

const rhythmRequest = (calendar: string, from: string, perDay: number): RebalanceRequest => ({
  calendar,
  from,
  target: { mode: 'rhythm', perDay },
  overBudget: false,
  windows: windowsOn(WORK_DAYS, { from: '11:00', to: '14:00' }),
})

const totalHours = (p: Plan) => Object.values(weeklyHours(p)).reduce((sum, h) => sum + h, 0)

describe('a re-balance never makes up for lost days with a crunch', () => {
  test('from a day already past, the missed sessions start again today, one a day', async () => {
    // One a weekday from Monday 7 December; it is now Wednesday 16 December, so seven of them were missed.
    const plan = planOf(course(15, () => 0.5))
    const now = parseLocal('2026-12-16T08:00')
    const request = rhythmRequest('c0', '2026-12-07', 1)
    const result = await rebalance(plan, request, now)
    expect(crowd(plan, request, result)).toBe(1)
    expect(daysAfter(plan, request, result)[0]).toBe('2026-12-16')
    expectValid(plan, request, result, now, [])
  })

  test('after a week with no budget left, the course keeps its own rhythm', async () => {
    // Another course takes the whole budget of the week of 7 December in the evenings; this one starts on the 14th.
    const sessions = course(10, () => 0.5, MONDAY + 7 * DAY)
    const evenings = Array.from({ length: 6 }, (_, k) =>
      event('c1', `c1-${k}`, parseLocal('2026-12-07T17:00') + k * DAY, 2 * HOUR),
    )
    const plan = planOf([...sessions, ...evenings])
    const request = rhythmRequest('c0', '2026-12-07', 1)
    const result = await rebalance(plan, request)
    expect(crowd(plan, request, result)).toBe(1)
    expect(result.moves).toEqual([])
  })

  test('a week the person lowered is over its budget when it holds more, and a re-balance keeps it within, over-budget allowed or not (CAP-week-fraction, CAP-week-hard, CAP-week-one-place)', async () => {
    const week = '2026-12-07'
    const AHEAD = parseLocal('2026-12-01T08:00')
    const request = rhythmRequest('c0', week, 2)
    const usual = planOf(course(30, () => 0.5))
    const full = await rebalance(usual, request)
    const twoADay = withMoves(usual, full.moves)
    expect(weeklyHours(twoADay)[week]).toBe(10)

    const change: PlanChange = { type: 'week.capacity', week, capacity: { share: 0.5 } }
    const lowered = applyEdits(twoADay, applyChange(twoADay, emptyEdits(), change, AHEAD)).plan
    expect(weekBudget(lowered, MONDAY)).toBe(6)
    expect(weekBudget(lowered, MONDAY + 7 * DAY)).toBe(12)
    expect(planOutlook(lowered, AHEAD).overWeeks).toBe(1)
    expect(planOutlook(twoADay, AHEAD).overWeeks).toBe(0)

    for (const overBudget of [false, true]) {
      const result = await rebalance(lowered, { ...request, overBudget })
      const hours = weeklyHours(withMoves(lowered, result.moves))
      expect(hours[week]).toBeLessThanOrEqual(6)
      expect(hours['2026-12-14']).toBeLessThanOrEqual(12)
      expect(result.report.unplaced).toBe(0)
    }
  })

  test('after sick leave nothing lands above a week’s capacity: the offered ramp applies, and a re-balance after it fills no lowered week (CAP-return-offer, CAP-return-hard)', async () => {
    const now = parseLocal('2026-12-14T08:00')
    const request = rhythmRequest('c0', '2026-12-07', 2)
    const sessions = course(30, () => 0.5)
    const twice = sessions.map((e) => ({
      ...e,
      uid: `${e.uid}b`,
      start: toLocalString(parseLocal(e.start) + 2 * HOUR),
      end: toLocalString(parseLocal(e.end) + 2 * HOUR),
    }))
    const base = planOf([...sessions, ...twice])
    const plan: Plan = {
      ...base,
      meta: { ...base.meta, days: [{ id: 'sick-1', kind: 'sick', from: '2026-12-07', to: '2026-12-11' }] },
    }
    // Before this rule the weeks after the leave were refilled to the pace the course asked for, 10 h of 12.
    const first = await rebalance(plan, request, now)
    const refilled = withMoves(plan, first.moves)
    expect(weeklyHours(refilled)['2026-12-14']).toBe(10)

    const offer = returnOffer(plan, now)
    expect(offer?.weeks.map((w) => [ymd(w.monday), w.share])).toEqual([
      ['2026-12-14', 0.5],
      ['2026-12-21', 0.75],
    ])
    const eased = easeWeeks(
      plan,
      (offer?.weeks ?? []).map(({ monday, share }) => ({ monday, capacity: { share } })),
      now,
    )
    const stored = eased.changes.reduce((edits, change) => applyChange(plan, edits, change, now), emptyEdits())
    const ramped = applyEdits(plan, stored).plan
    expect(weeklyHours(ramped)['2026-12-14']).toBeLessThanOrEqual(6)
    expect(weeklyHours(ramped)['2026-12-21']).toBeLessThanOrEqual(9)
    // What leaves the two weeks goes on to the room of the weeks after them: no hour is lost, none is stacked.
    expect(totalHours(ramped)).toBe(totalHours(plan))
    expect(Math.max(...Object.values(weeklyHours(ramped)))).toBeLessThanOrEqual(12)
    expect(eased.unplaced).toEqual([])
    expect(returnOffer(ramped, now)).toBeNull()

    // The missed week's sessions come back by re-balance, overs allowed or not: the lowered weeks hold.
    for (const overBudget of [false, true]) {
      const result = await rebalance(ramped, { ...request, overBudget }, now)
      const hours = weeklyHours(withMoves(ramped, result.moves))
      expect(hours['2026-12-14']).toBeLessThanOrEqual(6)
      expect(hours['2026-12-21']).toBeLessThanOrEqual(9)
      expect(Math.max(...Object.values(hours))).toBeLessThanOrEqual(12)
      expect(result.report.unplaced).toBe(0)
    }
  })

  test('a course kept to Saturdays by its study time keeps one a Saturday, or one every other Saturday', async () => {
    const saturday = parseLocal('2026-12-12T00:00')
    const sessions = Array.from({ length: 10 }, (_, i) =>
      event('c0', `c0-${String(i).padStart(3, '0')}`, saturday + i * 7 * DAY + 11 * HOUR, HOUR),
    )
    const plan = planOf(sessions)
    const now = parseLocal('2026-12-12T08:00')
    const windows = windowsOn([6], { from: '11:00', to: '14:00' })
    const weekly = await rebalance(plan, { ...rhythmRequest('c0', '2026-12-12', 1), windows }, now)
    expect(weekly.moves).toEqual([])
    const request = { ...rhythmRequest('c0', '2026-12-12', 1 / 2), windows }
    const fortnightly = await rebalance(plan, request, now)
    const days = daysAfter(plan, request, fortnightly).map((day) => parseLocal(`${day}T00:00`))
    expect(days.slice(1).map((d, i) => (d - (days[i] ?? 0)) / DAY)).toEqual(Array.from({ length: 9 }, () => 14))
  })

  test('sessions left on a weekend go to the study days, and each says why it moved', async () => {
    const saturday = parseLocal('2026-12-12T00:00')
    const sessions = Array.from({ length: 4 }, (_, i) =>
      event('c0', `c0-${String(i).padStart(3, '0')}`, saturday + i * 7 * DAY + 11 * HOUR, HOUR),
    )
    const plan = planOf(sessions)
    const request = rhythmRequest('c0', '2026-12-12', 1)
    const result = await rebalance(plan, request, parseLocal('2026-12-12T08:00'))
    expect(result.report.unplaced).toBe(0)
    expect(daysAfter(plan, request, result)).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'])
    expect(Object.values(result.report.causes)).toEqual(Array.from({ length: 4 }, () => 'not-study-day'))
  })

  test('the options are the ways that end a course kept to Mondays sooner, the soonest first', async () => {
    const plan = planOf(course(10, () => 0.5))
    const request = { ...rhythmRequest('c0', '2026-12-07', 1), windows: windowsOn([1], { from: '11:00', to: '12:00' }) }
    const base = await rebalance(plan, request, BEFORE_IT)
    const options = await rebalanceOptions(plan, request, base.report, BEFORE_IT, [], solveLp)
    // At one session a study day a longer Monday brings nothing, and the budget is not what holds the course.
    expect(options.map((o) => o.kind)).toEqual(['weekend', 'saturday'])
    const finishes = options.map((o) => o.report.finish ?? '')
    expect(finishes).toEqual(finishes.toSorted())
    expect(finishes.every((day) => day < (base.report.finish ?? ''))).toBe(true)
    // An option is the same request on other terms: asking it gives the report it showed.
    const [first] = options
    const taken = first && (await rebalance(plan, first.request, BEFORE_IT))
    expect(taken?.report).toEqual(first?.report)
  })

  test('when no one option is enough, the mildest few together are offered (RB-option-together)', async () => {
    // Four hours before next Monday with an hour a week for them: a longer Monday or a Saturday gives two, both four.
    const plan = planOf(
      Array.from({ length: 4 }, (_, i) => event('c0', `m${i}`, MONDAY + (i * 7 * 24 + 11) * HOUR, HOUR)),
    )
    const request: RebalanceRequest = {
      ...rhythmRequest('c0', ymd(MONDAY), 1),
      deadline: ymd(MONDAY + 7 * DAY),
      target: { mode: 'deadline' },
      windows: windowsOn([1], { from: '11:00', to: '12:00' }),
    }
    const base = await rebalance(plan, request)
    const [best, ...others] = await rebalanceOptions(plan, request, base.report, BEFORE_IT, [], solveLp)
    expect(best).toMatchObject({
      kind: 'together',
      ways: ['longer-days', 'saturday'],
      report: { late: 0, unplaced: 0 },
    })
    expect(others.map((o) => o.kind)).not.toContain('together')
    expect(others.every((o) => o.report.late > 0)).toBe(true)
  }, 30_000)

  test('a day of several windows takes a session at the usual start, the next in a later window', async () => {
    const days = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-14']
    const sessions = days.map((day, i) => event('c0', `c0-00${i}`, parseLocal(`${day}T12:30`), HOUR))
    const plan = planOf(sessions)
    const windows = WORK_DAYS.flatMap((day) => [
      { day, from: '07:00', to: '08:00' },
      { day, from: '12:30', to: '13:30' },
      { day, from: '20:00', to: '22:00' },
    ])
    const request = { ...rhythmRequest('c0', '2026-12-07', 2), windows }
    const result = await rebalance(plan, request)
    expectValid(plan, request, result, BEFORE_IT, [])
    expect(withMoves(plan, result.moves).events.map((e) => e.start)).toEqual([
      '2026-12-07T12:30',
      '2026-12-07T20:00',
      '2026-12-08T12:30',
      '2026-12-08T20:00',
      '2026-12-09T12:30',
      '2026-12-09T20:00',
    ])
  })

  test('two sessions a day over three windows take a window each, and asking again moves nothing', async () => {
    const days = ['2026-12-07', '2026-12-08', '2026-12-09']
    const sessions = days.flatMap((day, i) => [
      event('c0', `c0-0${2 * i}`, parseLocal(`${day}T20:00`), HOUR),
      event('c0', `c0-0${2 * i + 1}`, parseLocal(`${day}T21:00`), HOUR),
    ])
    const plan = planOf(sessions)
    const windows = WORK_DAYS.flatMap((day) => [
      { day, from: '07:00', to: '08:00' },
      { day, from: '12:30', to: '13:30' },
      { day, from: '20:00', to: '22:00' },
    ])
    const request = { ...rhythmRequest('c0', '2026-12-07', 2), windows }
    const result = await rebalance(plan, request)
    expectValid(plan, request, result, BEFORE_IT, [])
    const after = withMoves(plan, result.moves)
    expect(after.events.map((e) => e.start)).toEqual(days.flatMap((day) => [`${day}T12:30`, `${day}T21:00`]))
    const again = await rebalance(after, request)
    expect(again.moves).toEqual([])
  })

  test('a session joining a day whose window holds another course goes to a free window', async () => {
    // Left on a Saturday, the session joins Monday, whose morning window another course holds.
    const mine = event('c0', 'c0-000', parseLocal('2026-12-12T08:00'), HOUR)
    const theirs = event('c1', 'c1-000', parseLocal('2026-12-14T07:00'), HOUR)
    const plan = planOf([mine, theirs])
    const windows = WORK_DAYS.flatMap((day) => [
      { day, from: '07:00', to: '09:00' },
      { day, from: '12:30', to: '13:30' },
    ])
    const request = { ...rhythmRequest('c0', '2026-12-07', 1), windows }
    const result = await rebalance(plan, request)
    expect(result.moves).toEqual([{ uid: 'c0-000', start: '2026-12-14T12:30', end: '2026-12-14T13:30' }])
  })

  test('a window past midnight takes sessions after midnight, and a session at 23:00 that changes day keeps 23:00', async () => {
    const days = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10']
    const sessions = days.map((day, i) => event('c0', `c0-00${i}`, parseLocal(`${day}T23:00`), HOUR))
    const plan = planOf(sessions)
    const request = {
      ...rhythmRequest('c0', '2026-12-07', 2),
      windows: windowsOn(WORK_DAYS, { from: '22:00', to: '01:00' }),
    }
    const result = await rebalance(plan, request)
    expectValid(plan, request, result, BEFORE_IT, [])
    expect(withMoves(plan, result.moves).events.map((e) => e.start)).toEqual([
      '2026-12-07T23:00',
      '2026-12-08T00:00',
      '2026-12-08T23:00',
      '2026-12-09T00:00',
    ])
    expect(result.report.finish).toBe('2026-12-08')
  })

  test('a day off after a night window takes no session, the hour after midnight of the evening before it does', async () => {
    const days = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10']
    const windows = windowsOn(WORK_DAYS, { from: '22:00', to: '01:00' })
    const evenings = planOf(days.map((day, i) => event('c0', `c0-00${i}`, parseLocal(`${day}T23:00`), HOUR)))
    const plan: Plan = { ...evenings, meta: { ...evenings.meta, studyTime: windows } }
    const dayOff: PlanChange = { type: 'day.save', entry: { kind: 'off', from: '2026-12-09' } }
    const after = applyEdits(plan, applyChange(plan, emptyEdits(), dayOff, BEFORE_IT)).plan
    const result = await rebalance(after, { ...rhythmRequest('c0', '2026-12-07', 2), windows })
    const change = rebalanceChange(result, 'c0')
    if (!change) throw new Error('The re-balance moves nothing')
    const stored = applyEdits(
      plan,
      [dayOff, change].reduce((sofar, c) => applyChange(plan, sofar, c, BEFORE_IT), emptyEdits()),
    ).plan
    const starts = stored.events.filter((e) => e.calendar === 'c0').map((e) => e.start)
    expect(starts.some((start) => start.startsWith('2026-12-09T00'))).toBe(true)
    expect(starts.some((start) => start.startsWith('2026-12-09T2'))).toBe(false)
  })

  test('the room of each week to the finish: the budget left, the free hours of the windows and the hours used', async () => {
    // Another course takes 10 of the 12 hours of the week of 14 December in the evenings, outside the windows.
    const sessions = course(10, () => 0.5, MONDAY + 7 * DAY)
    const evenings = Array.from({ length: 5 }, (_, k) =>
      event('c1', `c1-${k}`, parseLocal('2026-12-14T17:00') + k * DAY, 2 * HOUR),
    )
    const plan = planOf([...sessions, ...evenings])
    const { report } = await rebalance(plan, rhythmRequest('c0', '2026-12-07', 1))
    expect(report.weeks).toEqual([
      { week: '2026-12-14', left: 2, free: 15, used: 2 },
      { week: '2026-12-21', left: 12, free: 15, used: 5 },
      { week: '2026-12-28', left: 12, free: 15, used: 3 },
    ])
  })

  test('under a day limit no day holds more than the limit', async () => {
    const base = planOf(course(8, () => 0.5))
    const plan = { ...base, meta: { ...base.meta, dayLimit: 1 } }
    const request = rhythmRequest('c0', '2026-12-07', 3)
    const result = await rebalance(plan, request, BEFORE_IT)
    expect(result.report.unplaced).toBe(0)
    expect(result.report.peakDay).toBeLessThanOrEqual(1)
    expect(result.report.reasons.map((r) => r.kind)).toContain('day-limit')
  })
})

/** `count` one-hour sessions of `calendar`, one a weekday from 7 December at `hour` */
const weekdays = (calendar: string, count: number, hour: number) => {
  const out: PlanEvent[] = []
  let day = MONDAY
  for (let k = 0; out.length < count; k++, day += DAY) {
    if (weekday(day) % 6 !== 0)
      out.push(event(calendar, `${calendar}-${String(k).padStart(3, '0')}`, day + hour * HOUR, HOUR))
  }
  return out
}
const both = (overrides: Partial<RebalanceRequest> = {}): RebalanceRequest => ({
  ...rhythmRequest('c0', '2026-12-07', 1),
  also: [{ calendar: 'c1', target: { mode: 'rhythm', perDay: 1 } }],
  ...overrides,
})

/** The sessions of both courses after the moves: none overlaps another, each course keeps its order. */
function expectShared(plan: Plan, request: RebalanceRequest, result: RebalanceResult) {
  const after = withMoves(plan, result.moves)
  const calendars = ['c0', 'c1']
  const moving = calendars.flatMap((calendar) => movingSessions(plan, { calendar, from: request.from }))
  const uids = new Set(moving.map((e) => e.uid))
  const sessions = after.events.filter((e) => uids.has(e.uid))
  for (const e of sessions) {
    const twin = sessions.find((o) => o.uid !== e.uid && o.start < e.end && e.start < o.end)
    expect(twin, `${e.uid} at ${e.start}`).toBeUndefined()
    expect(e.start >= '2026-12-07T11:00' && e.start.slice(11) >= '11:00' && e.end.slice(11) <= '14:00').toBe(true)
  }
  for (const calendar of calendars) {
    const before = movingSessions(plan, { calendar, from: request.from }).map((e) => e.uid)
    const now = sessions.filter((e) => e.calendar === calendar).toSorted((a, b) => a.start.localeCompare(b.start))
    expect(now.map((e) => e.uid)).toEqual(before)
  }
  for (const [week, hours] of Object.entries(weeklyHours(after))) {
    if (week >= '2026-12-07') expect(hours, week).toBeLessThanOrEqual(12 + 1e-6)
  }
}

describe('several courses in one room', () => {
  test('two courses share one room: no two sessions meet, each keeps its order, no week passes the budget', async () => {
    const plan = planOf([...weekdays('c0', 12, 11), ...weekdays('c1', 12, 11)])
    const request = both({ target: { mode: 'rhythm', perDay: 2 } })
    const result = await rebalance(plan, request)
    expectShared(plan, request, result)
    expect(result.courses?.map((c) => c.calendar)).toEqual(['c0', 'c1'])
    expect(result.report.moved).toBe(result.moves.length)
    expect(result.report.unplaced).toBe(0)
    const again = await rebalance(withMoves(plan, result.moves), request)
    expect(again.moves).toEqual([])
  })

  test('the course first in priority meets its deadline; named second, it gives way', async () => {
    // One free hour a study day: ten sessions, eight days before 17 December.
    const windows = windowsOn(WORK_DAYS, { from: '11:00', to: '12:00' })
    const plan = planOf([
      ...weekdays('c0', 5, 11),
      ...weekdays('c1', 5, 11).map((e) => ({
        ...e,
        start: e.start.replace('T11', 'T12'),
        end: e.end.replace('T12', 'T13'),
      })),
    ])
    const aim = { target: { mode: 'deadline' as const }, deadline: '2026-12-17' }
    const hours = { windows, intoHours: true }
    const first = await rebalance(plan, { ...both(), ...aim, ...hours, also: [{ calendar: 'c1', ...aim }] })
    expect(first.courses?.map((c) => [c.calendar, c.report.late])).toEqual([
      ['c0', 0],
      ['c1', 2],
    ])
    const swapped = await rebalance(plan, {
      ...both(),
      calendar: 'c1',
      ...aim,
      ...hours,
      also: [{ calendar: 'c0', ...aim }],
    })
    expect(swapped.courses?.map((c) => [c.calendar, c.report.late])).toEqual([
      ['c1', 0],
      ['c0', 2],
    ])
  })

  test('towards their deadlines, the course below is in time before the one above keeps its even pace', async () => {
    // c0 alone would spread over the whole fortnight; c1 needs the first week to be in time.
    const windows = windowsOn(WORK_DAYS, { from: '11:00', to: '12:00' })
    const plan = planOf([
      ...weekdays('c0', 4, 11),
      ...weekdays('c1', 4, 11).map((e) => ({
        ...e,
        start: e.start.replace('T11', 'T12'),
        end: e.end.replace('T12', 'T13'),
      })),
    ])
    const request: RebalanceRequest = {
      ...both(),
      target: { mode: 'deadline' },
      deadline: '2026-12-19',
      windows,
      intoHours: true,
      also: [{ calendar: 'c1', target: { mode: 'deadline' }, deadline: '2026-12-12' }],
    }
    const result = await rebalance(plan, request)
    expect(result.courses?.map((c) => c.report.late)).toEqual([0, 0])
    expectShared(plan, request, result)
  })

  test('a course named second keeps the slots it has in a window the first course does not use', async () => {
    // c0 studies two hours at 20:00 and c1 an hour at 07:00, every weekday for four weeks.
    const evenings = weekdays('c0', 20, 20).map((e) => ({ ...e, end: toLocalString(parseLocal(e.end) + HOUR) }))
    const plan = {
      ...planOf([...evenings, ...weekdays('c1', 20, 7)]),
      meta: { ...planOf([]).meta, weeklyBudgetHours: 40 },
    }
    const windows = WORK_DAYS.flatMap((day) => [
      { day, from: '07:00', to: '08:00' },
      { day, from: '20:00', to: '22:00' },
    ])
    const request = both({ windows, intoHours: true })
    const result = await rebalance(plan, request, parseLocal('2026-12-07T06:00'))
    expect(result.moves.filter((m) => m.uid.startsWith('c1'))).toEqual([])
    expect(result.courses?.map((c) => c.report.finish)).toEqual(['2027-01-01', '2027-01-01'])
    const towards = await rebalance(
      plan,
      both({
        windows,
        intoHours: true,
        also: [{ calendar: 'c1', target: { mode: 'deadline' }, deadline: '2027-01-04' }],
      }),
      parseLocal('2026-12-07T06:00'),
    )
    expect(towards.courses?.map((c) => c.report.late)).toEqual([0, 0])
  })

  test('one session whose day stays keeps its slot beside a window another course holds', async () => {
    const theirs = event('c1', 'c1-000', parseLocal('2026-12-08T20:00'), HOUR)
    const mine = event('c0', 'c0-000', parseLocal('2026-12-08T21:00'), HOUR)
    const windows = WORK_DAYS.flatMap((day) => [
      { day, from: '07:00', to: '08:00' },
      { day, from: '20:00', to: '22:00' },
    ])
    const request = { ...rhythmRequest('c0', '2026-12-07', 1), windows, intoHours: true }
    const result = await rebalance(planOf([theirs, mine]), request, parseLocal('2026-12-07T06:00'))
    expect(result.moves).toEqual([])
  })

  test('a course on pause takes none of those days; the other course studies on them', async () => {
    const plan = planOf([...weekdays('c0', 3, 11), ...weekdays('c1', 3, 12)])
    const paused = {
      ...plan,
      calendars: plan.calendars.map((c) =>
        c.id === 'c1' ? { ...c, pauses: [{ from: '2026-12-07', to: '2026-12-08' }] } : c,
      ),
    }
    const result = await rebalance(paused, both())
    const after = withMoves(paused, result.moves)
    const days = (calendar: string) =>
      after.events.filter((e) => e.calendar === calendar && !e.allDay).map((e) => e.start.slice(0, 10))
    expect(days('c1').every((day) => day > '2026-12-08')).toBe(true)
    expect(days('c0')).toContain('2026-12-07')
    expect(result.courses?.[1]?.report.reasons).toContainEqual({ kind: 'days-off', days: ['2026-12-07', '2026-12-08'] })
  })

  test('a second course with nothing to move leaves the first one as it would be alone', async () => {
    const plan = planOf([...weekdays('c0', 8, 11)])
    const alone = await rebalance(plan, rhythmRequest('c0', '2026-12-07', 1 / 2))
    const together = await rebalance(plan, {
      ...rhythmRequest('c0', '2026-12-07', 1 / 2),
      also: [{ calendar: 'c1', target: { mode: 'rhythm', perDay: 1 } }],
    })
    expect(together.moves).toEqual(alone.moves)
    expect(together.courses?.[0]?.report).toEqual(alone.report)
  })
})

/** A one-hour session of `c0` at noon, `day` days after 7 December */
const lunch = (uid: string, day: number) => event('c0', uid, MONDAY + day * DAY + 12 * HOUR, HOUR)

describe('sittings as a last resort', () => {
  // Lunch breaks of an hour on weekdays; the only longer stretch is Saturday morning, on the deadline itself.
  const windows = [
    ...windowsOn(WORK_DAYS, { from: '12:00', to: '13:00' }),
    ...windowsOn([6], { from: '10:00', to: '12:00' }),
  ]
  const asked: RebalanceRequest = {
    calendar: 'c0',
    from: '2026-12-07',
    target: { mode: 'deadline' },
    deadline: '2026-12-12',
    overBudget: false,
    windows,
    intoHours: true,
  }

  test('a two-hour session no window before the deadline holds goes in two sittings of an hour, in its place', async () => {
    const long = event('c0', 's2', MONDAY + 19 * HOUR, 2 * HOUR)
    const plan = planOf([lunch('s1', 0), long, lunch('s3', 1)])
    const result = await rebalance(plan, asked)
    expect(result.splits).toEqual([
      {
        uid: 's2',
        parts: [
          { start: '2026-12-08T12:00', end: '2026-12-08T13:00' },
          { start: '2026-12-09T12:00', end: '2026-12-09T13:00' },
        ],
      },
    ])
    expect(result.moves.map((m) => m.uid)).toEqual(['s3'])
    expect(result.moves[0]?.start).toBe('2026-12-10T12:00')
    expect(result.report).toMatchObject({ late: 0, unplaced: 0, moved: 2 })
    expect(result.report.reasons).toContainEqual({
      kind: 'split',
      title: long.title,
      hours: 2,
      longest: 1,
      parts: 2,
      deadline: '2026-12-12',
    })
    expect(rebalanceChange(result, 'c0')).toMatchObject({ splits: result.splits, moves: result.moves })

    const [first, second] = result.splits?.[0]?.parts ?? []
    const after = withMoves(
      {
        ...plan,
        events: [...plan.events, ...(second ? [{ ...long, ...second, uid: 's2-2', from: 's2' }] : [])],
      },
      [...result.moves, ...(first ? [{ uid: 's2', ...first }] : [])],
    )
    const again = await rebalance(after, asked)
    expect(again.moves).toEqual([])
    expect(again.splits).toBeUndefined()
  })

  test('a day off under a two-hour session stores its sittings with the day, and no session is left on it', async () => {
    const long = event('c0', 's2', MONDAY + DAY + 12 * HOUR, 2 * HOUR)
    const plan = planOf([lunch('s1', 0), long, lunch('s3', 3)], [], 1)
    const dayOff: PlanChange = { type: 'day.save', entry: { kind: 'vacation', from: '2026-12-08', name: 'off' } }
    const after = applyEdits(plan, applyChange(plan, emptyEdits(), dayOff, BEFORE_IT)).plan
    const answer = await rebalance(after, { ...asked, from: '2026-12-08' })
    expect(answer.report.unplaced).toBe(0)
    expect(answer.splits?.map((s) => s.uid)).toEqual(['s2'])
    const { moves, splits } = answer
    const kept: PlanChange = { ...dayOff, ...(moves.length ? { moves } : {}), ...(splits ? { splits } : {}) }
    const stored = applyEdits(plan, applyChange(plan, emptyEdits(), kept, BEFORE_IT)).plan
    const blocked = blockedDays(stored)
    expect(stored.events.filter((e) => isSession(e) && blocked.has(e.start.slice(0, 10)))).toEqual([])
    expect(stored.events.filter((e) => e.uid === 's2' || e.from === 's2').map((e) => e.start)).toEqual(
      splits?.[0]?.parts.map((p) => p.start),
    )
  })

  test('a session of an hour and a quarter goes in sittings of half an hour and three quarters, none shorter', async () => {
    const long = event('c0', 's2', MONDAY + 19 * HOUR, 1.25 * HOUR)
    const result = await rebalance(planOf([lunch('s1', 0), long, lunch('s3', 1)]), asked)
    const parts = result.splits?.[0]?.parts ?? []
    expect(parts.map((p) => (parseLocal(p.end) - parseLocal(p.start)) / HOUR)).toEqual([0.5, 0.75])
    expect(result.report).toMatchObject({ late: 0, unplaced: 0 })
  })

  test('never a lab, and never a session a whole slot before the deadline still holds', async () => {
    const lab = event('c0', 's2', MONDAY + 19 * HOUR, 2 * HOUR, { kind: 'lab' })
    const labs = await rebalance(planOf([lunch('s1', 0), lab]), asked)
    expect(labs.splits).toBeUndefined()
    expect(labs.moves).toContainEqual({ uid: 's2', start: '2026-12-12T10:00', end: '2026-12-12T12:00' })
    expect(labs.report.late).toBe(1)

    const wide = { ...asked, deadline: '2026-12-14' }
    const long = event('c0', 's2', MONDAY + 19 * HOUR, 2 * HOUR)
    const whole = await rebalance(planOf([lunch('s1', 0), long]), wide)
    expect(whole.splits).toBeUndefined()
    expect(whole.moves).toContainEqual({ uid: 's2', start: '2026-12-12T10:00', end: '2026-12-12T12:00' })
  })
})

describe('on the generated schedule of this repository', () => {
  const START = parseLocal('2027-01-04T08:00')

  // Each rhythm solves a real course of some 35 sessions; a level may take its two seconds.
  test.each(RHYTHMS.map((perDay) => [perDay]))(
    'HF LLM at %d a day finds room for every session and never crowds a day beyond the rhythm',
    async (perDay) => {
      const plan = buildPlan(DEFAULT_CONFIG, '2026-11-22')
      const request = rhythmRequest('hfllm', '2027-01-04', perDay)
      const result = await rebalance(plan, request, START)
      expect(result.report.unplaced).toBe(0)
      expect(crowd(plan, request, result)).toBeLessThanOrEqual(Math.ceil(perDay))
      expectValid(plan, request, result, START, [])
    },
    30_000,
  )

  test('HF LLM at one every three days moves the course and ends later than at one a day', async () => {
    const plan = buildPlan(DEFAULT_CONFIG, '2026-11-22')
    const slow = await rebalance(plan, rhythmRequest('hfllm', '2027-01-04', 1 / 3), START)
    const daily = await rebalance(plan, rhythmRequest('hfllm', '2027-01-04', 1), START)
    expect(slow.moves.length).toBeGreaterThan(0)
    expect((slow.report.finish ?? '') > (daily.report.finish ?? '')).toBe(true)
  }, 30_000)

  test.each([['2027-03-31'], ['2027-05-31']])(
    'HF LLM towards a far deadline of %s starts at once and spreads out, one session a day at most',
    async (deadline) => {
      const plan = buildPlan(DEFAULT_CONFIG, '2026-11-22')
      const request: RebalanceRequest = {
        ...rhythmRequest('hfllm', '2027-01-04', 1),
        deadline,
        target: { mode: 'deadline' },
      }
      const result = await rebalance(plan, request, START)
      expect(result.report).toMatchObject({ late: 0, unplaced: 0 })
      expect(daysAfter(plan, request, result)[0]).toBe('2027-01-04')
      expect(crowd(plan, request, result)).toBe(1)
      expectValid(plan, request, result, START, [])
    },
    30_000,
  )

  test('HF LLM from 4 January finishes before 17 February within the budget of every week, the holiday week too', async () => {
    const plan = buildPlan(DEFAULT_CONFIG, '2026-11-22')
    const request: RebalanceRequest = {
      calendar: 'hfllm',
      from: '2027-01-04',
      deadline: '2027-02-17',
      target: { mode: 'deadline' },
      overBudget: false,
      windows: windowsOn(WORK_DAYS, { from: '11:00', to: '14:00' }),
    }
    const result = await rebalance(plan, request, parseLocal('2027-01-04T08:00'))
    expect(result.report).toMatchObject({ late: 0, unplaced: 0 })
    expect(result.report.finish && result.report.finish <= '2027-02-16').toBe(true)
    expectValid(plan, request, result, parseLocal('2027-01-04T08:00'), [])
  }, 30_000)

  test('a session taken ahead and under way stays where it is: a re-balance from today moves only the rest', async () => {
    const now = fixtureNow + 7 * 60_000
    const later = fixturePlan.events
      .filter((e) => e.calendar === 'certs' && isSession(e) && !e.done && parseLocal(e.start) > now + DAY)
      .toSorted((a, b) => a.start.localeCompare(b.start))
      .at(0)
    if (!later) throw new Error('no later session in the fixture')
    const pull = pullStep(fixturePlan, later.uid, now)
    if (!pull) throw new Error('the session cannot be taken ahead')
    const plan = applyEdits(fixturePlan, applyChange(fixturePlan, emptyEdits(), pull)).plan
    const request: RebalanceRequest = {
      calendar: 'certs',
      from: ymd(now),
      target: { mode: 'deadline' },
      overBudget: false,
      windows: studyTimeOf(plan),
    }
    const pulled = plan.events.find((e) => e.uid === later.uid)
    expect(pulled && parseLocal(pulled.start)).toBeLessThanOrEqual(now)
    expect(movingSessions(plan, request, now).map((e) => e.uid)).not.toContain(later.uid)
    const result = await rebalance(plan, request, now)
    expect(result.moves.map((m) => m.uid)).not.toContain(later.uid)
    const after = withMoves(plan, result.moves)
    const end = pulled ? parseLocal(pulled.end) : now
    for (const m of result.moves) expect(parseLocal(m.start) >= end || parseLocal(m.end) <= now, m.uid).toBe(true)
    expect(after.events.find((e) => e.uid === later.uid)?.start).toBe(pulled?.start)
  }, 30_000)

  test('a frozen week keeps the sessions at the head of the course, and the rest land after them', async () => {
    const until = frozenUntil('week', studyTimeOf(fixturePlan), fixtureNow)
    for (const calendar of fixturePlan.calendars.map((c) => c.id)) {
      const request: RebalanceRequest = {
        calendar,
        from: ymd(fixtureNow),
        target: { mode: 'rhythm', perDay: 3 },
        overBudget: true,
        windows: studyTimeOf(fixturePlan),
      }
      const open = movingSessions(fixturePlan, request, fixtureNow)
      const head = open.findIndex((e) => parseLocal(e.start) <= fixtureNow || e.start.slice(0, 10) > until)
      const held = open.slice(0, head === -1 ? open.length : head)
      // oxlint-disable-next-line no-await-in-loop -- one solve at a time: a solve takes the thread
      const free = await rebalance(fixturePlan, request, fixtureNow)
      if (!held.length || !free.moves.some((m) => held.some((e) => e.uid === m.uid))) continue
      // oxlint-disable-next-line no-await-in-loop
      const frozen = await rebalance(fixturePlan, { ...request, freeze: 'week' }, fixtureNow)
      const last = held.at(-1)?.start.slice(0, 10) ?? ''
      expect(frozen.report.kept).toBe(held.length)
      expect(frozen.moves.filter((m) => held.some((e) => e.uid === m.uid))).toEqual([])
      for (const m of frozen.moves) expect(m.start.slice(0, 10) >= last, m.uid).toBe(true)
      expect(free.report.kept).toBeUndefined()
      // Once the first of them is missed, none stays: the order of a course is kept, and the answer counts them.
      const [first] = held
      const after = first ? parseLocal(first.end) + 60_000 : fixtureNow
      const still = held.filter((e) => parseLocal(e.start) > after).length
      if (still) {
        // oxlint-disable-next-line no-await-in-loop
        const missed = await rebalance(fixturePlan, { ...request, from: ymd(after), freeze: 'week' }, after)
        expect(missed.report).toMatchObject({ loose: still })
        expect(missed.report.kept).toBeUndefined()
      }
      return
    }
    throw new Error('no course of the fixture has a session this week that a faster rhythm moves')
  }, 60_000)

  test('a slide gives each open session the day of the next one of its course, and is offered beside a search', async () => {
    const open = fixturePlan.events
      .filter((e) => e.calendar === 'certs' && isSession(e) && !e.done && e.kind !== 'review')
      .toSorted((a, b) => a.start.localeCompare(b.start))
    const [first, second] = open
    if (!first || !second) throw new Error('the fixture course has no two open sessions')
    // Just after the first open session ended unmarked, and before the second begins.
    const now = parseLocal(first.end) + 60_000
    expect(parseLocal(second.start)).toBeGreaterThan(now)
    const request: RebalanceRequest = {
      calendar: 'certs',
      from: first.start.slice(0, 10),
      target: { mode: 'rhythm', perDay: 1 },
      overBudget: true,
      windows: studyTimeOf(fixturePlan),
    }
    const searched = await rebalance(fixturePlan, request, now)
    const offer = searched.repairs?.find((r) => r.kind === 'slide')
    expect(offer).toMatchObject({ kind: 'slide', request: { repair: 'slide' }, report: { unplaced: 0 } })
    const slid = await rebalance(fixturePlan, { ...request, repair: 'slide' }, now)
    expect(slid.report).toEqual(offer?.report)
    expect(slid.repairs).toBeUndefined()
    const moving = movingSessions(fixturePlan, request, now)
    const to = new Map(slid.moves.map((m) => [m.uid, m.start.slice(0, 10)]))
    const days = moving.map((e) => e.start.slice(0, 10))
    // Every day the course stood on ahead is still taken, in order, and one session went past the last.
    expect(moving.slice(0, -1).map((e) => to.get(e.uid) ?? e.start.slice(0, 10))).toEqual(days.slice(1))
    expect((to.get(moving.at(-1)?.uid ?? '') ?? '') > (days.at(-1) ?? '')).toBe(true)
    expect(new Set(Object.values(slid.report.causes).filter(soundSlot))).toEqual(new Set(['order']))
  }, 30_000)

  test('the soonest end fills each day in order, several courses in turn, and is offered beside a search (RB-shapes, RB-soonest-share)', async () => {
    // Two courses of four and eight hours, an hour a week each, in windows of two hours a day.
    const weekly = (calendar: string, count: number) =>
      Array.from({ length: count }, (_, i) =>
        event(calendar, `${calendar}-${i}`, MONDAY + (i * 7 + (calendar === 'c0' ? 0 : 1)) * DAY + 11 * HOUR, HOUR),
      )
    const plan = planOf([...weekly('c0', 4), ...weekly('c1', 8)])
    const request: RebalanceRequest = {
      calendar: 'c0',
      from: ymd(MONDAY),
      target: { mode: 'rhythm', perDay: 1 / 2 },
      overBudget: false,
      windows: windowsOn([1, 2, 3, 4, 5], { from: '11:00', to: '13:00' }),
      also: [{ calendar: 'c1', target: { mode: 'rhythm', perDay: 1 / 2 } }],
    }
    const searched = await rebalance(plan, request)
    const offer = searched.repairs?.find((r) => r.kind === 'soonest')
    if (!offer) throw new Error('no soonest answer')
    expectShared(plan, request, offer)
    const placed = withMoves(plan, offer.moves).events.toSorted((a, b) => a.start.localeCompare(b.start))
    // Twelve hours in windows of two are six study days, and the longer course gets two hours for each one of the other.
    expect(placed.map((e) => e.start.slice(8, 10)).join(' ')).toBe('07 07 08 08 09 09 10 10 11 11 14 14')
    expect(placed.slice(0, 6).filter((e) => e.calendar === 'c0')).toHaveLength(2)
    expect(offer.report.finish).toBe(ymd(MONDAY + 7 * DAY))
    expect(new Set(Object.values(offer.report.causes))).toEqual(new Set(['sooner']))
  }, 30_000)

  test('the fewest moves meets the date and moves only what is at fault or past it (RB-shapes)', async () => {
    const sessions = Array.from({ length: 8 }, (_, i) =>
      event('c0', `f${i}`, MONDAY + i * 2 * DAY + (i > 2 ? DAY : 0) + 11 * HOUR, HOUR),
    ).filter((e) => ![0, 6].includes(new Date(`${e.start.slice(0, 10)}T00:00Z`).getUTCDay()))
    const deadline = sessions.at(-1)?.start.slice(0, 10) ?? ''
    const plan = planOf(sessions)
    const request: RebalanceRequest = {
      calendar: 'c0',
      from: ymd(MONDAY),
      deadline,
      target: { mode: 'rhythm', perDay: 1 },
      overBudget: false,
      windows: studyTimeOf(plan),
    }
    const asked = await rebalance(plan, request)
    const fewest = await rebalance(plan, { ...request, repair: 'fewest-moves' })
    // Only the last one stands on the date: it alone moves, where the rhythm re-lays the course.
    expect(fewest.moves.map((move) => move.uid)).toEqual([sessions.at(-1)?.uid])
    expect(fewest.report).toMatchObject({ late: 0, unplaced: 0, causes: { [sessions.at(-1)?.uid ?? '']: 'in-time' } })
    expect(asked.report.moved).toBeGreaterThan(1)
    expect(fewest.repairs).toBeUndefined()
  }, 30_000)

  test('a session kept outside the study hours stays, though the day has several windows (RB-keep-slot)', async () => {
    const plan = planOf([event('c0', 'own', MONDAY + 11 * HOUR, HOUR)])
    const windows = ['09:00', '13:00'].flatMap((from) =>
      windowsOn([1, 2, 3, 4, 5], { from, to: `${String(Number(from.slice(0, 2)) + 1).padStart(2, '0')}:00` }),
    )
    const request = { ...rhythmRequest('c0', ymd(MONDAY), 1), windows }
    const { moves } = await rebalance(plan, request)
    expect(moves).toEqual([])
  })

  test('the table of rhythms says where each would end, and a solve at that rhythm ends there', async () => {
    const sessions = Array.from({ length: 12 }, (_, i) =>
      event('c0', `p${String(i).padStart(2, '0')}`, MONDAY + i * 7 * DAY + 11 * HOUR, HOUR),
    )
    const plan = planOf(sessions)
    const request = (perDay: number): RebalanceRequest => ({
      calendar: 'c0',
      from: ymd(MONDAY),
      target: { mode: 'rhythm', perDay },
      overBudget: false,
      windows: studyTimeOf(plan),
    })
    const { paces = [] } = await rebalance(plan, request(1), BEFORE_IT)
    expect(paces.map((p) => p.perDay)).toEqual([...RHYTHMS])
    for (const pace of paces) {
      // oxlint-disable-next-line no-await-in-loop -- one solve at a time: a solve takes the thread
      const solved = await rebalance(plan, request(pace.perDay), BEFORE_IT)
      expect(solved.report, String(pace.perDay)).toMatchObject({ finish: pace.finish, peakWeek: pace.peakWeek })
    }
    // A faster rhythm never ends later.
    const ends = paces.map((p) => p.finish ?? '')
    expect(ends).toEqual(ends.toSorted().toReversed())
  }, 30_000)

  test('the report counts the topics a slower rhythm tears: parts four days or more apart', async () => {
    // A single session and two topics of two parts, Monday to Friday. At one session in three study days the parts
    // stand Thursday and Tuesday, Friday and Wednesday: five days apart, where a weekend alone is three.
    const titles = ['Intro', 'Tools (1/2)', 'Tools (2/2)', 'Memory (1/2)', 'Memory (2/2)']
    const plan = planOf(titles.map((title, i) => event('c0', `t${i}`, MONDAY + i * DAY + 11 * HOUR, HOUR, { title })))
    const request: RebalanceRequest = {
      calendar: 'c0',
      from: ymd(MONDAY),
      target: { mode: 'rhythm', perDay: 1 / 3 },
      overBudget: false,
      windows: studyTimeOf(plan),
    }
    const { report } = await rebalance(plan, request, BEFORE_IT)
    expect(report.reasons).toContainEqual({ kind: 'torn-topics', count: 2, before: 0, of: 2 })
  })
})
