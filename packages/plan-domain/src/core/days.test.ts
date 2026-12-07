import { expect, test } from 'vitest'

import { fixturePlan } from '../fixtures'
import { addDays } from './dates'
import {
  coversDay,
  endedSickLeave,
  entryDays,
  extendedThrough,
  lastDayOf,
  parseDayDraft,
  sessionsUnder,
  type DayEntry,
} from './days'
import type { Plan } from './types'

const withDays = (...days: DayEntry[]): Plan => ({ ...fixturePlan, meta: { ...fixturePlan.meta, days } })
const sick: DayEntry = { id: 'day-flu', kind: 'sick', from: '2026-12-07', to: '2026-12-08' }

test('the day after a sick leave ends is the day to ask whether it goes on', () => {
  const plan = withDays(sick)
  expect(endedSickLeave(plan, '2026-12-08')).toBeNull()
  expect(endedSickLeave(plan, '2026-12-09')).toEqual(sick)
  expect(endedSickLeave(plan, '2026-12-10')).toBeNull()
})

test('a day off or a vacation that ended is not asked about, and neither is a sick leave followed by time off', () => {
  expect(endedSickLeave(withDays({ ...sick, kind: 'vacation' }), '2026-12-09')).toBeNull()
  const then: DayEntry = { id: 'day-rest', kind: 'off', from: '2026-12-09' }
  expect(endedSickLeave(withDays(sick, then), '2026-12-09')).toBeNull()
  const label: DayEntry = { id: 'day-note', kind: 'note', from: '2026-12-09' }
  expect(endedSickLeave(withDays(sick, label), '2026-12-09')).toEqual(sick)
})

test('one more day keeps the entry and its id, and slides what the new day covers', () => {
  expect(extendedThrough(sick, '2026-12-09')).toEqual({ entry: { ...sick, to: '2026-12-09' }, slide: true })
})

const fridays: DayEntry = { id: 'day-fri', kind: 'off', from: '2026-12-04', repeat: { weeks: 2, until: '2027-01-10' } }

test('an entry that repeats covers its days again every few weeks, through the last start on or before its end', () => {
  expect(entryDays(fridays)).toEqual(['2026-12-04', '2026-12-18', '2027-01-01'])
  expect(lastDayOf(fridays)).toBe('2027-01-01')
  expect(coversDay(fridays, '2026-12-18')).toBe(true)
  expect(coversDay(fridays, '2026-12-11')).toBe(false)
  const long: DayEntry = { ...fridays, to: '2026-12-06', repeat: { weeks: 1, until: '2026-12-12' } }
  expect(entryDays(long)).toEqual(['2026-12-04', '2026-12-05', '2026-12-06', '2026-12-11', '2026-12-12', '2026-12-13'])
})

test('a session on a later repeat of the entry is under it, and one between two repeats is not', () => {
  const [first] = fixturePlan.events.filter((e) => e.kind === 'study' && !e.done && !e.rrule)
  if (!first) throw new Error('the fixture has no open session')
  const day = first.start.slice(0, 10)
  const weekly: DayEntry = { id: 'day-r', kind: 'off', from: addDays(day, -7), repeat: { weeks: 1, until: day } }
  expect(sessionsUnder(fixturePlan, weekly).map((e) => e.uid)).toContain(first.uid)
  const fortnightly: DayEntry = { ...weekly, repeat: { weeks: 2, until: addDays(day, 7) } }
  expect(sessionsUnder(fixturePlan, fortnightly).map((e) => e.uid)).not.toContain(first.uid)
})

const draft = (repeat: unknown, to?: string) => parseDayDraft({ kind: 'off', from: '2026-12-04', to, repeat })

test('a repeat is refused without an end after the first day, past a year, or with days longer than its gap', () => {
  expect(draft({ weeks: 2, until: '2027-01-10' })?.repeat).toEqual({ weeks: 2, until: '2027-01-10' })
  expect(draft({ weeks: 2, until: '2026-12-04' })).toBeNull()
  expect(draft({ weeks: 2, until: '2028-01-10' })).toBeNull()
  expect(draft({ weeks: 9, until: '2027-01-10' })).toBeNull()
  expect(draft({ weeks: 0.5, until: '2027-01-10' })).toBeNull()
  expect(draft({ weeks: 1, until: '2027-01-10' }, '2026-12-10')).not.toBeNull()
  expect(draft({ weeks: 1, until: '2027-01-10' }, '2026-12-11')).toBeNull()
})
