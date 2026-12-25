import { expect, test } from 'vitest'

import { fixtureBase } from '../fixtures'
import { parseUpdate } from '../protocol/update'
import { goalOf } from './brief'
import { applyChange, parseChange, splitInHalves, type PlanChange } from './changes'
import { applyEdits, emptyEdits, parseEdits, type PlanEdits } from './edits'
import { emptyHistory, historyEdits, recordChange, travel } from './history'
import type { PlanEvent } from './types'

const base = fixtureBase
const NOW = Date.parse('2026-11-23T09:00:00Z')
const apply = (changes: PlanChange[], edits: PlanEdits = emptyEdits()) =>
  changes.reduce((sofar, change) => applyChange(base, sofar, change, NOW), edits)
const eventOf = (edits: PlanEdits, uid: string): PlanEvent | undefined =>
  applyEdits(base, edits).plan.events.find((e) => e.uid === uid)

const certs = base.events.filter((e) => e.calendar === 'certs' && e.kind === 'study')
const [first, second] = certs
if (!first || !second) throw new Error('The fixture plan has fewer than two certs sessions')
const GYM = 'personal-001@learning-curve'

const draft = (...goals: [string, string][]): PlanChange => ({
  type: 'goal.draft',
  goals: goals.map(([uid, goal]) => ({ uid, goal })),
})

test('a drafted goal waits on the session and leaves its description as it is', () => {
  const edits = apply([draft([first.uid, 'доступ есть, модули сверены'])])
  const event = eventOf(edits, first.uid)
  expect(event?.goalDraft).toBe('доступ есть, модули сверены')
  expect(event?.description).toBe(first.description)
})

test('a kept draft becomes the Done line, a dropped one goes, both in one change', () => {
  const drafted = apply([draft([first.uid, 'черновик один'], [second.uid, 'черновик два'])])
  const answered = apply(
    [{ type: 'goal.decide', keep: [{ uid: first.uid, goal: 'поправленная цель' }], drop: [second.uid] }],
    drafted,
  )
  const kept = eventOf(answered, first.uid)
  expect(kept?.goalDraft).toBeUndefined()
  expect(kept && goalOf(kept)).toBe('поправленная цель')
  expect(kept?.description.split('\n').filter((l) => l.startsWith('Done:'))).toHaveLength(1)
  const dropped = eventOf(answered, second.uid)
  expect(dropped?.goalDraft).toBeUndefined()
  expect(dropped?.description).toBe(second.description)
  // Nothing of either is left in the edits once the answer is in.
  expect(answered.events[second.uid]).toBeUndefined()
})

test('an answer is refused for a session without a draft, and a draft for an event that is not a session', () => {
  expect(() => apply([{ type: 'goal.decide', keep: [], drop: [first.uid] }])).toThrow(/no drafted goal/)
  expect(() => apply([draft([GYM, 'goal'])])).toThrow(/not a session/)
  expect(() => apply([draft(['nope@learning-curve', 'goal'])])).toThrow(/Unknown event/)
})

test('a patch never writes a draft, and a goal is one line of at most 300 characters', () => {
  expect(() => parseChange({ type: 'event.patch', uid: first.uid, patch: { goalDraft: 'x' } })).toThrow(/goal.draft/)
  expect(parseChange({ type: 'goal.draft', goals: [{ uid: first.uid, goal: '  two\n lines ' }] })).toEqual(
    draft([first.uid, 'two lines']),
  )
  expect(() => parseChange({ type: 'goal.draft', goals: [{ uid: first.uid, goal: 'x'.repeat(301) }] })).toThrow()
  expect(() => parseChange({ type: 'goal.draft', goals: [] })).toThrow()
  expect(() => parseChange({ type: 'goal.decide', keep: [], drop: [] })).toThrow(/at least one/)
  expect(() => parseChange({ type: 'goal.decide', keep: [{ uid: first.uid, goal: 'a' }], drop: [first.uid] })).toThrow(
    /not both/,
  )
})

test('a split leaves the draft on the part that keeps the uid: the new parts wait for no answer', () => {
  const halves = splitInHalves(first)
  if (!halves) throw new Error('The first certs session cannot be split')
  const { changes } = parseUpdate({ changes: [draft([first.uid, 'черновик']), halves] })
  const plan = applyEdits(base, apply(changes)).plan
  expect(plan.events.find((e) => e.uid === first.uid)?.goalDraft).toBe('черновик')
  const parts = plan.events.filter((e) => e.from === first.uid)
  expect(parts).toHaveLength(halves.parts.length - 1)
  expect(parts.map((e) => e.goalDraft)).toEqual(parts.map(() => undefined))
})

test('a draft survives the edits file, on a generated session and on an added one', () => {
  const withAdded = apply([
    {
      type: 'event.add',
      event: {
        calendar: 'journey',
        title: 'Extra',
        start: '2026-12-03T20:00',
        end: '2026-12-03T21:00',
        description: '',
        availability: 'busy',
      },
    },
  ])
  const added = withAdded.added.at(-1)?.uid ?? ''
  const edits = apply([draft([first.uid, 'one'], [added, 'two'])], withAdded)
  const stored = JSON.stringify(edits)
  const again = parseEdits(JSON.parse(stored))
  expect(again).toEqual(edits)
  expect(eventOf(again, added)?.goalDraft).toBe('two')
  const answered = apply([{ type: 'goal.decide', keep: [{ uid: added, goal: 'two' }], drop: [] }], again)
  expect(eventOf(answered, added)).toMatchObject({ description: 'Done: two' })
  expect(eventOf(answered, added)?.goalDraft).toBeUndefined()
})

test('undo takes an answer back to the drafts it answered', () => {
  const steps: PlanChange[] = [
    draft([first.uid, 'черновик']),
    { type: 'goal.decide', keep: [{ uid: first.uid, goal: 'черновик' }], drop: [] },
  ]
  let history = emptyHistory()
  let edits = emptyEdits()
  for (const change of steps) {
    const before = applyEdits(base, edits).plan
    edits = applyChange(base, edits, change, NOW)
    history = recordChange(history, before, change, edits, undefined, NOW)
  }
  const back = historyEdits(travel(history, history.cursor - 1))
  expect(eventOf(back, first.uid)?.goalDraft).toBe('черновик')
  expect(eventOf(back, first.uid)?.description).toBe(first.description)
})
