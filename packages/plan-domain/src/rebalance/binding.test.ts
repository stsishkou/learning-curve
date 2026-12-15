import { expect, test } from 'vitest'

import { dayBindings, weekBindings } from './binding'
import type { RebalanceReason, RebalanceReport, RoomWeek } from './types'

const report = (weeks: RoomWeek[], reasons: RebalanceReason[] = []): RebalanceReport => ({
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
  reasons,
  causes: {},
  weeks,
})

test('a week whose room is used up names the budget first, then the day limit, then days off, then the hours', () => {
  const bound = weekBindings([
    report(
      [
        { week: '2026-12-07', left: 4, free: 9, used: 4 },
        { week: '2026-12-14', left: 12, free: 3, used: 3 },
        { week: '2026-12-21', left: 12, free: 2, used: 2 },
        { week: '2026-12-28', left: 12, free: 3, used: 3 },
        { week: '2027-01-04', left: 12, free: 9, used: 5 },
        { week: '2027-01-11', left: 0, free: 15, used: 0 },
      ],
      [
        { kind: 'day-limit', hours: 2, days: ['2026-12-15'] },
        { kind: 'days-off', days: ['2026-12-22', '2026-12-15'] },
      ],
    ),
  ])
  expect([...bound]).toEqual([
    ['2026-12-07', 'budget'],
    ['2026-12-14', 'day-limit'],
    ['2026-12-21', 'days-off'],
    ['2026-12-28', 'hours'],
    ['2027-01-11', 'budget'],
  ])
})

test('over several reports the later one names a week, and a report without weeks names none', () => {
  const first = report([{ week: '2026-12-07', left: 2, free: 9, used: 2 }])
  const second = report([{ week: '2026-12-07', left: 6, free: 3, used: 3 }])
  expect([...weekBindings([first, second])]).toEqual([['2026-12-07', 'hours']])
  expect([...weekBindings([{ ...first, weeks: undefined }])]).toEqual([])
})

test('a day the day limit bound, and a day off a re-balance stepped over, by day', () => {
  const bound = dayBindings([
    report(
      [],
      [
        { kind: 'day-limit', hours: 3, days: ['2026-12-08'] },
        { kind: 'days-off', days: ['2026-12-09'] },
      ],
    ),
  ])
  expect([...bound]).toEqual([
    ['2026-12-08', { kind: 'day-limit', hours: 3 }],
    ['2026-12-09', { kind: 'day-off' }],
  ])
})
