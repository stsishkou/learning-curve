import { expect, test } from 'vitest'

import { parseLocal, ymd } from '../core/dates'
import type { Plan, PlanEvent } from '../core/types'
import { fixturePlan } from '../fixtures'
import { spentReport, type SpentPeriod } from './spent'

/** An hour planned at noon of `day`, done, with the minutes logged */
const session = (calendar: string, day: string, actual?: number, extra: Partial<PlanEvent> = {}): PlanEvent => ({
  uid: `${calendar}-${day}`,
  calendar,
  title: day,
  start: `${day}T12:00`,
  end: `${day}T13:00`,
  description: '',
  kind: 'study',
  availability: 'busy',
  done: true,
  ...(actual !== undefined && { actual }),
  ...extra,
})

const plan: Plan = {
  ...fixturePlan,
  calendars: ['a', 'b'].map((id) => ({ id, name: id, color: '#2F5BEA', isNew: false })),
  events: [
    session('a', '2026-10-01', 60),
    session('a', '2026-11-02', 120),
    session('a', '2026-11-03', 60),
    session('b', '2026-11-20', 180),
    session('b', '2026-12-01', 90),
    session('b', '2026-12-02'),
    session('a', '2026-12-02', 30),
    session('a', '2026-12-01', undefined, { uid: 'skipped', skipped: true }),
    session('a', '2026-12-03', undefined, { uid: 'open', done: false }),
  ],
}
// A Wednesday
const now = parseLocal('2026-12-02T18:00')
const report = (period: SpentPeriod, back = 0) => spentReport(plan, now, period, back)

test('the hours spent are the time logged, in all and by course, and a session without a time stands at its planned length and is counted (PRG-spent)', () => {
  const month = report('month')
  expect([month.spent, month.planned, month.sessions]).toEqual([3, 3, 3])
  expect([month.unlogged, month.unloggedHours]).toEqual([1, 1])
  expect(month.courses.map((c) => [c.calendar.id, c.spent, c.unlogged])).toEqual([
    ['b', 2.5, 1],
    ['a', 0.5, 0],
  ])
  expect(report('all').spent).toBe(10)
})

const days = (period: SpentPeriod, back = 0) => {
  const { from, to, spent, before, earlier } = report(period, back)
  return [ymd(from), ymd(to), spent, before && [ymd(before.from), ymd(before.to), before.spent], earlier]
}

test('a running period stands against as many days of the one before, an ended one against the whole of it (PRG-spent-before)', () => {
  // Two days of December against two of November, not against the month.
  expect(days('month')).toEqual(['2026-12-01', '2027-01-01', 3, ['2026-11-01', '2026-11-03', 2], true])
  expect(days('month', 1)).toEqual(['2026-11-01', '2026-12-01', 6, ['2026-10-01', '2026-11-01', 1], true])
  expect(days('week')).toEqual(['2026-11-30', '2026-12-07', 3, ['2026-11-23', '2026-11-26', 0], true])
  // The plan began on 1 October, inside the weeks before.
  expect(days('weeks4', 1)).toEqual(['2026-10-12', '2026-11-09', 3, null, true])
  expect(days('year')).toEqual(['2026-01-01', '2027-01-01', 10, null, false])
  expect(days('all').slice(3)).toEqual([null, false])
})
