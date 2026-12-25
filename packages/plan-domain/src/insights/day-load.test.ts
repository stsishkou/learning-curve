import { expect, test } from 'vitest'

import { HOUR, parseLocal, toLocalString } from '../core/dates'
import type { Plan, PlanEvent } from '../core/types'
import { fixturePlan } from '../fixtures'
import { dayLoad, dayRows, lighterDay } from './day-load'

// Wednesday, a study day
const WED = parseLocal('2026-12-16T00:00')
const event = (uid: string, hour: number, extra: Partial<PlanEvent> = {}): PlanEvent => ({
  uid,
  calendar: 'c',
  title: uid,
  start: toLocalString(WED + hour * HOUR),
  end: toLocalString(WED + (hour + 1) * HOUR),
  description: '',
  kind: 'study',
  availability: 'busy',
  ...extra,
})
const planOf = (events: PlanEvent[]): Plan => ({
  meta: { ...fixturePlan.meta, weeklyBudgetHours: 12, holidays: [] },
  calendars: [{ id: 'c', name: 'Course', color: '#336699', isNew: false }],
  events,
})
const plan = planOf([
  event('done', 9, { done: true }),
  event('gym', 14, { calendar: 'personal', kind: 'personal' }),
  event('a', 15),
  event('b', 18),
  event('tomorrow', 24 + 18),
])
const deadline = (hour: number) => event('deadline', hour, { kind: 'milestone', availability: 'free', allDay: true })

test('the day reads by the clock, with the free time ahead between its events and none of what has passed', () => {
  const rows = dayRows(plan, WED + 12 * HOUR)
  expect(rows.map((row) => (row.kind === 'event' ? row.event.uid : (row.e - row.s) / HOUR))).toEqual([
    'done',
    2,
    'gym',
    'a',
    2,
    'b',
  ])
  expect(dayLoad(plan, WED + 12 * HOUR)).toMatchObject({ sessions: 2, hours: 2, end: WED + 19 * HOUR })
  // A session under way counts what is left of it, not its whole hour (finding 26).
  expect(dayLoad(plan, WED + 18.5 * HOUR)).toMatchObject({ sessions: 1, hours: 0.5 })
  expect(dayLoad(plan, WED + 20 * HOUR)).toBeNull()
})

test('the last session moves to a later day clear of tomorrow, only while its deadline leaves room', () => {
  const lighter = lighterDay(plan, WED + 12 * HOUR)
  expect(lighter?.uid).toBe('b')
  // Its own hour is taken tomorrow, so the slot stands beside it.
  expect(lighter && new Date(lighter.slot.s).toISOString().slice(0, 10)).toBe('2026-12-17')
  expect(lighterDay(plan, WED + 17 * HOUR)).toBeNull()
  expect(lighterDay(planOf([...plan.events, deadline(24)]), WED + 12 * HOUR)).toBeNull()
})
