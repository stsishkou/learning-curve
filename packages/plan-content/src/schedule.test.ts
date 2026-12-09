import { isPlan } from '@lc/plan-domain'
import { expect, test } from 'vitest'

import { DEFAULT_CONFIG, buildPlan } from './schedule'

test('the generated plan is a plan and every event is in one of its calendars', () => {
  const plan = buildPlan(DEFAULT_CONFIG, '2026-11-22')
  expect(isPlan(plan)).toBe(true)
  const calendars = new Set(plan.calendars.map((c) => c.id))
  expect(plan.events.every((e) => calendars.has(e.calendar))).toBe(true)
})

test('the plan’s holidays are days set apart with their names, kept by the ids edits know them by', () => {
  const plan = buildPlan(DEFAULT_CONFIG, '2026-11-22')
  expect(plan.meta.days).toEqual([
    { id: 'holiday-2026-12-25', kind: 'holiday', from: '2026-12-25', name: 'Рождество (католическое)' },
    { id: 'holiday-2026-12-31', kind: 'holiday', from: '2026-12-31', name: 'Канун Нового года' },
    { id: 'holiday-2027-01-01', kind: 'holiday', from: '2027-01-01', name: 'Новый год' },
    { id: 'holiday-2027-01-07', kind: 'holiday', from: '2027-01-07', name: 'Рождество (православное)' },
  ])
  expect(plan.meta.holidays).toEqual(DEFAULT_CONFIG.holidays)
})
