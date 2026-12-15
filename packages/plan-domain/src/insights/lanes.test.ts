import { describe, expect, test } from 'vitest'

import type { PlanChange } from '../core/changes'
import { addDays, DAY, parseLocal, toLocalString } from '../core/dates'
import { deadlineEvent } from '../core/deadlines'
import { isSession } from '../core/progress'
import type { Plan, PlanEvent } from '../core/types'
import { fixtureNow, fixturePlan, itemAt } from '../fixtures'
import { previewUpdate } from '../protocol/update'
import {
  calendarLanes,
  clampLaneMove,
  compareLanes,
  laneMoveBounds,
  laneSpare,
  laneStartDay,
  laneStartMove,
  lanesRange,
  stepLaneMove,
  movedSessions,
} from './lanes'

const NONE: ReadonlySet<string> = new Set()
const certs = fixturePlan.events
  .filter((e) => e.calendar === 'certs' && isSession(e))
  .toSorted((a, b) => a.start.localeCompare(b.start))

const withEvents = (change: (e: PlanEvent) => PlanEvent): Plan => ({
  ...fixturePlan,
  events: fixturePlan.events.map(change),
})
const laneOf = (plan: Plan, now: number | null, id: string) =>
  calendarLanes(plan, now, NONE).find((lane) => lane.calendar.id === id)

describe('calendarLanes', () => {
  test('one lane per calendar with sessions, in calendar order', () => {
    expect(calendarLanes(fixturePlan, fixtureNow, NONE).map((lane) => lane.calendar.id)).toEqual([
      'certs',
      'hfllm',
      'hfagents',
      'pypy',
    ])
  })

  test('a hidden calendar has no lane', () => {
    const ids = calendarLanes(fixturePlan, fixtureNow, new Set(['hfllm'])).map((lane) => lane.calendar.id)
    expect(ids).toEqual(['certs', 'hfagents', 'pypy'])
  })

  test('a lane holds its first and last day, its deadline and how many are done', () => {
    expect(laneOf(fixturePlan, fixtureNow, 'certs')).toMatchObject({
      first: '2026-11-23',
      last: '2026-12-23',
      deadline: '2026-12-30',
      total: 40,
      done: 14,
      openFrom: '2026-12-02',
    })
  })

  test('a past session that is not done is missed', () => {
    const forgotten = itemAt(certs, 0)
    const plan = withEvents((e) => (e.uid === forgotten.uid ? { ...e, done: false } : e))
    const sessions = laneOf(plan, fixtureNow, 'certs')?.sessions ?? []
    expect(sessions.find((s) => s.uid === forgotten.uid)?.state).toBe('missed')
    expect(sessions.find((s) => s.uid === itemAt(certs, 1).uid)?.state).toBe('done')
    expect(sessions.find((s) => s.uid === itemAt(certs, 39).uid)?.state).toBe('open')
  })

  test('a session ended earlier on its own study day waits for its mark: open, not missed', () => {
    const forgotten = itemAt(certs, 0)
    const plan = withEvents((e) => (e.uid === forgotten.uid ? { ...e, done: false } : e))
    const sameDay = parseLocal(forgotten.end) + 60_000
    const sessions = laneOf(plan, sameDay, 'certs')?.sessions ?? []
    expect(sessions.find((s) => s.uid === forgotten.uid)?.state).toBe('open')
  })

  test('a skipped session is skipped, apart from a missed one', () => {
    const passed = itemAt(certs, 0)
    const plan = withEvents((e) => (e.uid === passed.uid ? { ...e, done: true, skipped: true } : e))
    const sessions = laneOf(plan, fixtureNow, 'certs')?.sessions ?? []
    expect(sessions.find((s) => s.uid === passed.uid)?.state).toBe('skipped')
  })

  test('a finished course past its deadline has no lane, one before it keeps its lane', () => {
    const finished = withEvents((e) => (e.calendar === 'certs' && isSession(e) ? { ...e, done: true } : e))
    expect(laneOf(finished, parseLocal('2027-01-05T09:00'), 'certs')).toBeUndefined()
    expect(laneOf(finished, fixtureNow, 'certs')?.openFrom).toBeNull()
  })

  test('before the clock is known nothing is missed', () => {
    const forgotten = itemAt(certs, 0)
    const plan = withEvents((e) => (e.uid === forgotten.uid ? { ...e, done: false } : e))
    const states = new Set(laneOf(plan, null, 'certs')?.sessions.map((s) => s.state))
    expect(states.has('missed')).toBe(false)
    expect(states.has('open')).toBe(true)
  })
})

describe('lanesRange', () => {
  test('the range starts the Monday a week before today and ends two weeks after the last session or deadline', () => {
    expect(lanesRange(calendarLanes(fixturePlan, fixtureNow, NONE), fixtureNow)).toEqual({
      start: parseLocal('2026-11-23'),
      end: parseLocal('2027-03-24'),
    })
  })

  test('a deadline already past reaches back into the range', () => {
    const now = parseLocal('2027-01-20T09:00')
    expect(lanesRange(calendarLanes(fixturePlan, now, NONE), now)?.start).toBe(parseLocal('2026-12-28'))
  })

  test('the range is at least four weeks', () => {
    const now = parseLocal('2026-12-28T09:00')
    const range = lanesRange(calendarLanes(fixturePlan, now, new Set(['hfllm', 'hfagents', 'pypy'])), now)
    expect(range?.start).toBe(parseLocal('2026-12-21'))
    expect(range && (range.end - range.start) / DAY).toBe(28)
  })

  test('before the clock is known the range starts a week before the first open session', () => {
    const range = lanesRange(calendarLanes(fixturePlan, null, new Set(['certs'])), null)
    expect(range?.start).toBe(parseLocal('2026-12-28'))
  })

  test('no lanes, no range', () => {
    expect(lanesRange([], fixtureNow)).toBeNull()
  })
})

const lanesAt = (plan: Plan) => calendarLanes(plan, fixtureNow, NONE)
const compare = (changes: PlanChange[]) => {
  const { after, diff } = previewUpdate(fixturePlan, changes, fixtureNow)
  return compareLanes(lanesAt(fixturePlan), lanesAt(after), movedSessions(diff))
}

describe('compareLanes', () => {
  test('a course given a planned finish is changed, though no session moves', () => {
    const changed = compare([{ type: 'calendar.finish', id: 'hfllm', day: '2027-02-15' }])
    expect([...changed.keys()]).toEqual(['hfllm'])
    expect(changed.get('hfllm')).toMatchObject({ moved: 0, startDays: 0, endDays: 0 })
    expect(changed.get('hfllm')?.after.target).toEqual({ kind: 'planned', day: '2027-02-15' })
  })

  test('a course moved two weeks: its open sessions move and its end moves 14 days', () => {
    const changed = compare([{ type: 'events.shift', calendars: ['certs'], from: '2026-12-02', days: 14 }])
    expect([...changed.keys()]).toEqual(['certs'])
    expect(changed.get('certs')).toMatchObject({ moved: 26, startDays: 0, endDays: 14 })
    expect(changed.get('certs')?.after.last).toBe('2027-01-06')
  })

  test('a moved deadline changes only the deadline and the spare days', () => {
    const before = laneOf(fixturePlan, fixtureNow, 'certs')
    const deadline = deadlineEvent(fixturePlan, 'certs')
    const changed = compare([
      { type: 'event.patch', uid: deadline?.uid ?? '', patch: { start: '2027-01-06T00:00', end: '2027-01-06T00:00' } },
    ])
    expect(changed.get('certs')).toMatchObject({ moved: 0, startDays: 0, endDays: 0 })
    expect(before && laneSpare(before)).toBe(6)
    const after = changed.get('certs')?.after
    expect(after && laneSpare(after)).toBe(13)
  })

  test('lanes that do not change are left out', () => {
    expect(compare([]).size).toBe(0)
  })

  test('marking a session done moves nothing', () => {
    const open = certs.find((e) => !e.done)
    const changed = compare([{ type: 'events.done', uids: [open?.uid ?? ''], done: true }])
    expect(changed.size).toBe(0)
  })

  test('a course without a deadline has no spare days', () => {
    const lane = laneOf(fixturePlan, fixtureNow, 'pypy')
    expect(lane?.deadline).toBeNull()
    expect(lane && laneSpare(lane)).toBeNull()
  })
})

describe('laneMoveBounds', () => {
  const lane = laneOf(fixturePlan, fixtureNow, 'certs')

  test('a course ahead moves back no further than today, in whole weeks', () => {
    expect(lane?.openFrom).toBe('2026-12-02')
    expect(lane && laneMoveBounds(lane, '2026-12-02')?.min).toBe(0)
    expect(lane && laneMoveBounds(lane, '2026-11-29')?.min).toBe(0)
    expect(lane && laneMoveBounds(lane, '2026-11-25')?.min).toBe(-7)
    expect(lane && laneMoveBounds(lane, '2026-11-18')?.min).toBe(-14)
  })

  test('it moves forward at most the 52 weeks one shift allows', () => {
    expect(lane && laneMoveBounds(lane, '2026-12-02')?.max).toBe(364)
  })

  test('a course behind moves forward at least to today', () => {
    expect(lane && laneMoveBounds(lane, '2026-12-24')).toEqual({ min: 28, max: 364 })
    expect(lane && laneMoveBounds(lane, '2026-12-03')?.min).toBe(7)
  })

  test('a course that is laid out again may start on any day from today', () => {
    expect(lane && laneMoveBounds(lane, '2026-12-12', true)).toEqual({ min: 10, max: 364 })
    expect(lane && laneMoveBounds(lane, '2026-11-28', true)?.min).toBe(-4)
    expect(lane && laneMoveBounds(lane, '2026-12-02', true)?.min).toBe(0)
  })

  test('a course with nothing left to do cannot move', () => {
    const done = laneOf(
      withEvents((e) => (e.calendar === 'certs' ? { ...e, done: true } : e)),
      fixtureNow,
      'certs',
    )
    expect(done?.openFrom).toBeNull()
    expect(done && laneMoveBounds(done, '2026-12-02')).toBeNull()
  })
})

describe('clampLaneMove', () => {
  test('keeps 0 and jumps the gap under a positive least move', () => {
    const bounds = { min: 28, max: 364 }
    expect([0, 7, 21, 28, 35, -7, 400].map((n) => clampLaneMove(bounds, n))).toEqual([0, 28, 28, 28, 35, 0, 364])
  })

  test('stops at the bounds of a course ahead', () => {
    expect([-21, -14, -7, 0, 371].map((n) => clampLaneMove({ min: -14, max: 364 }, n))).toEqual([-14, -14, -7, 0, 364])
  })
})

describe('stepLaneMove', () => {
  const behind = { min: 14, max: 364 }

  test('a week later from rest takes a course behind to its least move, and on from there by weeks', () => {
    expect(stepLaneMove(behind, 0, 1)).toBe(14)
    expect(stepLaneMove(behind, 14, 1)).toBe(21)
    expect(stepLaneMove(behind, 364, 1)).toBe(364)
  })

  test('a week earlier from the least move is no move, and there it stays', () => {
    expect(stepLaneMove(behind, 21, -1)).toBe(14)
    expect(stepLaneMove(behind, 14, -1)).toBe(0)
    expect(stepLaneMove(behind, 0, -1)).toBe(0)
  })

  test('a course ahead steps by weeks down to its bound', () => {
    expect([7, 0, -7, -14].map((move) => stepLaneMove({ min: -14, max: 364 }, move, -1))).toEqual([0, -7, -14, -14])
  })
})

describe('laneStartMove', () => {
  const lane = laneOf(fixturePlan, fixtureNow, 'certs')

  test('puts the resume day into the picked week', () => {
    expect(lane && laneStartMove(lane, '2027-01-07', '2026-11-25')).toBe(35)
    expect(lane && laneStartMove(lane, '2026-12-04', '2026-11-25')).toBe(0)
  })

  test('not before today', () => {
    expect(lane && laneStartMove(lane, '2026-11-01', '2026-11-25')).toBe(-7)
  })

  test('a course behind starts in the first week it can', () => {
    expect(lane && laneStartMove(lane, '2026-12-24', '2026-12-24')).toBe(28)
    expect(lane && laneStartMove(lane, '2026-12-03', '2026-12-03')).toBe(7)
  })
})

/** The fixture with the certs sessions that are not done `days` later */
const later = (days: number) =>
  withEvents((e) =>
    e.calendar === 'certs' && isSession(e) && !e.done
      ? {
          ...e,
          start: toLocalString(parseLocal(e.start) + days * DAY),
          end: toLocalString(parseLocal(e.end) + days * DAY),
        }
      : e,
  )

describe('laneStartDay', () => {
  const lane = laneOf(fixturePlan, fixtureNow, 'certs')

  test('the days from the resume day to the picked day', () => {
    expect(lane && laneStartDay(lane, '2027-01-07', '2026-11-25')).toBe(36)
    expect(lane && laneStartDay(lane, '2026-12-02', '2026-11-25')).toBe(0)
  })

  test('not before today, and no further than one shift goes', () => {
    expect(lane && laneStartDay(lane, '2026-11-01', '2026-11-25')).toBe(-7)
    expect(lane && laneStartDay(lane, '2028-06-01', '2026-11-25')).toBe(364)
  })

  test('null when nothing is left to move', () => {
    const done = laneOf(
      withEvents((e) => (e.calendar === 'certs' ? { ...e, done: true } : e)),
      fixtureNow,
      'certs',
    )
    expect(done && laneStartDay(done, '2027-01-07', '2026-11-25')).toBeNull()
  })
})

describe('pause', () => {
  const lastDone = certs.findLast((e) => e.done)?.start.slice(0, 10) ?? ''
  test('none while the next session follows the last done one within two weeks', () => {
    expect(lastDone).not.toBe('')
    expect(laneOf(fixturePlan, fixtureNow, 'certs')?.pause).toBeNull()
  })

  test('from the day after the last done session to the day before the resume day', () => {
    expect(laneOf(later(28), fixtureNow, 'certs')?.pause).toEqual({ from: addDays(lastDone, 1), to: '2026-12-29' })
  })

  test('none for a course with nothing done', () => {
    expect(laneOf(fixturePlan, fixtureNow, 'pypy')?.pause).toBeNull()
  })
})
