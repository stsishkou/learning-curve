import type { Plan, PlanEvent } from '@lc/plan-domain'
import { expect, test } from 'vitest'

import { chainsOf } from './chains'

const session = (uid: string, title: string, day: string, extra: Partial<PlanEvent> = {}): PlanEvent => ({
  uid,
  calendar: 'c',
  title,
  start: `${day}T11:00`,
  end: `${day}T12:00`,
  description: '',
  kind: 'study',
  availability: 'busy',
  ...extra,
})

const plan = (events: PlanEvent[]): Plan => ({
  meta: {
    title: 'Test',
    version: 1,
    timezone: 'Europe/Minsk',
    generated: '2026-11-22',
    weeklyBudgetHours: 12,
    holidays: [],
    planEnd: '2027-12-31',
  },
  calendars: [{ id: 'c', name: 'Course', color: '#2F5BEA', isNew: false }],
  events,
})

test('a part is joined to its topic, a sitting of a split session to its sittings, and a lone session to nothing', () => {
  const chains = chainsOf(
    plan([
      session('intro', 'Intro', '2026-12-07'),
      session('t1', 'Tools (1/3)', '2026-12-08'),
      session('t2', 'Tools (2/3)', '2026-12-09'),
      session('t2b', 'Tools (2/3)', '2026-12-10', { from: 't2' }),
      session('t3', 'Tools (3/3)', '2026-12-11'),
    ]),
  )
  expect(chains.has('intro')).toBe(false)
  expect(chains.get('t1')).toMatchObject({ kind: 'topic', calendar: 'c' })
  expect(chains.get('t1')?.events.map((e) => e.uid)).toEqual(['t1', 't2', 't2b', 't3'])
  expect(chains.get('t1')?.before?.uid).toBe('intro')
  expect(chains.get('t2b')).toMatchObject({ kind: 'sittings', key: 't2', before: null, after: null })
  expect(chains.get('t2')?.events.map((e) => e.uid)).toEqual(['t2', 't2b'])
})
