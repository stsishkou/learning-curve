import { m } from '@lc/i18n/messages'
import type { Plan } from '@lc/plan-domain'
import { fixturePlan } from '@lc/plan-domain/fixtures'
import type { RebalanceReport } from '@lc/plan-domain/rebalance'
import { expect, test } from 'vitest'

import type { ChangePrice } from '../../../shared/ui'
import { marksOf } from './day-marks'

const report = (days: string[]): RebalanceReport => ({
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
  reasons: [{ kind: 'days-off', days }],
  causes: {},
})
const priceOf = (days: string[]): ChangePrice => ({ courses: [], reasons: [], causes: {}, reports: [report(days)] })

test('a day off the header already names is not marked again; one it does not name is', () => {
  const plan: Plan = {
    ...fixturePlan,
    meta: { ...fixturePlan.meta, days: [{ id: 'd1', kind: 'holiday', from: '2026-12-25', name: 'Рождество' }] },
  }
  const marks = marksOf(plan, priceOf(['2026-12-25', '2026-12-26']))
  expect(marks?.get('2026-12-25')).toBeUndefined()
  expect(marks?.get('2026-12-26')).toEqual([m.preview_mark_off()])
})
