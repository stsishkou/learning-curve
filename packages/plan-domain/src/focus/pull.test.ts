import { describe, expect, test } from 'vitest'

import { applyChange, applyEdits, emptyEdits, parseLocal, type Plan, type PlanEvent } from '../core'
import { pullStep } from './pull'

const NOW = parseLocal('2026-12-02T16:43')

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

const plan = (events: PlanEvent[]): Plan => ({
  meta: {
    title: 'Plan',
    version: 1,
    timezone: 'Europe/Minsk',
    generated: '2026-11-01T00:00',
    weeklyBudgetHours: 12,
    holidays: [],
    planEnd: '2026-12-31',
  },
  calendars: [
    { id: 'course', name: 'Course', color: '#112233', isNew: false },
    { id: 'other', name: 'Other', color: '#445566', isNew: false },
  ],
  events,
})

const course = plan([
  event('done', '2026-12-02T14:00', '2026-12-02T15:00', { done: true }),
  event('a', '2026-12-03T14:00', '2026-12-03T15:00'),
  event('b', '2026-12-03T15:00', '2026-12-03T16:00'),
  event('other', '2026-12-04T10:00', '2026-12-04T11:00', { calendar: 'other' }),
  event('c', '2026-12-04T14:00', '2026-12-04T15:00'),
  event('long', '2026-12-05T14:00', '2026-12-05T16:00'),
  event('d', '2026-12-08T14:00', '2026-12-08T15:00'),
])

describe('a session taken ahead', () => {
  test('moves to now on the five-minute grid and keeps its length', () => {
    expect(pullStep(course, 'a', NOW)).toMatchObject({
      type: 'session.pull',
      uid: 'a',
      start: '2026-12-02T16:40',
      end: '2026-12-02T17:40',
    })
  })

  test('the sessions after it in its course each take the slot before, up to one too long for its slot', () => {
    expect(pullStep(course, 'a', NOW)?.moves).toEqual([
      { uid: 'b', start: '2026-12-03T14:00', end: '2026-12-03T15:00' },
      { uid: 'c', start: '2026-12-03T15:00', end: '2026-12-03T16:00' },
    ])
  })

  test('a shorter session takes a longer slot from its start', () => {
    expect(pullStep(course, 'long', NOW)?.moves).toEqual([
      { uid: 'd', start: '2026-12-05T14:00', end: '2026-12-05T15:00' },
    ])
  })

  test.each([
    ['one of today', event('today', '2026-12-02T20:00', '2026-12-02T21:00')],
    ['a missed one', event('missed', '2026-12-01T20:00', '2026-12-01T21:00')],
    ['one that is done', event('over', '2026-12-03T20:00', '2026-12-03T21:00', { done: true })],
    ['what is no session', event('gym', '2026-12-03T20:00', '2026-12-03T21:00', { kind: 'personal' })],
  ])('%s is not taken ahead', (_name, one) => {
    expect(pullStep(plan([one]), one.uid, NOW)).toBeNull()
  })

  test('the change applies: the session is on today and remembers its day, the course has closed up', () => {
    const change = pullStep(course, 'a', NOW)
    if (!change) throw new Error('nothing to take ahead')
    const after = applyEdits(course, applyChange(course, emptyEdits(), change, 0)).plan
    const starts = Object.fromEntries(after.events.map((e) => [e.uid, e.start]))
    expect(starts).toMatchObject({
      a: '2026-12-02T16:40',
      b: '2026-12-03T14:00',
      c: '2026-12-03T15:00',
      long: '2026-12-05T14:00',
      other: '2026-12-04T10:00',
    })
    expect(after.events.find((e) => e.uid === 'a')?.pulled).toBe('2026-12-03')
    expect(after.events.find((e) => e.uid === 'b')).not.toHaveProperty('pulled')
  })
})
