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
