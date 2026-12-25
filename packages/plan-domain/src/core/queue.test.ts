import { describe, expect, test } from 'vitest'

import { fixtureBase } from '../fixtures'
import { applyChange, parseChange, type PlanChange } from './changes'
import { applyEdits, emptyEdits, parseEdits, type PlanEdits } from './edits'
import { emptyHistory, historyEdits, recordChange, travel } from './history'
import { queueOrder } from './queue'

const base = fixtureBase
const NOW = Date.parse('2026-11-23T09:00:00Z')
const apply = (changes: PlanChange[], edits: PlanEdits = emptyEdits()) =>
  changes.reduce((sofar, change) => applyChange(base, sofar, change, NOW), edits)
const queueOf = (edits: PlanEdits) => queueOrder(applyEdits(base, edits).plan).map((c) => c.id)
const listOf = (edits: PlanEdits) => applyEdits(base, edits).plan.calendars.map((c) => c.id)
const courses = base.calendars.map((c) => c.id).filter((id) => id !== 'personal')

describe('the queue order', () => {
  test('a plan that never set one has the Calendars order, without «Личное» (SC-queue-default)', () => {
    expect(queueOf(emptyEdits())).toEqual(courses)
  })

  test('queue.order puts the courses named first, the others after them in their queue order (SC-queue-change)', () => {
    const once = apply([{ type: 'queue.order', ids: ['pypy', 'hfllm'] }])
    expect(queueOf(once)).toEqual(['pypy', 'hfllm', ...courses.filter((id) => id !== 'pypy' && id !== 'hfllm')])
    const twice = apply([{ type: 'queue.order', ids: ['certs'] }], once)
    expect(queueOf(twice)).toEqual([
      'certs',
      'pypy',
      'hfllm',
      ...courses.filter((id) => !['certs', 'pypy', 'hfllm'].includes(id)),
    ])
  })

  test('queue.order refuses a calendar not in the plan, «Личное», and a course named twice (SC-queue-change)', () => {
    expect(() => apply([{ type: 'queue.order', ids: ['certs', 'nope'] }])).toThrow(/nope/)
    expect(() => apply([{ type: 'queue.order', ids: ['personal'] }])).toThrow(/Личное|personal/)
    expect(() => parseChange({ type: 'queue.order', ids: ['certs', 'certs'] })).toThrow(/each once/)
  })

  test('moving the Calendars list never reorders the queue: the first move keeps it as it was (SC-queue-order)', () => {
    const moved = apply([{ type: 'calendars.order', ids: ['pypy', 'hfagents'] }])
    expect(listOf(moved).slice(0, 2)).toEqual(['pypy', 'hfagents'])
    expect(queueOf(moved)).toEqual(courses)
    const queued = apply([
      { type: 'queue.order', ids: ['hfllm'] },
      { type: 'calendars.order', ids: ['journey'] },
    ])
    expect(queueOf(queued)).toEqual(['hfllm', ...courses.filter((id) => id !== 'hfllm')])
  })

  test('a course added later joins the end of the queue, and a removed one leaves it', () => {
    const queued = apply([
      { type: 'queue.order', ids: ['hfllm'] },
      { type: 'calendar.save', name: 'Rust', color: '#123456' },
      { type: 'calendar.remove', id: 'journey' },
    ])
    const rust = applyEdits(base, queued).plan.calendars.find((c) => c.name === 'Rust')?.id
    expect(queueOf(queued)).toEqual(['hfllm', ...courses.filter((id) => id !== 'hfllm' && id !== 'journey'), rust])
  })

  test('a move of the queue is one step of the history, and the queue survives the edits file (SC-queue-order)', () => {
    const change: PlanChange = { type: 'queue.order', ids: ['pypy'] }
    const edits = apply([change])
    const history = recordChange(emptyHistory(), base, change, edits, undefined, NOW)
    expect(history.steps).toHaveLength(1)
    expect(queueOf(historyEdits(travel(history, 0)))).toEqual(courses)
    const stored = JSON.stringify(edits)
    expect(parseEdits(JSON.parse(stored))).toEqual(edits)
  })
})
