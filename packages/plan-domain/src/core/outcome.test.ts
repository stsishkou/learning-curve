import { expect, test } from 'vitest'

import { fixtureBase, itemAt } from '../fixtures'
import { parseLocal } from './dates'
import { PERSONAL_CALENDAR } from './kinds'
import { outcomeOf } from './outcome'
import type { PlanEvent } from './types'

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

test('a session neither done nor skipped is missed once its end has passed', () => {
  expect(outcomeOf(open, open.e)).toBe('missed')
  expect(outcomeOf(open, open.e + 30 * minute)).toBe('missed')
})

test('a session running is now, and one still to come is ahead', () => {
  expect(outcomeOf(open, open.s)).toBe('now')
  expect(outcomeOf(open, open.e - minute)).toBe('now')
  expect(outcomeOf(open, open.s - minute)).toBe('ahead')
})

test('only a session can be missed: a personal event, a free block or a repeat just passes', () => {
  const later = open.e + minute
  expect(outcomeOf({ ...open, calendar: PERSONAL_CALENDAR, kind: 'personal' }, later)).toBe('ahead')
  expect(outcomeOf({ ...open, availability: 'free' }, later)).toBe('ahead')
  expect(outcomeOf({ ...open, rrule: 'FREQ=WEEKLY' }, later)).toBe('ahead')
})

test('without a clock nothing is missed or now', () => {
  expect(outcomeOf(open, null)).toBe('ahead')
  expect(outcomeOf({ ...open, done: true }, null)).toBe('done')
})
