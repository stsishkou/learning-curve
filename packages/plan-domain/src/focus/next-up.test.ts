import { expect, test } from 'vitest'

import { nowMinsk, parseLocal, type Plan, type PlanEvent } from '../core'
import { fixturePlan } from '../fixtures'
import { nextUp } from './next-up'
import { focusSnapshot } from './snapshot'
import { EMPTY_FOCUS, type FocusWatch } from './state'

// The offset of the plan's clock, so a wall-clock time can be asked about as an instant.
const OFFSET = Math.round((nowMinsk() - Date.now()) / 60_000) * 60_000
const instant = (time: string) => parseLocal(time) - OFFSET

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
const gym = event('gym', '2026-12-10T08:30', '2026-12-10T10:30', { calendar: 'me', kind: 'personal' })
const first = event('first', '2026-12-10T15:00', '2026-12-10T16:00')
const last = event('last', '2026-12-10T20:00', '2026-12-10T21:00')
const tomorrow = event('tomorrow', '2026-12-11T05:30', '2026-12-11T06:30')
const { days: _days, ...meta } = fixturePlan.meta
const planOf = (events: PlanEvent[]): Plan => ({
  ...fixturePlan,
  meta: { ...meta, holidays: [] },
  calendars: [
    { id: 'c', name: 'Курс', color: '#336699', isNew: false },
    { id: 'me', name: 'Личное', color: '#888888', isNew: false },
  ],
  events,
})
const at = (time: string, events = [gym, first, last, tomorrow], watch: FocusWatch | null = null) =>
  nextUp(focusSnapshot(planOf(events), { ...EMPTY_FOCUS, watch }, instant(time), true), instant(time))

const MIN = 60_000

test('through a day: the hour, the gym, the gap, the countdown, the start, and the day after', () => {
  expect(at('2026-12-10T06:00')).toMatchObject({ kind: 'later', free: false, session: { uid: 'gym' } })
  expect(at('2026-12-10T09:00')).toMatchObject({ kind: 'event', until: parseLocal('2026-12-10T10:30') })
  expect(at('2026-12-10T11:00')).toMatchObject({ kind: 'later', free: true, at: parseLocal('2026-12-10T15:00') })
  expect(at('2026-12-10T14:15')).toMatchObject({ kind: 'near', left: 45 * MIN, soon: false })
  expect(at('2026-12-10T14:50')).toMatchObject({ kind: 'near', left: 10 * MIN, soon: true })
  expect(at('2026-12-10T15:08')).toMatchObject({ kind: 'started', since: 8 * MIN, session: { uid: 'first' } })
  // The evening's session was missed: the day is over, not done.
  expect(at('2026-12-10T22:00')).toMatchObject({ kind: 'ahead', days: 1, closed: false, session: { uid: 'tomorrow' } })
})

test('a day whose sessions are all answered is closed, and one ahead by more than three weeks is not named', () => {
  const answered = [
    { ...first, done: true },
    { ...last, done: true, skipped: true },
  ]
  expect(at('2026-12-10T19:00', [...answered, tomorrow])).toMatchObject({ kind: 'ahead', closed: true })
  const far = event('far', '2027-01-15T10:00', '2027-01-15T11:00')
  expect(at('2026-12-10T19:00', [...answered, far])).toBeNull()
})

test('the stopwatch leads whatever the clock says, and counts on past the planned time', () => {
  const began = instant('2026-12-10T10:00')
  const watch = { uid: 'last', startedAt: began, banked: 0, began }
  expect(at('2026-12-10T10:48', undefined, watch)).toMatchObject({ kind: 'timed', running: true, left: 12 * MIN })
  expect(at('2026-12-10T11:05', undefined, watch)).toMatchObject({ kind: 'timed', left: -5 * MIN, share: 1 })
})

test('a day away with nothing on it says until when', () => {
  const off = event('off', '2026-12-10T00:00', '2026-12-13T00:00', { calendar: 'me', kind: 'personal', allDay: true })
  expect(at('2026-12-10T12:00', [off, event('back', '2026-12-13T10:00', '2026-12-13T11:00')])).toMatchObject({
    kind: 'away',
    name: 'off',
    until: parseLocal('2026-12-12T00:00'),
  })
})
