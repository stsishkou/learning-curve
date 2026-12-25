import { expect, test } from 'vitest'

import { fixturePlan, itemAt } from '../fixtures'
import { parseLocal } from './dates'
import type { Plan } from './types'
import { weekFigures } from './week-figures'

const session = itemAt(fixturePlan.events.filter((e) => e.kind === 'study'))
const MONDAY = parseLocal('2026-12-07T00:00')
const at = (day: string, done = false) => ({
  ...session,
  uid: `s-${day}`,
  start: `${day}T10:00`,
  end: `${day}T11:00`,
  done,
})

function planOf(events: Plan['events'], extra: Partial<Plan> = {}, meta: Partial<Plan['meta']> = {}): Plan {
  const { days: _days, ...base } = fixturePlan.meta
  return {
    ...fixturePlan,
    ...extra,
    events,
    meta: { ...base, weeklyBudgetHours: 12, holidays: [], ...meta },
  }
}

test("a week's figures keep done, planned, capacity and its Monday's plan apart, and name why capacity is lower (WF-three, WF-reasons)", () => {
  const events = [at('2026-12-07', true), at('2026-12-08'), at('2026-12-09'), at('2026-12-10')]
  const plain = weekFigures(planOf(events), MONDAY)
  expect(plain).toMatchObject({ done: 1, planned: 4, capacity: 12, mondayPlan: null })
  expect(plain.reasons).toEqual({ daysOff: [], lowered: null })

  const holiday = weekFigures(planOf(events, {}, { holidays: ['2026-12-09'] }), MONDAY)
  expect(holiday.capacity).toBe(9.5)
  expect(holiday.reasons.daysOff).toEqual([parseLocal('2026-12-09T00:00')])

  const lowered = weekFigures(planOf(events, {}, { weekCapacity: { '2026-12-07': { share: 0.5 } } }), MONDAY)
  expect(lowered.capacity).toBe(6)
  expect(lowered.reasons.lowered).toEqual({ share: 0.5 })

  const calendar = fixturePlan.calendars[0]?.id ?? ''
  const grown = weekFigures(planOf(events, { weekPlans: { '2026-12-07': { [calendar]: 2 } } }), MONDAY)
  expect(grown).toMatchObject({ planned: 4, mondayPlan: 2 })
})

test("a reviewed week's figures are the ones its review kept (WF-reviewed)", () => {
  const events = [at('2026-12-07', true)]
  const note = {
    week: '2026-12-07',
    note: '',
    planned: 5,
    done: 3,
    spent: 3,
    missed: 2,
    skipped: 0,
    goals: 0,
    goalsMet: 0,
  }
  expect(weekFigures(planOf(events, { weekNotes: [note] }), MONDAY)).toMatchObject({ done: 3, planned: 5 })
})
