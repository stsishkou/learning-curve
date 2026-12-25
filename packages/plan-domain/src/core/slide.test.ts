import { expect, test } from 'vitest'

import { fixturePlan, itemAt } from '../fixtures'
import { addDays } from './dates'
import { PERSONAL_CALENDAR } from './kinds'
import { isSession } from './progress'
import { planWithDay, sessionsNewlyBlocked } from './slide'
import type { Plan, PlanEvent } from './types'

const open = itemAt(fixturePlan.events.filter((e) => isSession(e) && !e.done && !e.rrule && e.start >= '2026-11-24'))
const day = open.start.slice(0, 10)
const on = (plan: Plan) => plan.events.filter((e) => isSession(e) && !e.done && !e.rrule && e.start.startsWith(day))
const busyDay: PlanEvent = {
  uid: 'busy',
  calendar: PERSONAL_CALENDAR,
  title: 'Busy',
  start: `${day}T00:00`,
  end: `${addDays(day, 1)}T00:00`,
  description: '',
  kind: 'personal',
  availability: 'busy',
  allDay: true,
}
const withEvent = (event: PlanEvent): Plan => ({ ...fixturePlan, events: [...fixturePlan.events, event] })

test('a new day off lands on the open sessions of the days it newly keeps study off', () => {
  const off = planWithDay(fixturePlan, { kind: 'off', from: day })
  expect(sessionsNewlyBlocked(fixturePlan, off).map((e) => e.uid)).toEqual(on(fixturePlan).map((e) => e.uid))
  expect(sessionsNewlyBlocked(fixturePlan, withEvent(busyDay)).map((e) => e.uid)).toEqual(
    on(fixturePlan).map((e) => e.uid),
  )
})

test('a day already kept off, a label, a free day and a day open to study land on nothing new', () => {
  const off = planWithDay(fixturePlan, { kind: 'off', from: day })
  expect(sessionsNewlyBlocked(off, planWithDay(off, { kind: 'vacation', from: day, name: 'Trip' }))).toEqual([])
  expect(sessionsNewlyBlocked(fixturePlan, planWithDay(fixturePlan, { kind: 'note', from: day }))).toEqual([])
  expect(sessionsNewlyBlocked(fixturePlan, withEvent({ ...busyDay, availability: 'free' }))).toEqual([])
  expect(sessionsNewlyBlocked(fixturePlan, withEvent({ ...busyDay, study: true }))).toEqual([])
})

test('a skipped session is settled: a new day off does not land on it', () => {
  const skipped: Plan = {
    ...fixturePlan,
    events: fixturePlan.events.map((e) => (e.uid === open.uid ? { ...e, done: true, skipped: true } : e)),
  }
  const off = planWithDay(skipped, { kind: 'off', from: day })
  expect(sessionsNewlyBlocked(skipped, off).map((e) => e.uid)).not.toContain(open.uid)
})
