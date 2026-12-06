import { expect, test } from 'vitest'

import { applyChange, applyEdits, emptyEdits, parseLocal, type Plan, type PlanEvent } from '../core'
import { postponeStep } from './postpone'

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

const slot = (uid: string, now: string, minutes: number) => postponeStep(plan, uid, parseLocal(now), minutes)?.patch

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
  const change = postponeStep(plan, 'a', parseLocal('2026-12-02T14:03'), 15)
  if (!change) throw new Error('no change')
  const moved = applyEdits(plan, applyChange(plan, emptyEdits(), change, 0)).plan.events.find((e) => e.uid === 'a')
  expect(moved).toMatchObject({ start: '2026-12-02T14:20', end: '2026-12-02T15:20' })
})

test('what is not an open session, or would run past midnight, is not moved', () => {
  expect(slot('none', '2026-12-02T13:55', 10)).toBeUndefined()
  expect(slot('done', '2026-12-02T15:55', 10)).toBeUndefined()
  // An hour from 23:25 ends tomorrow.
  expect(slot('late', '2026-12-02T23:10', 15)).toBeUndefined()
})
