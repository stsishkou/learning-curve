import { expect, test } from 'vitest'

import { parseLocal, type Plan } from '../core'
import { notesByKey, type SessionNote } from './note'
import { planOf, session } from './testing'
import { weekDraft } from './week-draft'

const note = (key: string, markdown: string): SessionNote => ({
  key,
  markdown,
  created: '2026-12-08T20:00:00.000Z',
  updated: '2026-12-08T20:00:00.000Z',
  revision: 1,
})

const MONDAY = parseLocal('2026-12-07T00:00')
const AFTER = parseLocal('2026-12-13T12:00')

const plan = planOf([
  session('a1', 'Tools (1/2)', '2026-12-07T18:00', { done: true }),
  session('a2', 'Tools (2/2)', '2026-12-08T18:00', { done: true }),
  session('b1', 'Agents (1/2)', '2026-12-09T18:00'),
  session('b2', 'Agents (2/2)', '2026-12-10T18:00', { skipped: true, done: true }),
  session('c1', 'Memory (1/1)', '2026-12-14T18:00'),
])
const notes = notesByKey([
  note('a1', '## Done\n- read\n\n## Key notes\n\n- A tool is a typed function\n- second line\n'),
  note('a2', '## Key notes\n1. Schemas are the contract\n'),
])

test('a week draft carries the week as facts: hours against capacity, what finished, what is open, key notes, what is next (WKR-facts)', () => {
  expect(weekDraft(plan, notes, MONDAY, AFTER)).toEqual({
    empty: false,
    quiet: false,
    done: 2,
    capacity: 12,
    reasons: { daysOff: [], lowered: null },
    finished: ['Tools'],
    open: ['Agents'],
    skipped: 1,
    keyLines: ['Schemas are the contract', 'A tool is a typed function'],
    next: ['Memory'],
  })

  const lowered: Plan = { ...plan, meta: { ...plan.meta, weekCapacity: { '2026-12-07': { hours: 5 } } } }
  expect(weekDraft(lowered, notes, MONDAY, AFTER).capacity).toBe(5)

  // Quiet mode says what was done, never against what, and names nothing open or skipped (WKR-quiet).
  const quiet: Plan = { ...plan, meta: { ...plan.meta, quiet: true } }
  expect(weekDraft(quiet, notes, MONDAY, AFTER)).toMatchObject({ capacity: null, open: [], skipped: null, done: 2 })

  const week = parseLocal('2026-11-30T00:00')
  expect(weekDraft(plan, notes, week, AFTER)).toMatchObject({ empty: true, finished: [], keyLines: [] })
})
