import { describe, expect, test } from 'vitest'

import { gainOf } from './gain'
import type { RebalanceReport } from './types'

const report = (overrides: Partial<RebalanceReport> = {}): RebalanceReport => ({
  finish: '2026-12-24',
  finishBefore: '2026-12-24',
  deadline: '2026-12-25',
  peakWeek: 12,
  peakWeekBefore: 12,
  peakDay: 2,
  overWeeks: [],
  moved: 13,
  late: 0,
  lateBefore: 0,
  unplaced: 0,
  provenBest: true,
  reasons: [],
  causes: { a: 'pace', b: 'pace' },
  ...overrides,
})

describe('gainOf', () => {
  test('sessions that would move for the same finish and no lighter week gain nothing', () => {
    expect(gainOf(report())).toEqual({ kind: 'none', days: 0, peak: 0 })
    expect(gainOf(report({ peakWeek: 13 })).kind).toBe('none')
  })

  test('a plan that already does what is asked has nothing to change', () => {
    expect(gainOf(report({ moved: 0, causes: {} })).kind).toBe('nothing')
  })

  test('a sooner or later finish, a lighter week, a session no longer late or a faulty slot left is a change', () => {
    expect(gainOf(report({ finish: '2026-12-21' }))).toEqual({ kind: 'change', days: -3, peak: 0 })
    expect(gainOf(report({ finish: '2027-02-19', late: 13 }))).toMatchObject({ kind: 'change', days: 57 })
    expect(gainOf(report({ peakWeek: 10 }))).toEqual({ kind: 'change', days: 0, peak: -2 })
    expect(gainOf(report({ lateBefore: 2 })).kind).toBe('change')
    expect(gainOf(report({ causes: { a: 'pace', b: 'outside-hours' } })).kind).toBe('change')
  })

  test('a session without room is never nothing', () => {
    expect(gainOf(report({ moved: 0, unplaced: 1 })).kind).toBe('change')
    expect(gainOf(report({ finish: null })).days).toBeNull()
  })
})
