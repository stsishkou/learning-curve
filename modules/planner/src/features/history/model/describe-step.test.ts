import { m } from '@lc/i18n/messages'
import type { PlanChange } from '@lc/plan-domain'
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
