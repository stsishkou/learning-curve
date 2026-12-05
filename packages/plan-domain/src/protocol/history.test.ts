import { Ajv } from 'ajv'
import { expect, test } from 'vitest'

import { applyChange, type PlanChange } from '../core/changes'
import { applyEdits } from '../core/edits'
import { emptyHistory, historyEdits, historyView, recordChange, travel, type StepSource } from '../core/history'
import { fixtureBase } from '../fixtures'
import { HISTORY_MOVE_SCHEMA, HISTORY_RESULT_SCHEMA, historyMove, historyReport } from './history'

const ajv = new Ajv({ allErrors: true, strict: true })
const base = fixtureBase
const rename = (title: string): PlanChange => ({ type: 'plan.rename', title })

/** The history after the changes, the n-th made n minutes after 9:00 UTC. */
function record(changes: [PlanChange, StepSource?][]) {
  return changes.reduce((sofar, [change, source], index) => {
    const edits = historyEdits(sofar)
    const at = Date.parse('2026-12-06T09:00:00Z') + (index + 1) * 60_000
    return recordChange(sofar, applyEdits(base, edits).plan, change, applyChange(base, edits, change), source, at)
  }, emptyHistory())
}

const history = travel(record([[rename('One')], [rename('Two'), 'google'], [rename('Three'), 'assistant']]), 2)

test('the history report says where the plan stands and lists the steps oldest first, the undone one marked', () => {
  const report = historyReport(historyView(history))
  expect(report).toMatchObject({ cursor: 2, total: 3 })
  expect(report.steps.map((s) => [s.step, s.kind, s.subject, s.source, s.undone])).toEqual([
    [1, 'plan.rename', 'One', undefined, false],
    [2, 'plan.rename', 'Two', 'google', false],
    [3, 'plan.rename', 'Three', 'assistant', true],
  ])
  expect(report.steps.every((s) => s.change === undefined)).toBe(true)
  const valid = ajv.compile(HISTORY_RESULT_SCHEMA)
  expect(valid(report), JSON.stringify(valid.errors)).toBe(true)
  expect(valid(historyReport(historyView(history), { changes: true })), JSON.stringify(valid.errors)).toBe(true)
})

test('since keeps the steps made after a moment, and last the newest few', () => {
  const view = historyView(history)
  expect(historyReport(view, { since: '2026-12-06T09:01:30Z' }).steps.map((s) => s.step)).toEqual([2, 3])
  expect(historyReport(view, { last: 1 }).steps.map((s) => s.step)).toEqual([3])
  expect(historyReport(view, { changes: true }).steps[0]?.change).toEqual(rename('One'))
  expect(() => historyReport(view, { since: 'yesterday' })).toThrow('since must be an ISO date and time')
})

test('an undo answers the steps it went back over and what that did to the plan', () => {
  const before = applyEdits(base, historyEdits(history)).plan
  const back = travel(history, 0)
  const move = historyMove(before, applyEdits(base, historyEdits(back)).plan, historyView(back), 2)
  expect(move.cursor).toBe(0)
  expect(move.steps.map((s) => [s.step, s.undone])).toEqual([
    [1, true],
    [2, true],
  ])
  expect(move.effect.ok).toBe(true)
  const valid = ajv.compile(HISTORY_MOVE_SCHEMA)
  expect(valid(move), JSON.stringify(valid.errors)).toBe(true)
})
