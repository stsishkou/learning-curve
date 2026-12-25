import { expect, test } from 'vitest'

import { fixtureBase, itemAt } from '../fixtures'
import { DAY, mondayOf, parseLocal, startOfDay } from './dates'
import { weekReview } from './goals'
import { PERSONAL_CALENDAR } from './kinds'
import { outcomeOf, studyDayPassed } from './outcome'
import type { PlanEvent, StudyWindow } from './types'

const session = itemAt(fixtureBase.events.filter((e) => e.kind === 'study' && !e.rrule && !e.allDay))
const at = (e: PlanEvent) => ({ ...e, s: parseLocal(e.start), e: parseLocal(e.end) })
const open = at({ ...session, start: '2026-12-09T10:00', end: '2026-12-09T11:00', done: false, skipped: false })
const minute = 60_000

test('a session ticked done is done, and one ticked skipped is skipped, whatever the clock', () => {
  expect(outcomeOf({ ...open, done: true }, open.e + minute)).toBe('done')
  expect(outcomeOf({ ...open, done: true }, open.s - minute)).toBe('done')
  expect(outcomeOf({ ...open, done: true, skipped: true }, open.e + minute)).toBe('skipped')
  expect(outcomeOf({ ...open, skipped: true }, open.s - minute)).toBe('skipped')
})

test('a session neither done nor skipped waits for its mark while its study day lasts', () => {
  expect(outcomeOf(open, open.e)).toBe('waiting')
  expect(outcomeOf(open, open.e + 30 * minute)).toBe('waiting')
  expect(outcomeOf(open, parseLocal('2026-12-09T23:59'))).toBe('waiting')
})

test('a session neither done nor skipped is missed once its study day has ended', () => {
  expect(outcomeOf(open, parseLocal('2026-12-10T00:00'))).toBe('missed')
  expect(outcomeOf(open, parseLocal('2026-12-11T09:00'))).toBe('missed')
})

test('a study window past midnight keeps the day open until the window closes', () => {
  // Wednesday 9 Dec has a window from 20:00 to 01:00 of the next morning.
  const late: StudyWindow[] = [{ day: 3, from: '20:00', to: '01:00' }]
  expect(outcomeOf(open, parseLocal('2026-12-10T00:30'), late)).toBe('waiting')
  expect(outcomeOf(open, parseLocal('2026-12-10T01:00'), late)).toBe('missed')
  expect(studyDayPassed(open.s, parseLocal('2026-12-10T00:30'), late)).toBe(false)
  expect(studyDayPassed(open.s, parseLocal('2026-12-10T00:30'))).toBe(true)
})

test('a session running is now, and one still to come is ahead', () => {
  expect(outcomeOf(open, open.s)).toBe('now')
  expect(outcomeOf(open, open.e - minute)).toBe('now')
  expect(outcomeOf(open, open.s - minute)).toBe('ahead')
})

test('only a session can be missed: a personal event, a free block or a repeat just passes', () => {
  const later = parseLocal('2026-12-10T09:00')
  expect(outcomeOf({ ...open, calendar: PERSONAL_CALENDAR, kind: 'personal' }, later)).toBe('ahead')
  expect(outcomeOf({ ...open, availability: 'free' }, later)).toBe('ahead')
  expect(outcomeOf({ ...open, rrule: 'FREQ=WEEKLY' }, later)).toBe('ahead')
})

test('without a clock nothing is missed or now', () => {
  expect(outcomeOf(open, null)).toBe('ahead')
  expect(outcomeOf({ ...open, done: true }, null)).toBe('done')
})

test('a week counts a session waiting for its mark as not missed until its study day ends', () => {
  const alone = { ...fixtureBase, events: [{ ...session, done: false, skipped: false }] }
  const end = parseLocal(session.end)
  const monday = mondayOf(end)
  expect(weekReview(alone, monday, end + minute).missed).toBe(0)
  expect(weekReview(alone, monday, startOfDay(end) + DAY + minute).missed).toBe(1)
})
