import { expect, test } from 'vitest'

import { fixtureBase } from '../fixtures'
import { applyChange, type NewEvent } from './changes'
import { DAY, parseLocal } from './dates'
import { applyEdits, emptyEdits, type PlanEdits } from './edits'
import { countsToBudget, occurrences, overlapping } from './occurrences'
import { isMissed } from './outcome'
import { queueOrder } from './queue'
import { markRoutine, routineOccurrences, routinesWeek } from './routines'
import { weeklyHours } from './weekly-hours'

const NOW = Date.parse('2026-12-09T09:00:00Z')
const MONDAY = parseLocal('2026-12-14T00:00')
const WEEK = '2026-12-14'

const routine = (title: string, days: string, counts: boolean): NewEvent => ({
  calendar: 'personal',
  title,
  start: '2026-12-14T07:00',
  end: '2026-12-14T08:00',
  description: '',
  availability: 'busy',
  kind: 'routine',
  counts,
  rrule: `FREQ=WEEKLY;BYDAY=${days}`,
})
const shown = (edits: PlanEdits) => applyEdits(fixtureBase, edits).plan
const add = (edits: PlanEdits, ...events: NewEvent[]) =>
  applyChange(fixtureBase, edits, { type: 'events.add', events }, NOW)

// RTN-counts, RTN-not-a-course, RTN-done-quiet, RTN-time-away, RTN-placers (docs/specs/routines.md)
test('a counting routine takes room in the week and a non-counting one does not; neither is ever late, carried or in the queue', () => {
  const before = weeklyHours(fixtureBase)[WEEK] ?? 0
  const queue = queueOrder(fixtureBase).map((c) => c.id)

  const counting = add(emptyEdits(), routine('Чтение', 'MO,WE,FR', true))
  const both = add(counting, routine('Бассейн', 'TU,TH', false))
  expect(weeklyHours(shown(counting))[WEEK]).toBe(before + 3)
  expect(weeklyHours(shown(both))[WEEK]).toBe(before + 3)
  expect(() => add(emptyEdits(), { ...routine('Чтение', 'MO', true), calendar: 'hfllm' })).toThrow(/«Личное»/)

  const plan = shown(both)
  expect(queueOrder(plan).map((c) => c.id)).toEqual(queue)
  const week = routineOccurrences(plan, MONDAY, MONDAY + 7 * DAY)
  expect(week).toHaveLength(5)
  expect(week.filter(countsToBudget)).toHaveLength(3)
  const later = parseLocal('2027-03-01T12:00')
  expect(week.some((o) => isMissed(o, later))).toBe(false)

  const wednesday = week.find((o) => o.title === 'Чтение' && o.s === parseLocal('2026-12-16T07:00'))
  if (!wednesday) throw new Error('the routine repeats on Wednesday')
  expect(overlapping(plan, { s: wednesday.s + 1800_000, e: wednesday.e + 1800_000 }).map((o) => o.title)).toContain(
    'Чтение',
  )

  const marked = applyChange(fixtureBase, both, markRoutine(wednesday, true), NOW)
  const after = shown(marked)
  expect(weeklyHours(after)[WEEK]).toBe(before + 3)
  expect(routinesWeek(after, MONDAY).map(({ title, planned, done }) => ({ title, planned, done }))).toEqual([
    { title: 'Бассейн', planned: 2, done: 0 },
    { title: 'Чтение', planned: 3, done: 1 },
  ])
  const [reading] = routinesWeek(after, MONDAY).filter((r) => r.title === 'Чтение')
  expect(reading?.next?.s).toBe(parseLocal('2026-12-14T07:00'))
  const done = after.events.find((e) => e.series && e.done)
  if (!done) throw new Error('the marked occurrence is an event of its own')
  expect(() =>
    applyChange(fixtureBase, marked, { type: 'event.patch', uid: done.uid, patch: { done: false } }, NOW),
  ).not.toThrow()
  const gym = occurrences(fixtureBase, MONDAY, MONDAY + 7 * DAY, new Set()).find((o) => o.rrule)
  if (!gym) throw new Error('the fixture has a repeat')
  expect(() => applyChange(fixtureBase, emptyEdits(), markRoutine(gym, true), NOW)).toThrow(/not a routine/)

  const away = applyChange(
    fixtureBase,
    marked,
    { type: 'day.save', entry: { kind: 'holiday', from: '2026-12-18' } },
    NOW,
  )
  expect(routinesWeek(shown(away), MONDAY).find((r) => r.title === 'Чтение')?.planned).toBe(2)
  expect(weeklyHours(shown(away))[WEEK]).toBe(before + 2)
})
