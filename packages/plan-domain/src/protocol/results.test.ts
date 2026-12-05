// A client checks a tool's answer against its declared schema and rejects one that does not fit, so each schema is
// held here to the code that builds the answer. Draft-07, as MCP clients validate.
import { Ajv } from 'ajv'
import { expect, test } from 'vitest'

import { fixtureNow, fixturePlan, itemAt } from '../fixtures'
import { accuracyReport } from '../insights'
import { ACCURACY_RESULT_SCHEMA, PREVIEW_RESULT_SCHEMA } from './results'
import { previewUpdate, reportPreview } from './update'

const ajv = new Ajv({ allErrors: true, strict: true })

function fits(schema: Record<string, unknown>, value: unknown) {
  const valid = ajv.compile(schema)
  expect(valid(value), JSON.stringify(valid.errors, null, 2)).toBe(true)
}

const session = itemAt(fixturePlan.events.filter((e) => e.kind === 'study' && !e.done))

test('a preview fits its schema: events changed, with the rules they break', () => {
  const report = reportPreview(
    previewUpdate(
      fixturePlan,
      [{ type: 'event.patch', uid: session.uid, patch: { start: '2026-12-25T10:00', end: '2026-12-25T11:00' } }],
      fixtureNow,
    ),
  )
  expect(report.changed).toHaveLength(1)
  expect(report.warnings.length).toBeGreaterThan(0)
  fits(PREVIEW_RESULT_SCHEMA, report)
  fits(PREVIEW_RESULT_SCHEMA, { ...report, applied: 1 })
})

test('a preview that does not fit names the change at fault, and fits the schema too', () => {
  const report = reportPreview(previewUpdate(fixturePlan, [{ type: 'event.remove', uid: 'no-such-event' }], fixtureNow))
  expect(report.problem?.change).toBe(1)
  fits(PREVIEW_RESULT_SCHEMA, report)
})

test('the accuracy report fits its schema', () => {
  const report = accuracyReport(fixturePlan, fixtureNow)
  expect(report.courses.length).toBeGreaterThan(0)
  fits(ACCURACY_RESULT_SCHEMA, report)
})

test('a field the code adds and the schema does not name fails, so the two cannot drift apart', () => {
  const valid = ajv.compile(ACCURACY_RESULT_SCHEMA)
  expect(valid({ ...accuracyReport(fixturePlan, fixtureNow), extra: 1 })).toBe(false)
})
