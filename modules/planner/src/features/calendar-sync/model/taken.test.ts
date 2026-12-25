import type { HistoryStep, PlanChange, StepSource } from '@lc/plan-domain'
import { expect, test } from 'vitest'

import { takenFromApps } from './taken'

const change: PlanChange = { type: 'plan.rename', title: 'X' }
const view = { detours: [], fidgets: [], roads: [], cleared: null }
const step = (subject: string, source?: StepSource): HistoryStep => ({
  at: '2026-12-06T09:00:00Z',
  change,
  subject,
  ...(source ? { source } : {}),
})

test('the edits taken from calendar apps are the run of them at the end; a change by the person ends it', () => {
  const steps = [step('mine'), step('a', 'google'), step('b', 'outlook')]
  expect(takenFromApps({ ...view, steps, cursor: 3 }).map((s) => s.subject)).toEqual(['a', 'b'])
})

test('a change an assistant stored ends the run as well: it was not taken from an app', () => {
  const steps = [step('a', 'google'), step('by an assistant', 'assistant'), step('b', 'google')]
  expect(takenFromApps({ ...view, steps, cursor: 3 }).map((s) => s.subject)).toEqual(['b'])
  expect(takenFromApps({ ...view, steps, cursor: 2 })).toEqual([])
})
