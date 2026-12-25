import {
  DAY,
  isSession,
  parseLocal,
  planWithDay,
  slideMoves,
  splitInHalves,
  toLocalString,
  type Plan,
} from '@lc/plan-domain'
import { fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import type { RebalanceAnswer, RebalanceReport, RebalanceRequest } from '@lc/plan-domain/rebalance'
import { expect, test } from 'vitest'

import { followOf, rebalanceAround, type Rebalance } from './rebalance'

const open = fixturePlan.events.filter((e) => isSession(e) && !e.done && !e.rrule && e.start >= '2026-11-24')
const coursesOn = (on: string) => new Set(open.filter((e) => e.start.startsWith(on)).map((e) => e.calendar))
// A day two courses study on, so the second is asked on the plan with the first one's moves.
const day = itemAt(open.filter((e) => coursesOn(e.start.slice(0, 10)).size > 1)).start.slice(0, 10)
const after = planWithDay(fixturePlan, { kind: 'off', from: day })
const courses = [...new Set(after.events.filter((e) => isSession(e) && e.start.startsWith(day)).map((e) => e.calendar))]

const report = (over: Partial<RebalanceReport> = {}): RebalanceReport => ({
  finish: '2027-01-10',
  finishBefore: '2027-01-09',
  deadline: null,
  peakWeek: 10,
  peakWeekBefore: 10,
  peakDay: 2,
  overWeeks: [],
  moved: 1,
  late: 0,
  lateBefore: 0,
  unplaced: 0,
  provenBest: true,
  reasons: [],
  causes: {},
  ...over,
})

/** A host that slides the course's sessions, with `answer` changing what it reports. */
function fakeHost(answer: (request: RebalanceRequest) => Partial<RebalanceReport> = () => ({})) {
  const asked: { plan: Plan; request: RebalanceRequest }[] = []
  const rebalance: Rebalance = (plan, request) => {
    asked.push({ plan, request })
    const moves = slideMoves(plan, { from: request.from, calendars: [request.calendar] })
    const result: RebalanceAnswer = { moves, report: report({ moved: moves.length, ...answer(request) }) }
    return Promise.resolve(result)
  }
  return { asked, rebalance }
}

test('each course is re-balanced in turn, from that day, at its pace, on the plan with the moves before it', async () => {
  const host = fakeHost()
  const outcome = await rebalanceAround(host.rebalance, after, courses, day)
  expect(host.asked.map(({ request }) => [request.calendar, request.from, request.target.mode])).toEqual(
    courses.map((calendar) => [calendar, day, 'rhythm']),
  )
  expect(outcome?.kind).toBe('ready')
  if (outcome?.kind !== 'ready') return
  expect(outcome.moves.length).toBeGreaterThan(0)
  expect(outcome.courses.map((c) => c.calendar)).toEqual(courses)
  expect(courses.length).toBeGreaterThan(1)
  const firstMove = itemAt(outcome.moves)
  expect(after.events.find((e) => e.uid === firstMove.uid)?.calendar).toBe(courses[0])
  expect(itemAt(host.asked, 1).plan.events.find((e) => e.uid === firstMove.uid)?.start).toBe(firstMove.start)
})

const aWeekOn = (at: string) => toLocalString(parseLocal(at) + 7 * DAY)

test("a course's sittings are kept with its moves, and the next course is asked on the plan with them", async () => {
  const long = itemAt(
    after.events.filter((e) => e.calendar === courses[0] && e.start.startsWith(day) && splitInHalves(e)),
  )
  const split = {
    uid: long.uid,
    parts: (splitInHalves(long)?.parts ?? []).map((p) => ({ start: aWeekOn(p.start), end: aWeekOn(p.end) })),
  }
  const asked: Plan[] = []
  const rebalance: Rebalance = (plan, request) => {
    asked.push(plan)
    const first = request.calendar === courses[0]
    return Promise.resolve({
      moves: [],
      report: report({ moved: first ? 1 : 0 }),
      ...(first ? { splits: [split] } : {}),
    })
  }
  const outcome = await rebalanceAround(rebalance, after, courses, day)
  expect(outcome).toMatchObject({ kind: 'ready', moves: [], splits: [split] })
  expect(outcome?.kind === 'ready' && outcome.courses[0]?.moved).toBe(1)
  expect(outcome?.kind === 'ready' && followOf(outcome)).toEqual({ splits: [split] })
  const next = itemAt(asked, 1)
  expect(next.events.find((e) => e.uid === long.uid)).toMatchObject(split.parts[0] ?? {})
  expect(next.events.filter((e) => e.from === long.uid).map((e) => e.start)).toEqual([split.parts[1]?.start])
})

test('what the ask keeps is the moves and the sittings the re-balance found, each only when there is one', () => {
  const move = { uid: 'a', start: '2026-12-01T12:00', end: '2026-12-01T13:00' }
  const split = { uid: 'b', parts: [move, { ...move, start: '2026-12-02T12:00', end: '2026-12-02T13:00' }] }
  const ready = { kind: 'ready' as const, courses: [], causes: {}, reports: [] }
  expect(followOf({ ...ready, moves: [move], splits: [] })).toEqual({ moves: [move] })
  expect(followOf({ ...ready, moves: [move], splits: [split] })).toEqual({ moves: [move], splits: [split] })
  expect(followOf({ ...ready, moves: [], splits: [] })).toEqual({})
})

test('a pace that makes a course late is asked again towards its deadline, and the fewer late is kept', async () => {
  const host = fakeHost((request) =>
    request.target.mode === 'rhythm' ? { late: 2, lateBefore: 0, deadline: '2027-01-08' } : { late: 0 },
  )
  const outcome = await rebalanceAround(host.rebalance, after, courses.slice(0, 1), day)
  expect(host.asked.map(({ request }) => [request.target.mode, request.deadline])).toEqual([
    ['rhythm', host.asked[0]?.request.deadline],
    ['deadline', '2027-01-08'],
  ])
  expect(outcome?.kind === 'ready' && outcome.courses[0]).toMatchObject({ late: 0, quicker: true })
})

test('a course with no room for every session leaves nothing to keep', async () => {
  const host = fakeHost(() => ({ unplaced: 3 }))
  await expect(rebalanceAround(host.rebalance, after, courses, day)).resolves.toEqual({
    kind: 'no-room',
    unplaced: 3,
  })
  expect(host.asked).toHaveLength(1)
})

test('steps are told as they start, so the form can say which course it is on', async () => {
  const steps: number[] = []
  await rebalanceAround(fakeHost().rebalance, after, courses, day, { onStep: (index) => steps.push(index) })
  expect(steps).toEqual(courses.map((_course, index) => index))
})

test('a pass the form no longer waits for asks nothing more', async () => {
  const host = fakeHost()
  await expect(rebalanceAround(host.rebalance, after, courses, day, { cancelled: () => true })).resolves.toBeNull()
  expect(host.asked).toEqual([])
})
