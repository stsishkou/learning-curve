import { diffPlans, type Plan, type PlanEvent } from '@lc/plan-domain'
import { fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import type { RebalanceReport } from '@lc/plan-domain/rebalance'
import { expect, test } from 'vitest'

import type { ChangePrice } from './price'
import { changeGroups, changeStart, weekRows } from './rows'

const base = itemAt(fixturePlan.events.filter((e) => e.kind === 'study'))
const session = (uid: string, start: string): PlanEvent => ({
  ...base,
  uid,
  title: uid,
  start,
  end: `${start.slice(0, 11)}${String(Number(start.slice(11, 13)) + 1).padStart(2, '0')}:00`,
})
const planOf = (events: PlanEvent[]): Plan => ({
  ...fixturePlan,
  meta: { ...fixturePlan.meta, weeklyBudgetHours: 12, holidays: [] },
  events,
})

const before = planOf([
  session('a', '2026-12-07T11:00'),
  session('b', '2026-12-08T11:00'),
  session('c', '2026-12-09T11:00'),
  session('gone', '2026-12-10T11:00'),
])
const after = planOf([
  session('a', '2026-12-07T11:00'),
  session('b', '2026-12-28T11:00'),
  session('c', '2026-12-08T12:00'),
  session('new', '2026-12-29T11:00'),
])
const diff = diffPlans(before, after)

test('every event of a change is a row, grouped by the week of its new slot, a removed one by its old', () => {
  const groups = changeGroups(diff)
  expect(groups.map((g) => [g.week, g.rows.map((r) => `${r.kind} ${r.uid}`)])).toEqual([
    ['2026-12-07', ['moved c', 'removed gone']],
    ['2026-12-28', ['moved b', 'added new']],
  ])
})

const report = (weeks: NonNullable<RebalanceReport['weeks']>): RebalanceReport => ({
  finish: null,
  finishBefore: null,
  deadline: null,
  peakWeek: 0,
  peakWeekBefore: 0,
  peakDay: 0,
  overWeeks: [],
  moved: 0,
  late: 0,
  lateBefore: 0,
  unplaced: 0,
  provenBest: true,
  reasons: [],
  causes: {},
  weeks,
})

test('the weeks of a change, with the full week between them the change skipped, their room and what binds them', () => {
  const price: ChangePrice = {
    courses: [],
    reasons: [],
    causes: {},
    reports: [
      report([
        { week: '2026-12-07', left: 12, free: 3, used: 2 },
        { week: '2026-12-14', left: 0, free: 15, used: 0 },
        { week: '2026-12-21', left: 0, free: 15, used: 0 },
        { week: '2026-12-28', left: 12, free: 15, used: 2 },
      ]),
    ],
  }
  const rows = weekRows(before, after, diff, price)
  expect(rows.map((w) => [w.week, w.out, w.in, w.within, w.before, w.after, w.room, w.binding, w.skipped])).toEqual([
    ['2026-12-07', 2, 0, 1, 4, 2, 1, null, false],
    ['2026-12-14', 0, 0, 0, 0, 0, 0, 'budget', true],
    ['2026-12-21', 0, 0, 0, 0, 0, 0, 'budget', true],
    ['2026-12-28', 0, 2, 0, 0, 2, 10, null, false],
  ])
})

test('without a price the room is the budget left, and nothing names a binding', () => {
  const rows = weekRows(before, after, diff, null)
  expect(rows.map((w) => [w.week, w.room, w.binding])).toEqual([
    ['2026-12-07', 10, null],
    ['2026-12-28', 10, null],
  ])
})

test('a change starts where its first session leaves, before any lands: a push opens on the week it leaves', () => {
  const pushed = planOf([session('a', '2026-12-14T11:00'), session('b', '2026-12-16T11:00')])
  const later = planOf([session('a', '2026-12-21T11:00'), session('b', '2026-12-22T11:00')])
  expect(changeStart(changeGroups(diffPlans(pushed, later)))).toBe('2026-12-14T11:00')
  expect(changeStart(changeGroups(diffPlans(later, pushed)))).toBe('2026-12-14T11:00')
  expect(changeStart([])).toBeNull()
})
