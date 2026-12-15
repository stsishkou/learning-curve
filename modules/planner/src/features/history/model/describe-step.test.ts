import { m } from '@lc/i18n/messages'
import type { DayDraft, NewEvent, PlanChange } from '@lc/plan-domain'
import { expect, test } from 'vitest'

import { describeStep } from './describe-step'

const step = (change: PlanChange) => ({ at: '2026-11-29T09:00:00Z', change, subject: '' })

test('emptying the whole trash and deleting some items from it read differently', () => {
  expect(describeStep(step({ type: 'trash.empty' }))).toBe(m.history_trash_emptied())
  expect(describeStep(step({ type: 'trash.empty', calendars: ['journey'], events: ['a', 'b'] }))).toBe(
    m.history_trash_deleted({ count: 3 }),
  )
})

const named = (change: PlanChange) => describeStep({ ...step(change), subject: 'Journey' })

test('a planned finish set and one cleared read differently, each naming the course', () => {
  expect(named({ type: 'calendar.finish', id: 'journey', day: '2027-03-01' })).toBe(
    m.history_finish_set({ name: 'Journey' }),
  )
  expect(named({ type: 'calendar.finish', id: 'journey', day: null })).toBe(
    m.history_finish_cleared({ name: 'Journey' }),
  )
})

test('a group moved reads as events moved; a re-balance and a paced catch-up keep their names', () => {
  const moves = [
    { uid: 'a', start: '2026-12-01T12:00', end: '2026-12-01T13:00' },
    { uid: 'b', start: '2026-12-02T12:00', end: '2026-12-02T13:00' },
  ]
  expect(describeStep(step({ type: 'events.move', moves }))).toBe(m.history_moved_many({ count: 2 }))
  expect(describeStep(step({ type: 'events.move', moves, paced: true }))).toBe(m.history_replanned({ count: 2 }))
  expect(named({ type: 'events.move', moves, reason: 'rebalance', calendar: 'journey' })).toBe(
    m.history_rebalanced({ name: 'Journey' }),
  )
})

test('days set apart and a busy whole day say what they did with the sessions on them', () => {
  const moves = [{ uid: 'a', start: '2026-12-02T12:00', end: '2026-12-02T13:00' }]
  const entry: DayDraft = { kind: 'off', from: '2026-12-01' }
  const days = describeStep(step({ type: 'day.save', entry }))
  const parts = [
    { start: '2026-12-02T12:00', end: '2026-12-02T13:00' },
    { start: '2026-12-03T12:00', end: '2026-12-03T13:00' },
  ]
  const splits = [{ uid: 'b', parts }]
  const rebalanced = describeStep(step({ type: 'day.save', entry, moves }))
  expect(rebalanced).not.toBe(days)
  expect(describeStep(step({ type: 'day.save', entry, splits }))).toBe(rebalanced)
  expect(describeStep(step({ type: 'day.save', entry, slide: true }))).not.toBe(days)
  const event: NewEvent = {
    calendar: 'personal',
    title: 'Busy',
    start: '2026-12-01T00:00',
    end: '2026-12-02T00:00',
    description: '',
    availability: 'busy',
    allDay: true,
  }
  expect(named({ type: 'event.add', event })).toBe(m.history_added({ name: 'Journey' }))
  expect(named({ type: 'event.add', event, slide: true })).toBe(m.history_added_slid({ name: 'Journey' }))
  expect(named({ type: 'event.add', event, moves })).toBe(m.history_added_rebalanced({ name: 'Journey' }))
  expect(named({ type: 'event.add', event, splits })).toBe(m.history_added_rebalanced({ name: 'Journey' }))
})
