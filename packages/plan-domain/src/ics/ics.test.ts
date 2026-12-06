import { expect, test } from 'vitest'

import type { PlanCalendar, PlanEvent } from '../core/types'
import { buildICS } from './ics'

const CALENDAR: PlanCalendar = { id: 'journey', name: 'Journey', color: '#336699', isNew: false }
const ics = (event: PlanEvent) => buildICS(CALENDAR, [event], 'Europe/Minsk')

const allDay = (start: string, end: string): PlanEvent => ({
  uid: 'trip@learning-curve',
  calendar: 'journey',
  title: 'Поездка',
  start,
  end,
  description: '',
  kind: 'personal',
  availability: 'busy',
  allDay: true,
})

test('a session goes out with its course first, and anything else under its own title', () => {
  const course: PlanCalendar = { ...CALENDAR, short: 'AJ' }
  const session: PlanEvent = { ...allDay('2026-12-01T19:00', '2026-12-01T20:00'), title: 'Агенты (1/2)', kind: 'study' }
  delete session.allDay
  const out = buildICS(course, [session, allDay('2026-12-01T00:00', '2026-12-02T00:00')], 'Europe/Minsk')
  expect(out).toContain('SUMMARY:AJ — Агенты (1/2)')
  expect(out).toContain('SUMMARY:Поездка')
})

test('a multi-day all-day event goes out with the day after its last as the end', () => {
  const out = ics(allDay('2026-12-01T00:00', '2026-12-04T00:00'))
  expect(out).toContain('DTSTART;VALUE=DATE:20261201')
  expect(out).toContain('DTEND;VALUE=DATE:20261204')
})

test('a deadline whose end equals its start ends the next day', () => {
  expect(ics(allDay('2026-12-25T00:00', '2026-12-25T00:00'))).toContain('DTEND;VALUE=DATE:20261226')
})

test('an all-day repeat names its skipped days and its last day as dates', () => {
  const out = ics({
    ...allDay('2026-12-07T00:00', '2026-12-08T00:00'),
    rrule: 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20261228T205959Z',
    skip: ['2026-12-14'],
  })
  expect(out).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO;UNTIL=20261228')
  expect(out).not.toContain('T205959Z')
  expect(out).toContain('EXDATE;VALUE=DATE:20261214')
})

const timed = (fields: Partial<PlanEvent> = {}): PlanEvent => {
  const { allDay: _whole, ...event } = allDay('2026-12-01T19:00', '2026-12-01T20:00')
  return { ...event, kind: 'study', ...fields }
}
const trigger = (event: PlanEvent, alarm?: number) =>
  buildICS(CALENDAR, [event], 'Europe/Minsk', { alarm }).match(/TRIGGER:(\S+)/)?.[1] ?? null

test('an event with its own reminder goes out with it, whatever the export asks for', () => {
  expect(trigger(timed({ reminder: 30 }))).toBe('-PT30M')
  expect(trigger(timed({ reminder: 30 }), 10)).toBe('-PT30M')
  expect(trigger(timed({ reminder: 0 }), 10)).toBe('PT0M')
  expect(trigger(timed({ reminder: 45, availability: 'free' }))).toBe('-PT45M')
})

test('an event with its reminder off has none, and one without a choice takes the alarm of the export', () => {
  expect(trigger(timed({ reminder: 'off' }), 10)).toBeNull()
  expect(trigger(timed(), 10)).toBe('-PT10M')
  expect(trigger(timed())).toBeNull()
  expect(trigger(timed({ availability: 'free' }), 10)).toBeNull()
  expect(trigger(timed({ reminder: 30, done: true }), 10)).toBeNull()
})
