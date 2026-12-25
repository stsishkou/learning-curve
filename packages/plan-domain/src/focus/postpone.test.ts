import { expect, test } from 'vitest'

import { applyChange, applyEdits, emptyEdits, parseLocal, type Plan, type PlanEvent } from '../core'
import { lateDay, postponeSteps } from './postpone'

const event = (uid: string, start: string, end: string, more: Partial<PlanEvent> = {}): PlanEvent => ({
  uid,
  calendar: 'course',
  title: uid,
  start,
  end,
  description: '',
  kind: 'study',
  availability: 'busy',
  ...more,
})

const plan: Plan = {
  meta: {
    title: 'Plan',
    version: 1,
    timezone: 'Europe/Minsk',
    generated: '2026-11-01T00:00',
    weeklyBudgetHours: 12,
    holidays: [],
    planEnd: '2026-12-31',
  },
  calendars: [{ id: 'course', name: 'Course', color: '#112233', isNew: false }],
  events: [
    event('a', '2026-12-02T14:00', '2026-12-02T15:00'),
    event('done', '2026-12-02T16:00', '2026-12-02T17:00', { done: true }),
    event('late', '2026-12-02T22:30', '2026-12-02T23:30'),
    event('far', '2026-12-02T20:00', '2026-12-02T21:00'),
  ],
}

const steps = (uid: string, now: string, minutes: number) => postponeSteps(plan, uid, parseLocal(now), minutes)
const slot = (uid: string, now: string, minutes: number) => {
  const first = postponeSteps(plan, uid, parseLocal(now), minutes)?.at(0)
  return first?.type === 'event.patch' ? first.patch : undefined
}

test('a session that is late is put off from the press, to the nearest five minutes', () => {
  expect(slot('a', '2026-12-02T14:03', 10)).toEqual({ start: '2026-12-02T14:15', end: '2026-12-02T15:15' })
  expect(slot('a', '2026-12-02T14:07', 10)).toEqual({ start: '2026-12-02T14:15', end: '2026-12-02T15:15' })
  expect(slot('a', '2026-12-02T14:08', 10)).toEqual({ start: '2026-12-02T14:20', end: '2026-12-02T15:20' })
  expect(slot('a', '2026-12-02T14:20', 30)).toEqual({ start: '2026-12-02T14:50', end: '2026-12-02T15:50' })
})

test('a session still ahead is put off from its own start', () => {
  expect(slot('a', '2026-12-02T13:52', 10)).toEqual({ start: '2026-12-02T14:10', end: '2026-12-02T15:10' })
  expect(slot('far', '2026-12-02T14:00', 5)).toEqual({ start: '2026-12-02T20:05', end: '2026-12-02T21:05' })
})

test('it never starts at a moment that has passed', () => {
  // 14:02 and five minutes is 14:07, nearest 14:05: still ahead of the press.
  expect(slot('a', '2026-12-02T14:02', 5)?.start).toBe('2026-12-02T14:05')
  // 14:06 and five minutes rounds to 14:10.
  expect(slot('a', '2026-12-02T14:06', 5)?.start).toBe('2026-12-02T14:10')
})

test('it keeps its length and the plan takes the change', () => {
  const change = postponeSteps(plan, 'a', parseLocal('2026-12-02T14:03'), 15)?.at(0)
  if (!change) throw new Error('no change')
  const moved = applyEdits(plan, applyChange(plan, emptyEdits(), change, 0)).plan.events.find((e) => e.uid === 'a')
  expect(moved).toMatchObject({ start: '2026-12-02T14:20', end: '2026-12-02T15:20' })
})

test('what is unknown or finished is not moved', () => {
  expect(steps('none', '2026-12-02T13:55', 10)).toBeNull()
  expect(steps('done', '2026-12-02T15:55', 10)).toBeNull()
})

test('an event put off may run past midnight', () => {
  expect(slot('late', '2026-12-02T23:10', 15)).toEqual({ start: '2026-12-02T23:25', end: '2026-12-03T00:25' })
})

const one = event('one', '2026-12-02T13:00', '2026-12-02T14:00')
const two = event('two', '2026-12-02T14:00', '2026-12-02T15:00', { kind: 'personal' })
const three = event('three', '2026-12-02T18:00', '2026-12-02T19:00')
const dayOf = (...events: PlanEvent[]): Plan => ({ ...plan, events })
const moves = (source: Plan, uid: string, now: string, minutes: number, timed: string | null = null) =>
  postponeSteps(source, uid, parseLocal(now), minutes, { push: true, timed })
const moveTo = (uid: string, start: string, end: string) => ({
  uid,
  start: `2026-12-02T${start}`,
  end: `2026-12-02T${end}`,
})
const patch = (uid: string, start: string, end: string) => {
  const { start: s, end: e } = moveTo(uid, start, end)
  return { type: 'event.patch', uid, patch: { start: s, end: e } }
}
/** Several events moved are one change, so one step of history */
const together = (...slots: (ReturnType<typeof moveTo> & { day?: string })[]) => [{ type: 'events.move', moves: slots }]
const BEFORE = '2026-12-02T12:50'

test('a shift pushes what the move would overlap and leaves the rest', () => {
  expect(moves(dayOf(one, two, three), 'one', BEFORE, 10)).toEqual(
    together(moveTo('one', '13:10', '14:10'), moveTo('two', '14:10', '15:10')),
  )
})

test('two events that start together are both pushed and stay side by side', () => {
  const twin = event('twin', '2026-12-02T14:00', '2026-12-02T14:30')
  expect(moves(dayOf(one, two, twin, three), 'one', BEFORE, 10)).toEqual(
    together(moveTo('one', '13:10', '14:10'), moveTo('twin', '14:10', '14:40'), moveTo('two', '14:10', '15:10')),
  )
})

test('a pushed event pushes the next, and a gap ends the chain', () => {
  const next = event('next', '2026-12-02T15:05', '2026-12-02T16:00')
  expect(moves(dayOf(one, two, next, three), 'one', BEFORE, 10)).toEqual(
    together(moveTo('one', '13:10', '14:10'), moveTo('two', '14:10', '15:10'), moveTo('next', '15:10', '16:05')),
  )
})

test('an event that starts where the moved one now ends stays', () => {
  const touching = event('touching', '2026-12-02T14:10', '2026-12-02T15:00')
  expect(moves(dayOf(one, touching), 'one', BEFORE, 10)).toEqual([patch('one', '13:10', '14:10')])
})

test('what lay over the event before the press stays', () => {
  const over = event('over', '2026-12-02T13:30', '2026-12-02T14:30')
  expect(moves(dayOf(one, over), 'one', BEFORE, 10)).toEqual([patch('one', '13:10', '14:10')])
})

test('an event without a reminder, a finished session and the one on the stopwatch are not pushed', () => {
  const only = [patch('one', '13:10', '14:10')]
  expect(moves(dayOf(one, { ...two, reminder: 'off' }), 'one', BEFORE, 10)).toEqual(only)
  expect(moves(dayOf(one, { ...two, kind: 'study', done: true }), 'one', BEFORE, 10)).toEqual(only)
  expect(moves(dayOf(one, two), 'one', BEFORE, 10, 'two')).toEqual(only)
  const wholeDay = event('whole', '2026-12-02', '2026-12-02', { allDay: true })
  expect(moves(dayOf(one, wholeDay), 'one', BEFORE, 10)).toEqual(only)
})

test('an event on a hidden calendar is not pushed', () => {
  const hidden: Plan = { ...dayOf(one, { ...two, calendar: 'other' }) }
  hidden.calendars = [...plan.calendars, { id: 'other', name: 'Other', color: '#445566', isNew: false, hidden: true }]
  expect(moves(hidden, 'one', BEFORE, 10)).toEqual([patch('one', '13:10', '14:10')])
})

test('a repeat is moved for that day only', () => {
  const daily = { ...two, start: '2026-12-01T14:00', end: '2026-12-01T15:00', rrule: 'FREQ=WEEKLY;BYDAY=TU,WE' }
  const detach = {
    type: 'event.detach',
    uid: 'two',
    day: '2026-12-02',
    start: '2026-12-02T14:10',
    end: '2026-12-02T15:10',
  }
  expect(moves(dayOf(one, daily), 'one', BEFORE, 10)).toEqual(
    together(moveTo('one', '13:10', '14:10'), { ...moveTo('two', '14:10', '15:10'), day: '2026-12-02' }),
  )
  expect(postponeSteps(dayOf(daily), 'two', parseLocal('2026-12-02T13:50'), 10)).toEqual([detach])
})

test('a shift late in the evening pushes the last session past midnight', () => {
  const evening = event('evening', '2026-12-02T22:00', '2026-12-02T23:00')
  const night = event('night', '2026-12-02T23:00', '2026-12-03T00:00')
  expect(moves(dayOf(evening, night), 'evening', '2026-12-02T22:28', 10)).toEqual(
    together(moveTo('evening', '22:40', '23:40'), {
      uid: 'night',
      start: '2026-12-02T23:40',
      end: '2026-12-03T00:40',
    }),
  )
})

test('the plan takes a shift that runs past midnight', () => {
  const evening = event('evening', '2026-12-02T22:00', '2026-12-02T23:00')
  const night = event('night', '2026-12-02T23:00', '2026-12-03T00:00')
  const source = dayOf(evening, night)
  const [change] = moves(source, 'evening', '2026-12-02T22:28', 10) ?? []
  if (!change) throw new Error('no change')
  const after = applyEdits(source, applyChange(source, emptyEdits(), change, 0)).plan.events
  expect(after.find((e) => e.uid === 'night')).toMatchObject({ start: '2026-12-02T23:40', end: '2026-12-03T00:40' })
})

test('a shift past midnight goes on pushing the events after it', () => {
  const night = event('night', '2026-12-02T23:00', '2026-12-03T00:00')
  const early = event('early', '2026-12-03T00:00', '2026-12-03T00:30')
  const morning = event('morning', '2026-12-03T09:00', '2026-12-03T10:00')
  expect(moves(dayOf(night, early, morning), 'night', '2026-12-02T22:50', 10)).toEqual(
    together(
      { uid: 'night', start: '2026-12-02T23:10', end: '2026-12-03T00:10' },
      { uid: 'early', start: '2026-12-03T00:10', end: '2026-12-03T00:40' },
    ),
  )
})

test('without push only the event itself moves, whatever its kind', () => {
  expect(postponeSteps(dayOf(one, two, three), 'one', parseLocal(BEFORE), 10)).toEqual([patch('one', '13:10', '14:10')])
  expect(postponeSteps(dayOf(one, two, three), 'two', parseLocal('2026-12-02T13:50'), 10)).toEqual([
    patch('two', '14:10', '15:10'),
  ])
})

test('an event with its reminder off is not put off', () => {
  expect(postponeSteps(dayOf({ ...two, reminder: 'off' }), 'two', parseLocal(BEFORE), 10)).toBeNull()
})

test('a shift pressed late does not push an event the move never reaches', () => {
  const standup = event('standup', '2026-12-02T14:00', '2026-12-02T14:15')
  expect(moves(dayOf(one, standup), 'one', '2026-12-02T13:50', 30)).toEqual([patch('one', '14:20', '15:20')])
})

const evening: Plan = {
  ...plan,
  events: [
    event('one', '2026-12-02T17:00', '2026-12-02T18:00'),
    event('two', '2026-12-02T18:00', '2026-12-02T19:00'),
    event('gym', '2026-12-02T19:00', '2026-12-02T19:30', { kind: 'personal' }),
    event('fixed', '2026-12-02T19:30', '2026-12-02T20:00', { reminder: 'off' }),
    event('night', '2026-12-02T21:00', '2026-12-02T22:00'),
  ],
}
const slid = (now: string, timed: Parameters<typeof lateDay>[2] = null) => {
  const day = lateDay(evening, parseLocal(now), timed)
  return day && { late: day.late / 60_000, uids: day.moves.map((m) => m.event.uid), change: day.change }
}

test('a session nobody started moves to now with what it is in the way of, as Shift later moves it', () => {
  const now = '2026-12-02T17:23'
  expect(slid('2026-12-02T17:12')).toBeNull()
  expect(slid(now)).toMatchObject({ late: 25, uids: ['one', 'two', 'gym'] })
  expect([slid(now)?.change]).toEqual(postponeSteps(evening, 'one', parseLocal(now), 0, { push: true }))
})

test('a session on the stopwatch stays, and what it runs into moves to where it will end', () => {
  const left = 40 * 60_000
  // Begun at 17:25: it ends at 18:25.
  expect(slid('2026-12-02T17:45', { uid: 'one', left })).toMatchObject({
    late: 25,
    uids: ['two', 'gym'],
    change: { moves: [{ uid: 'two', start: '2026-12-02T18:25', end: '2026-12-02T19:25' }, { uid: 'gym' }] },
  })
  expect(slid('2026-12-02T17:20', { uid: 'one', left })).toBeNull()
  // Nothing follows the last one, so there is nothing to offer.
  expect(slid('2026-12-02T21:40', { uid: 'night', left })).toBeNull()
})
