import { expect, test } from 'vitest'

import { fixturePlan, itemAt } from '../fixtures'
import { parseLocal } from './dates'
import { weekBudget, weeklyHours } from './weekly-hours'

const session = itemAt(fixturePlan.events.filter((e) => e.kind === 'study'))

test('a session counts toward the week of its study day, after midnight on a Monday too', () => {
  const monday = { ...session, start: '2026-12-07T00:30', end: '2026-12-07T01:30' }
  const plain = { ...fixturePlan, events: [monday] }
  expect(weeklyHours(plain)).toEqual({ '2026-12-07': 1 })
  const sundayNights = { ...plain, meta: { ...plain.meta, studyTime: [{ day: 0, from: '22:00', to: '02:00' }] } }
  expect(weeklyHours(sundayNights)).toEqual({ '2026-11-30': 1 })
})

test('a week holds a fifth less of the budget for each of its weekdays off, down to the half hour', () => {
  const monday = parseLocal('2026-12-07T00:00')
  const plan = { ...fixturePlan, meta: { ...fixturePlan.meta, weeklyBudgetHours: 12, holidays: [] } }
  const off = (...holidays: string[]) => ({ ...plan, meta: { ...plan.meta, holidays } })
  expect(weekBudget(plan, monday)).toBe(12)
  expect(weekBudget(off('2026-12-08'), monday)).toBe(9.5)
  expect(weekBudget(off('2026-12-08', '2026-12-09'), monday)).toBe(7)
  expect(weekBudget(off('2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'), monday)).toBe(0)
})

test('a day off at the weekend or in another week leaves the budget whole', () => {
  const monday = parseLocal('2026-12-07T00:00')
  const plan = {
    ...fixturePlan,
    meta: { ...fixturePlan.meta, weeklyBudgetHours: 12, holidays: ['2026-12-12', '2026-12-13', '2026-12-14'] },
  }
  expect(weekBudget(plan, monday)).toBe(12)
})
