import { expect, test } from 'vitest'

import { fixturePlan, itemAt } from '../fixtures'
import { parseLocal } from './dates'
import type { DayEntry } from './days'
import { PERSONAL_CALENDAR } from './kinds'
import type { PlanEvent } from './types'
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

test('a busy whole day switched to a day off lowers the budget; a vacation where study may happen still does', () => {
  const monday = parseLocal('2026-12-07T00:00')
  const { days: _days, ...meta } = fixturePlan.meta
  const plan = { ...fixturePlan, meta: { ...meta, weeklyBudgetHours: 12, holidays: [] } }
  const dacha = {
    uid: 'dacha',
    calendar: PERSONAL_CALENDAR,
    title: 'Дача',
    start: '2026-12-08T00:00',
    end: '2026-12-09T00:00',
    description: '',
    kind: 'personal',
    availability: 'busy',
    allDay: true,
  } satisfies PlanEvent
  expect(weekBudget({ ...plan, events: [dacha] }, monday)).toBe(12)
  expect(weekBudget({ ...plan, events: [{ ...dacha, dayOff: true }] }, monday)).toBe(9.5)
  const away = { busy: { dayOff: true, study: false } }
  expect(weekBudget({ ...plan, meta: { ...plan.meta, away }, events: [dacha] }, monday)).toBe(9.5)
  const trip = { id: 'trip', kind: 'vacation', from: '2026-12-09', study: true } satisfies DayEntry
  expect(weekBudget({ ...plan, meta: { ...plan.meta, days: [trip] } }, monday)).toBe(9.5)
})
