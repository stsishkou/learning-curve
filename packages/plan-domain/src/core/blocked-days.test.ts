import { expect, test } from 'vitest'

import { fixtureNow, fixturePlan } from '../fixtures'
import { blockedDays } from './blocked-days'
import { DAY, HOUR, parseLocal, ymd } from './dates'
import { nextFreeSlot } from './free-slot'
import { overlapping } from './occurrences'
import { studyHoursOn } from './rules'
import type { Plan, PlanEvent } from './types'

const trip: PlanEvent = {
  uid: 'trip@learning-curve',
  calendar: 'journey',
  title: 'Поездка',
  start: '2026-12-01T00:00',
  end: '2026-12-04T00:00',
  description: '',
  kind: 'personal',
  availability: 'busy',
  allDay: true,
}
const withEvent = (event: PlanEvent): Plan => ({ ...fixturePlan, events: [...fixturePlan.events, event] })

test('blocked days hold the holidays and the days of busy all-day events', () => {
  const blocked = blockedDays(withEvent(trip))
  for (const day of [...fixturePlan.meta.holidays, '2026-12-01', '2026-12-02', '2026-12-03']) {
    expect(blocked.has(day)).toBe(true)
  }
  expect(blocked.has('2026-12-04')).toBe(false)
  expect(blockedDays(withEvent({ ...trip, availability: 'free' })).has('2026-12-02')).toBe(false)
})

test("a hidden calendar's busy all-day event still blocks", () => {
  const plan = withEvent(trip)
  const hidden = { ...plan, calendars: plan.calendars.map((c) => ({ ...c, hidden: true })) }
  expect(blockedDays(hidden).has('2026-12-02')).toBe(true)
})

test('a weekly busy all-day event blocks each of its days until it ends', () => {
  const blocked = blockedDays(
    withEvent({ ...trip, end: '2026-12-02T00:00', rrule: 'FREQ=WEEKLY;BYDAY=TU;UNTIL=20261215T205959Z' }),
  )
  expect(['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22'].map((day) => blocked.has(day))).toEqual([
    true,
    true,
    true,
    false,
  ])
})

test('the next free slot skips a day a busy all-day event covers', () => {
  const plain = nextFreeSlot(fixturePlan, { from: fixtureNow, length: HOUR })
  if (!plain) throw new Error('the fixture has a free slot')
  const day = ymd(plain.s)
  const blocked = withEvent({ ...trip, start: `${day}T00:00`, end: `${ymd(plain.s + DAY)}T00:00` })
  const slot = nextFreeSlot(blocked, { from: fixtureNow, length: HOUR })
  expect(slot && ymd(slot.s)).not.toBe(day)
})

test('a slot on a busy all-day day overlaps that event, and the day counts no more study', () => {
  const plan = withEvent(trip)
  const slot = { s: parseLocal('2026-12-02T10:00'), e: parseLocal('2026-12-02T11:00') }
  expect(overlapping(plan, slot).map((o) => o.uid)).toContain(trip.uid)
  expect(overlapping(withEvent({ ...trip, availability: 'free' }), slot).map((o) => o.uid)).not.toContain(trip.uid)
  expect(studyHoursOn(plan, '2026-12-02')).toBe(studyHoursOn(fixturePlan, '2026-12-02'))
})
