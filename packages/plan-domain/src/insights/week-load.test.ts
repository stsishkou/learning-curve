import { expect, test } from 'vitest'

import { DAY, parseLocal, toLocalString } from '../core/dates'
import type { Plan } from '../core/types'
import { weeklyHours } from '../core/weekly-hours'
import { fixturePlan as plan } from '../fixtures'
import { weekLoads } from './week-load'

const at = (time: string, days: number) => toLocalString(parseLocal(time) + days * DAY)
const later = (days: number): Plan => ({
  ...plan,
  events: plan.events.map((e) =>
    e.calendar === 'certs' && !e.done ? { ...e, start: at(e.start, days), end: at(e.end, days) } : e,
  ),
})

test('without a draft: the hours of every week that has any, oldest first, nothing changed', () => {
  const weeks = weekLoads(plan)
  expect(Object.fromEntries(weeks.map((w) => [w.week, w.hours]))).toEqual(weeklyHours(plan))
  expect(weeks.map((w) => w.week)).toEqual(weeks.map((w) => w.week).toSorted())
  expect(weeks.every((w) => w.was === null)).toBe(true)
})

test('a draft: its hours, and what a week had where they differ', () => {
  const drafted = later(7)
  const before = weeklyHours(plan)
  const after = weeklyHours(drafted)
  const weeks = weekLoads(plan, drafted)
  const changed = weeks.filter((w) => w.was !== null)
  expect(changed.length).toBeGreaterThan(0)
  for (const w of weeks) {
    expect(w.hours).toBe(after[w.week] ?? 0)
    expect(w.was).toBe((before[w.week] ?? 0) === (after[w.week] ?? 0) ? null : (before[w.week] ?? 0))
  }
})

test('a week the draft empties stays, with no hours', () => {
  const far = later(364)
  const emptied = weekLoads(plan, far).filter((w) => w.hours === 0)
  expect(emptied.length).toBeGreaterThan(0)
  expect(emptied.every((w) => w.was !== null && w.was > 0)).toBe(true)
})

test('the same plan as the draft changes nothing', () => {
  expect(weekLoads(plan, later(0)).every((w) => w.was === null)).toBe(true)
})

test('the same sessions summed in another order are not a change', () => {
  const lengths = [20, 50, 10, 35]
  const odd: Plan = {
    ...plan,
    events: plan.events.map((e, i) =>
      e.allDay ? e : { ...e, end: toLocalString(parseLocal(e.start) + (lengths[i % lengths.length] ?? 20) * 60_000) },
    ),
  }
  const reordered: Plan = { ...odd, events: odd.events.toReversed() }
  expect(weeklyHours(reordered)).not.toEqual(weeklyHours(odd))
  expect(weekLoads(odd, reordered).every((w) => w.was === null)).toBe(true)
})
