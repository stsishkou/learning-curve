import { expect, test } from 'vitest'

import { fixturePlan } from '../fixtures'
import { endedSickLeave, extendedThrough, type DayEntry } from './days'
import type { Plan } from './types'

const withDays = (...days: DayEntry[]): Plan => ({ ...fixturePlan, meta: { ...fixturePlan.meta, days } })
const sick: DayEntry = { id: 'day-flu', kind: 'sick', from: '2026-12-07', to: '2026-12-08' }

test('the day after a sick leave ends is the day to ask whether it goes on', () => {
  const plan = withDays(sick)
  expect(endedSickLeave(plan, '2026-12-08')).toBeNull()
  expect(endedSickLeave(plan, '2026-12-09')).toEqual(sick)
  expect(endedSickLeave(plan, '2026-12-10')).toBeNull()
})

test('a day off or a vacation that ended is not asked about, and neither is a sick leave followed by time off', () => {
  expect(endedSickLeave(withDays({ ...sick, kind: 'vacation' }), '2026-12-09')).toBeNull()
  const then: DayEntry = { id: 'day-rest', kind: 'off', from: '2026-12-09' }
  expect(endedSickLeave(withDays(sick, then), '2026-12-09')).toBeNull()
  const label: DayEntry = { id: 'day-note', kind: 'note', from: '2026-12-09' }
  expect(endedSickLeave(withDays(sick, label), '2026-12-09')).toEqual(sick)
})

test('one more day keeps the entry and its id, and slides what the new day covers', () => {
  expect(extendedThrough(sick, '2026-12-09')).toEqual({ entry: { ...sick, to: '2026-12-09' }, slide: true })
})
