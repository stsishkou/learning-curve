import { expect, test } from 'vitest'

import { applyChange, applyEdits, emptyEdits, parseLocal, weeklyHours, type Plan, type PlanEvent } from '../core'
import { easeDay } from './light'

const session = (uid: string, start: string, end: string): PlanEvent => ({
  uid,
  calendar: 'course',
  title: uid,
  start,
  end,
  description: '',
  kind: 'study',
  availability: 'busy',
})

// Wed 2 Dec: three one-hour sessions; Thu holds three hours, the day limit; the week budget is 5 h.
const plan: Plan = {
  meta: {
    title: 'Plan',
    version: 1,
    timezone: 'Europe/Minsk',
    generated: '2026-11-01T00:00',
    weeklyBudgetHours: 5,
    dayLimit: 3,
    holidays: [],
    planEnd: '2026-12-31',
  },
  calendars: [{ id: 'course', name: 'Course', color: '#112233', isNew: false }],
  events: [
    session('a', '2026-12-02T09:00', '2026-12-02T10:00'),
    session('b', '2026-12-02T11:00', '2026-12-02T12:00'),
    session('c', '2026-12-02T13:00', '2026-12-02T14:00'),
    session('thu', '2026-12-03T09:00', '2026-12-03T12:00'),
  ],
}

test('a light day keeps its first session to come and moves the rest on; off moves all, never past a week’s budget (CAP-light-rule, CAP-light-budget)', () => {
  const now = parseLocal('2026-12-02T09:30')
  const light = easeDay(plan, now, 'light')
  expect(light?.kept?.uid).toBe('a')
  expect(light?.moves.map((m) => m.event.uid)).toEqual(['b', 'c'])

  const after = applyEdits(plan, applyChange(plan, emptyEdits(), light?.change ?? fail(), now)).plan
  const week = weeklyHours(after)
  expect(week['2026-11-30']).toBe(5)
  expect(week['2026-12-07']).toBe(1)
  expect(after.events.find((e) => e.uid === 'b')?.start.slice(0, 10)).toBe('2026-12-04')

  const off = easeDay(plan, now, 'off')
  expect(off?.kept).toBeNull()
  expect(off?.moves.map((m) => m.event.uid)).toEqual(['a', 'b', 'c'])
  expect(easeDay({ ...plan, events: [plan.events[3] ?? fail()] }, now, 'off')).toBeNull()
})

function fail(): never {
  throw new Error('missing')
}
