import { expect, test } from 'vitest'

import { HOUR, parseLocal, toLocalString } from '../core/dates'
import type { Plan, PlanEvent } from '../core/types'
import { fixturePlan } from '../fixtures'
import { courseCushion } from './cushion'

// Monday, with one study hour a day
const MON = parseLocal('2026-12-14T00:00')
const at = (day: number, extra: Partial<PlanEvent> = {}): PlanEvent => ({
  uid: `s${day}`,
  calendar: 'c',
  title: 'Topic',
  start: toLocalString(MON + (day * 24 + 9) * HOUR),
  end: toLocalString(MON + (day * 24 + 10) * HOUR),
  description: '',
  kind: 'study',
  availability: 'busy',
  ...extra,
})
const deadline = at(4, { uid: 'd', kind: 'milestone', availability: 'free', allDay: true })
const planOf = (events: PlanEvent[], budget = 12): Plan => ({
  meta: {
    ...fixturePlan.meta,
    weeklyBudgetHours: budget,
    holidays: [],
    studyTime: [1, 2, 3, 4, 5].map((day) => ({ day, from: '09:00', to: '10:00' })),
  },
  calendars: [{ id: 'c', name: 'Course', color: '#336699', isNew: false }],
  events,
})

test('the cushion is the sessions that still fit before the deadline day, not the days between', () => {
  // Monday and Thursday are taken; Tuesday and Wednesday are free, Friday is the deadline.
  expect(courseCushion(planOf([at(0), at(3), deadline]), MON, 'c')).toMatchObject({ days: 0, places: 2 })
  const full = planOf([at(0), at(1), at(2), at(3), deadline])
  expect(courseCushion(full, MON, 'c')).toMatchObject({ places: 0, overBudget: false })
  const meeting = { title: 'x', s: MON + 33 * HOUR, e: MON + 34 * HOUR }
  expect(courseCushion(planOf([at(0), at(3), deadline]), MON, 'c', [meeting])).toMatchObject({ places: 1 })
})

test('a week at its budget has no place left, but says one is free past it', () => {
  expect(courseCushion(planOf([at(0), at(3), deadline], 2), MON, 'c')).toMatchObject({ places: 0, overBudget: true })
  expect(courseCushion(planOf([at(0)]), MON, 'c')).toBeNull()
})
