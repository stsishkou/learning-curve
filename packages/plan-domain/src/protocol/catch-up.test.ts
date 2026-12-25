import { Ajv } from 'ajv'
import { expect, test } from 'vitest'

import { nextDeadline } from '../core/deadlines'
import { fixtureBase, fixtureNow, fixturePlan } from '../fixtures'
import { CATCH_UP_RESULT_SCHEMA, catchUpReport } from './catch-up'
import { previewUpdate } from './update'

const valid = new Ajv({ allErrors: true, strict: true }).compile(CATCH_UP_RESULT_SCHEMA)

test('behind, the report says so first, then gives each way back with its update and what it buys', () => {
  const report = catchUpReport(fixtureBase, fixtureNow)
  expect(valid(report), JSON.stringify(valid.errors)).toBe(true)
  const next = nextDeadline(fixtureBase, fixtureNow)
  expect(report.asIs).toMatchObject({ onTrack: false, deadline: { calendar: next?.calendar, day: next?.day } })
  expect(report.asIs.missed).toBeGreaterThan(0)
  expect(report.options.map((o) => o.id)).toEqual(['push', 'squeeze'])
  const [push, squeeze] = report.options
  expect(squeeze?.buys).toMatchObject({ missed: -report.asIs.missed, finishDays: 0 })
  expect(push?.buys.finishDays).toBeGreaterThan(0)
  for (const option of report.options) {
    expect(option.what.length).toBeGreaterThan(20)
    expect(option.moved).toBeGreaterThan(0)
    // The update is the one Catch-up stores, and it fits the plan as it stands.
    expect(previewUpdate(fixtureBase, option.update.changes, fixtureNow).problem).toBeNull()
  }
})

test('on track, the report says so and offers nothing', () => {
  const roomy = { ...fixturePlan, meta: { ...fixturePlan.meta, weeklyBudgetHours: 40 } }
  const report = catchUpReport(roomy, fixtureNow)
  expect(valid(report), JSON.stringify(valid.errors)).toBe(true)
  expect(report.asIs).toMatchObject({ onTrack: true, missed: 0 })
  expect(report.options).toEqual([])
})
