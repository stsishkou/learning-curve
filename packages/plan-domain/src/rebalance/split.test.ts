import { describe, expect, test } from 'vitest'

import { parseLocal } from '../core/dates'
import type { PlanEvent } from '../core/types'
import { HALF_HOUR, type Room, type RoomDay } from './room'
import { linkedSittings, longestRun, sittingsOf } from './split'

const event = (uid: string, start: string, end: string, extra: Partial<PlanEvent> = {}): PlanEvent => ({
  uid,
  calendar: 'c',
  title: uid,
  start,
  end,
  description: '',
  kind: 'study',
  availability: 'busy',
  ...extra,
})

/** A study day whose free time is the runs given, each as its start and its hours */
const day = (index: number, date: string, ...runs: [string, number][]): RoomDay => {
  const slots = runs.flatMap(([at, hours]) =>
    Array.from({ length: hours * 2 }, (_, k) => parseLocal(`${date}T${at}`) + k * HALF_HOUR),
  )
  return { day: date, week: '2026-12-07', index, slots, cap: slots.length / 2, lab: false, limited: false }
}

const room = (deadline: string | null, ...days: RoomDay[]): Room => ({
  days,
  weeks: new Map([['2026-12-07', { left: 40, fixed: 0 }]]),
  deadline,
  daysOff: [],
  causes: new Map(),
  own: new Map(),
})

/** Lunch breaks of an hour, a two-hour evening after the deadline */
const lunches = room(
  '2026-12-10',
  day(1, '2026-12-07', ['12:00', 1], ['20:00', 1]),
  day(2, '2026-12-08', ['12:00', 1]),
  day(3, '2026-12-11', ['19:00', 2]),
)

const long = event('s2', '2026-12-07T19:00', '2026-12-07T21:30')

describe('longestRun', () => {
  test('is the longest free stretch of a study day before the deadline, at most the day room', () => {
    expect(longestRun(lunches)).toBe(1)
    expect(longestRun({ ...lunches, deadline: null })).toBe(2)
    expect(longestRun(room(null, { ...day(1, '2026-12-07', ['19:00', 3]), cap: 2 }))).toBe(2)
  })
})

describe('linkedSittings', () => {
  test('a sitting in the plan counts with the session just before it in its course, when it is part of that one', () => {
    const head = event('s1', '2026-12-07T12:00', '2026-12-07T13:00')
    const second = event('s1-2', '2026-12-08T12:00', '2026-12-08T13:00', { from: 's1' })
    const third = event('s1-3', '2026-12-09T12:00', '2026-12-09T13:00', { from: 's1' })
    const other = event('s2', '2026-12-10T12:00', '2026-12-10T13:00')
    const stray = event('s1-4', '2026-12-11T12:00', '2026-12-11T13:00', { from: 's1' })
    expect([...linkedSittings([head, second, third, other, stray])]).toEqual(['s1-2', 's1-3'])
    expect([...linkedSittings([second, third])]).toEqual(['s1-3'])
  })
})

describe('sittingsOf', () => {
  test('a session late or left out and longer than every free run becomes sittings of that run, the rest last', () => {
    const before = event('s1', '2026-12-07T12:00', '2026-12-07T13:00')
    const split = sittingsOf(lunches, [before, long], [false, true])
    expect(split?.sessions.map((e) => [e.uid, e.start, e.end])).toEqual([
      ['s1', '2026-12-07T12:00', '2026-12-07T13:00'],
      ['s2', '2026-12-07T19:00', '2026-12-07T20:00'],
      ['s2#2', '2026-12-07T20:00', '2026-12-07T21:00'],
      ['s2#3', '2026-12-07T21:00', '2026-12-07T21:30'],
    ])
    expect([...(split?.joined ?? [])]).toEqual(['s2#2', 's2#3'])
    expect(split?.split).toEqual([{ session: long, longest: 1, sittings: ['s2', 's2#2', 's2#3'] }])
  })

  test('no sitting is shorter than half an hour: the sitting before the last gives it the half hour it lacks', () => {
    const quarter = event('s2', '2026-12-07T19:00', '2026-12-07T20:15')
    expect(sittingsOf(lunches, [quarter], [true])?.sessions.map((e) => [e.start, e.end])).toEqual([
      ['2026-12-07T19:00', '2026-12-07T19:30'],
      ['2026-12-07T19:30', '2026-12-07T20:15'],
    ])
    const longer = event('s2', '2026-12-07T19:00', '2026-12-07T21:15')
    expect(sittingsOf(lunches, [longer], [true])?.sessions.map((e) => [e.start, e.end])).toEqual([
      ['2026-12-07T19:00', '2026-12-07T20:00'],
      ['2026-12-07T20:00', '2026-12-07T20:30'],
      ['2026-12-07T20:30', '2026-12-07T21:15'],
    ])
    const halves = room('2026-12-10', day(1, '2026-12-07', ['12:00', 0.5]), day(2, '2026-12-08', ['12:00', 0.5]))
    expect(sittingsOf(halves, [event('s2', '2026-12-07T08:00', '2026-12-07T08:45')], [true])).toBeNull()
  })

  test('never a session in time, a lab, a repeat, one kept outside the hours, or one a free run still holds', () => {
    expect(sittingsOf(lunches, [long], [false])).toBeNull()
    expect(sittingsOf(lunches, [{ ...long, kind: 'lab' }], [true])).toBeNull()
    expect(sittingsOf(lunches, [{ ...long, rrule: 'FREQ=WEEKLY' }], [true])).toBeNull()
    const outside = { ...lunches, own: new Map([['s2', { day: '2026-12-07', start: 0, end: 0, outside: true }]]) }
    expect(sittingsOf(outside, [long], [true])).toBeNull()
    const short = event('s2', '2026-12-07T19:00', '2026-12-07T20:00')
    expect(sittingsOf(lunches, [short], [true])).toBeNull()
  })

  test('never when no free run is there at all, or when it would take more sittings than a split allows', () => {
    expect(sittingsOf(room('2026-12-10', day(1, '2026-12-07')), [long], [true])).toBeNull()
    const halves = room('2026-12-10', day(1, '2026-12-07', ['12:00', 0.5]))
    expect(sittingsOf(halves, [event('s2', '2026-12-07T08:00', '2026-12-07T13:00')], [true])).toBeNull()
  })

  test('each course splits by its own deadline: a course without one has the evening after it', () => {
    const shared: Room = {
      ...lunches,
      courses: new Map([
        ['c', { deadline: '2026-12-10', daysOff: [] }],
        ['o', { deadline: null, daysOff: [] }],
      ]),
    }
    const theirs = { ...long, uid: 'o1', calendar: 'o', end: '2026-12-07T21:00' }
    expect(sittingsOf(shared, [long, theirs], [true, true])?.split.map((s) => s.session.uid)).toEqual(['s2'])
  })
})
