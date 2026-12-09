import { expect, test } from 'vitest'

import { fixtureBase, itemAt } from '../fixtures'
import { planStats } from '../insights/stats'
import { parseLocal } from './dates'
import { PERSONAL_CALENDAR } from './kinds'
import { countsToBudget, occurrences } from './occurrences'
import { courseProgress, isSession } from './progress'
import type { Plan, PlanEvent } from './types'
import { weeklyHours } from './weekly-hours'

const session = itemAt(fixtureBase.events.filter((e) => e.kind === 'study' && e.calendar === 'certs'))
const WEEK = '2026-12-07'
const dentist: PlanEvent = {
  ...session,
  uid: 'dentist@learning-curve',
  title: 'Стоматолог',
  start: '2026-12-09T15:00',
  end: '2026-12-09T16:30',
  done: false,
}
const alone = (...events: PlanEvent[]): Plan => ({ ...fixtureBase, events })
const inWeek = (plan: Plan) => occurrences(plan, parseLocal(`${WEEK}T00:00`), parseLocal('2026-12-14T00:00'), new Set())

test('busy time away is never study, in any calendar', () => {
  const away = { ...dentist, kind: 'personal' as const }
  expect(isSession(away)).toBe(false)
  expect(weeklyHours(alone(away))).toEqual({})
  expect(inWeek(alone(away)).filter(countsToBudget)).toEqual([])
})

test('nothing in «Личное» is study, whatever kind it was given', () => {
  const there = { ...dentist, calendar: PERSONAL_CALENDAR }
  expect(isSession(there)).toBe(false)
  expect(weeklyHours(alone(there))).toEqual({})
  expect(inWeek(alone(there)).filter(countsToBudget)).toEqual([])
  expect(courseProgress(alone(session, there)).map((c) => c.calendar.id)).not.toContain(PERSONAL_CALENDAR)
})

test('a busy repeat is a habit, not study, in a course calendar too', () => {
  const standup = { ...dentist, rrule: 'FREQ=WEEKLY;BYDAY=WE' }
  expect(inWeek(alone(standup))).toHaveLength(1)
  expect(inWeek(alone(standup)).filter(countsToBudget)).toEqual([])
  expect(weeklyHours(alone(standup))).toEqual({})
})

test('a session counts the same everywhere: the week, the budget panel and the Progress table', () => {
  const plan = alone(dentist, { ...dentist, uid: 'away@learning-curve', kind: 'personal' })
  expect(weeklyHours(plan)).toEqual({ [WEEK]: 1.5 })
  expect(
    inWeek(plan)
      .filter(countsToBudget)
      .map((o) => o.uid),
  ).toEqual([dentist.uid])
  expect(planStats(plan, Date.parse('2026-12-10T09:00:00Z')).planned).toBe(1.5)
})
