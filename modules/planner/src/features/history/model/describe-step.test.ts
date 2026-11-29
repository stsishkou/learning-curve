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
