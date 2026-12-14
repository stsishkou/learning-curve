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
    { id: 'holiday-2026-12-31', kind: 'note', from: '2026-12-31', name: 'Канун Нового года' },
    { id: 'holiday-2027-01-01', kind: 'holiday', from: '2027-01-01', name: 'Новый год' },
    { id: 'holiday-2027-01-07', kind: 'holiday', from: '2027-01-07', name: 'Рождество (православное)' },
    { id: 'holiday-2027-03-08', kind: 'holiday', from: '2027-03-08', name: 'Международный женский день' },
  ])
  expect(plan.meta.holidays).toEqual(['2026-12-25', '2027-01-01', '2027-01-07', '2027-03-08'])
})

test('31 Dec is a working day with a name, and on 8 Mar, a holiday, no session is planned', () => {
  const plan = buildPlan(DEFAULT_CONFIG, '2026-11-22')
  expect(plan.meta.holidays).not.toContain('2026-12-31')
  expect(plan.events.filter((e) => e.start.startsWith('2027-03-08'))).toEqual([])
})
