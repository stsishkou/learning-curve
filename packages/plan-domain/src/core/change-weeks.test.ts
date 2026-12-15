import { expect, test } from 'vitest'

import { fixturePlan, itemAt } from '../fixtures'
import { changeWeeks } from './change-weeks'
import { diffPlans } from './diff'
import type { Plan, PlanEvent } from './types'

const base = itemAt(fixturePlan.events.filter((e) => e.kind === 'study'))
const session = (uid: string, start: string, hours = 1): PlanEvent => ({
  ...base,
  uid,
  start,
  end: `${start.slice(0, 11)}${String(Number(start.slice(11, 13)) + hours).padStart(2, '0')}:00`,
})
const planOf = (events: PlanEvent[]): Plan => ({
  ...fixturePlan,
  meta: { ...fixturePlan.meta, weeklyBudgetHours: 12, holidays: ['2026-12-16'] },
  events,
})

test('each week a change touches: what leaves it, arrives and moves inside it, and its hours against its budget', () => {
  const before = planOf([
    session('a', '2026-12-07T11:00'),
    session('b', '2026-12-08T11:00', 2),
    session('c', '2026-12-14T11:00'),
    session('d', '2026-12-15T11:00'),
  ])
  const after = planOf([
    session('a', '2026-12-09T11:00'),
    session('b', '2026-12-15T12:00', 2),
    session('c', '2026-12-21T11:00'),
    session('e', '2026-12-22T11:00'),
    session('d', '2026-12-15T11:00'),
  ])
  expect(changeWeeks(before, after, diffPlans(before, after))).toEqual([
    { week: '2026-12-07', out: 1, in: 0, within: 1, before: 3, after: 1, budget: 12, budgetBefore: 12 },
    { week: '2026-12-14', out: 1, in: 1, within: 0, before: 2, after: 3, budget: 9.5, budgetBefore: 9.5 },
    { week: '2026-12-21', out: 0, in: 2, within: 0, before: 0, after: 2, budget: 12, budgetBefore: 12 },
  ])
})

test('the hours before are against the budget before: a day off the change adds lowers only the one after', () => {
  const before = planOf([session('a', '2026-12-07T11:00')])
  const after: Plan = {
    ...planOf([session('a', '2026-12-08T11:00')]),
    meta: { ...before.meta, holidays: ['2026-12-16', '2026-12-09'] },
  }
  const [week] = changeWeeks(before, after, diffPlans(before, after))
  expect(week).toMatchObject({ week: '2026-12-07', budget: 9.5, budgetBefore: 12 })
})

test('a change that moves nothing touches no week', () => {
  const plan = planOf([session('a', '2026-12-07T11:00')])
  const renamed = planOf([{ ...session('a', '2026-12-07T11:00'), title: 'Another' }])
  expect(changeWeeks(plan, renamed, diffPlans(plan, renamed))).toEqual([])
})
