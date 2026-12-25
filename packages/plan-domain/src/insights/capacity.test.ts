import { expect, test } from 'vitest'

import { applyChange, applyEdits, deadlineChange, emptyEdits, parseLocal } from '../core'
import { fixtureBase } from '../fixtures'
import { easeWeek } from './capacity'

test('a week over its capacity gives up the sessions of a course with no deadline before one with a deadline (CAP-week-moves)', () => {
  const now = parseLocal('2027-01-05T09:00')
  const change = deadlineChange(fixtureBase, 'hfllm', '2027-01-20')
  if (!change) throw new Error('hfllm has no deadline to set')
  const plan = applyEdits(fixtureBase, applyChange(fixtureBase, emptyEdits(), change, now)).plan
  const eased = easeWeek(plan, parseLocal('2027-01-11T00:00'), { hours: 8 }, now)
  expect(eased.moves.length).toBeGreaterThan(0)
  expect(eased.moves.map((m) => m.event.calendar)).not.toContain('hfllm')
})
