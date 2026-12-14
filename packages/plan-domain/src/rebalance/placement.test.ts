import { describe, expect, test } from 'vitest'

import { parseLocal } from '../core/dates'
import type { PlanEvent } from '../core/types'
import { placeDay, type UsualStart } from './placement'
import { HALF_HOUR, type Room, type RoomDay } from './room'

const session = (n: number, start: string, end: string, kind: PlanEvent['kind'] = 'study'): PlanEvent => ({
  uid: `s${n}`,
  calendar: 'c',
  title: `Course — Part ${n}`,
  start,
  end,
  description: '',
  kind,
  availability: 'busy',
})

/** 7 December with free half hours from `from` to `to` */
function day(from: string, to: string): RoomDay {
  const slots: number[] = []
  for (let t = parseLocal(`2026-12-07T${from}`); t < parseLocal(`2026-12-07T${to}`); t += HALF_HOUR) slots.push(t)
  return {
    day: '2026-12-07',
    week: '2026-12-07',
    index: 1,
    slots,
    cap: slots.length / 2,
    lab: slots.length >= 4,
    limited: false,
  }
}

const ownOf = (...events: PlanEvent[]): Room['own'] =>
  new Map(
    events.map((e) => [
      e.uid,
      { day: e.start.slice(0, 10), start: parseLocal(e.start), end: parseLocal(e.end), outside: false },
    ]),
  )

/** 7 December with the free half hours of each window, `held` where a session that stays lies in the window */
const clock = (time: string) => parseLocal(`2026-12-07T${time}`)

function windowsDay(...spans: { from: string; to: string; held?: boolean; busy?: [string, string] }[]): RoomDay {
  const at = clock
  const slots: number[] = []
  for (const { from, to, busy } of spans) {
    for (let t = at(from); t < at(to); t += HALF_HOUR) {
      if (!busy || t + HALF_HOUR <= at(busy[0]) || t >= at(busy[1])) slots.push(t)
    }
  }
  return {
    ...day('00:00', '00:00'),
    slots,
    cap: slots.length / 2,
    windows: spans.map(({ from, to, held = false }) => ({ open: at(from), close: at(to), held })),
  }
}

const MONDAY = 1
const at = (time: string) => parseLocal(`2026-12-07T${time}`) - parseLocal('2026-12-07T00:00')
const NO_USUAL: UsualStart = () => undefined
const usualAt =
  (weekday: number, offset: number): UsualStart =>
  (_calendar, on) =>
    on === weekday ? offset : undefined

describe('placeDay over several windows', () => {
  test('two sessions of a day take a window each before one takes two', () => {
    const first = session(1, '2026-12-08T20:00', '2026-12-08T21:00')
    const second = session(2, '2026-12-08T21:00', '2026-12-08T22:00')
    const room = windowsDay(
      { from: '07:00', to: '08:00' },
      { from: '12:30', to: '13:30' },
      { from: '20:00', to: '22:00' },
    )
    const { placed } = placeDay(room, [first, second], usualAt(MONDAY, at('20:00')), ownOf(first, second))
    expect(placed.map((p) => p.start)).toEqual(['2026-12-07T12:30', '2026-12-07T20:00'])
  })

  test('a day of one window keeps its sessions back to back', () => {
    const first = session(1, '2026-12-08T20:00', '2026-12-08T21:00')
    const second = session(2, '2026-12-08T21:00', '2026-12-08T22:00')
    const room = windowsDay({ from: '20:00', to: '22:00' })
    const { placed } = placeDay(room, [first, second], usualAt(MONDAY, at('20:00')), ownOf(first, second))
    expect(placed.map((p) => p.start)).toEqual(['2026-12-07T20:00', '2026-12-07T21:00'])
  })

  test('a session whose day stays moves inside it when that puts the day in more windows', () => {
    const first = session(1, '2026-12-07T20:00', '2026-12-07T21:00')
    const second = session(2, '2026-12-07T21:00', '2026-12-07T22:00')
    const room = windowsDay({ from: '07:00', to: '08:00' }, { from: '20:00', to: '22:00' })
    const { placed } = placeDay(room, [first, second], NO_USUAL, ownOf(first, second))
    expect(placed.map((p) => p.start)).toEqual(['2026-12-07T07:00', '2026-12-07T21:00'])
    const again = placeDay(room, [first, second], NO_USUAL, ownOf(first, second))
    expect(again.placed).toEqual(placed)
  })

  test('a window that holds a session of another course counts as taken', () => {
    const only = session(1, '2026-12-08T08:00', '2026-12-08T09:00')
    const room = windowsDay(
      { from: '07:00', to: '09:00', held: true, busy: ['07:00', '08:00'] },
      { from: '12:30', to: '13:30' },
    )
    const { placed } = placeDay(room, [only], usualAt(MONDAY, at('08:00')), ownOf(only))
    expect(placed.map((p) => p.start)).toEqual(['2026-12-07T12:30'])
  })

  test('sessions of two courses keep the order of each course, not of the courses', () => {
    const evening = { ...session(1, '2026-12-07T20:00', '2026-12-07T22:00'), calendar: 'c0' }
    const morning = { ...session(2, '2026-12-07T07:00', '2026-12-07T08:00'), calendar: 'c1' }
    const room = windowsDay({ from: '07:00', to: '08:00' }, { from: '20:00', to: '22:00' })
    const { placed, failed } = placeDay(room, [evening, morning], NO_USUAL, ownOf(evening, morning))
    expect(failed).toEqual([])
    expect(placed.map((p) => p.start)).toEqual(['2026-12-07T20:00', '2026-12-07T07:00'])
  })

  test('one session whose day stays keeps its slot beside a window another course holds', () => {
    const only = session(1, '2026-12-07T21:00', '2026-12-07T22:00')
    const room = windowsDay(
      { from: '07:00', to: '08:00' },
      { from: '20:00', to: '22:00', held: true, busy: ['20:00', '21:00'] },
    )
    const { placed } = placeDay(room, [only], NO_USUAL, ownOf(only))
    expect(placed.map((p) => p.start)).toEqual(['2026-12-07T21:00'])
  })

  test('three sessions over two windows use both, two back to back in one of them', () => {
    const sessions = [1, 2, 3].map((n) => session(n, '2026-12-08T20:00', '2026-12-08T21:00'))
    const room = windowsDay({ from: '07:00', to: '08:00' }, { from: '20:00', to: '22:00' })
    const { placed, failed } = placeDay(room, sessions, usualAt(MONDAY, at('20:00')), new Map())
    expect(failed).toEqual([])
    expect(placed.map((p) => p.start)).toEqual(['2026-12-07T07:00', '2026-12-07T20:00', '2026-12-07T21:00'])
  })
})

describe('placeDay', () => {
  test('keeps a session in its own slot when the rest of the day still fits after it', () => {
    const first = session(1, '2026-12-07T11:00', '2026-12-07T12:00')
    const second = session(2, '2026-12-09T13:00', '2026-12-09T14:00')
    const { placed, failed } = placeDay(day('11:00', '14:00'), [first, second], NO_USUAL, ownOf(first, second))
    expect(failed).toEqual([])
    expect(placed.map((p) => p.start)).toEqual(['2026-12-07T11:00', '2026-12-07T12:00'])
  })

  test('leaves its own slot when keeping it would leave no room for the sessions after it', () => {
    const first = session(1, '2026-12-07T13:00', '2026-12-07T14:00')
    const second = session(2, '2026-12-08T11:00', '2026-12-08T12:00')
    const { placed, failed } = placeDay(day('11:00', '14:00'), [first, second], NO_USUAL, ownOf(first, second))
    expect(failed).toEqual([])
    const [a, b] = placed
    expect(a && b && a.end <= b.start).toBe(true)
  })

  test('fits a lab after a session when only the order makes it fit', () => {
    const first = session(1, '2026-12-07T13:00', '2026-12-07T14:00')
    const lab = session(2, '2026-12-08T11:00', '2026-12-08T13:00', 'lab')
    const { placed, failed } = placeDay(day('11:00', '14:00'), [first, lab], NO_USUAL, ownOf(first, lab))
    expect(failed).toEqual([])
    expect(placed.map((p) => p.start)).toEqual(['2026-12-07T11:00', '2026-12-07T12:00'])
  })

  test('refuses what free time cannot hold in order, never squeezing it in', () => {
    const first = session(1, '2026-12-08T11:00', '2026-12-08T13:00', 'lab')
    const second = session(2, '2026-12-09T11:00', '2026-12-09T13:00', 'lab')
    const { placed, failed } = placeDay(day('11:00', '14:00'), [first, second], NO_USUAL, ownOf(first, second))
    expect(placed.map((p) => p.uid)).toEqual(['s1'])
    expect(failed.map((e) => e.uid)).toEqual(['s2'])
  })
})
