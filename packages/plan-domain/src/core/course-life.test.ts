import { describe, expect, test } from 'vitest'

import { fixtureBase } from '../fixtures'
import { courseLogbook } from '../insights'
import { previewUpdate } from '../protocol'
import { applyChange, type PlanChange } from './changes'
import { courseSessions, courseState, courseStates } from './course-life'
import { parseLocal } from './dates'
import { applyEdits, emptyEdits, type PlanEdits } from './edits'
import { queueOrder } from './queue'
import { weeklyHours } from './weekly-hours'

const NOW = Date.parse('2026-12-09T09:00:00Z')
const MINSK_NOW = parseLocal('2026-12-09T12:00')
const apply = (edits: PlanEdits, change: PlanChange) => applyChange(fixtureBase, edits, change, NOW)
const shown = (edits: PlanEdits) => applyEdits(fixtureBase, edits).plan
const stateOf = (edits: PlanEdits, id: string) => {
  const plan = shown(edits)
  const calendar = plan.calendars.find((c) => c.id === id)
  return calendar ? courseState(plan, calendar, MINSK_NOW) : null
}
const hoursOf = (edits: PlanEdits) => Object.values(weeklyHours(shown(edits))).reduce((sum, h) => sum + h, 0)

describe('a course has a life (LIFE-state, LIFE-aside, LIFE-counts, LIFE-logbook)', () => {
  test('state is read from the sessions; a set-aside course leaves the budget and the queue and comes back placed from today', () => {
    const states = courseStates(fixtureBase, MINSK_NOW)
    expect(states.map((s) => s.calendar.id)).not.toContain('personal')
    expect(states.every((s) => s.state === 'active' || s.state === 'upcoming')).toBe(true)

    const [open] = courseSessions(fixtureBase, 'certs').filter((e) => !e.done)
    if (!open) throw new Error('the fixture course has open sessions')
    const before = hoursOf(emptyEdits())

    const aside = apply(emptyEdits(), { type: 'calendar.aside', id: 'certs', aside: true })
    expect(stateOf(aside, 'certs')).toBe('aside')
    expect(courseSessions(shown(aside), 'certs').every((e) => e.done)).toBe(true)
    expect(queueOrder(shown(aside)).map((c) => c.id)).not.toContain('certs')
    expect(hoursOf(aside)).toBeLessThan(before)
    expect(() => apply(aside, { type: 'calendar.aside', id: 'certs', aside: true })).toThrow(/already/)

    const pickUp: PlanChange = { type: 'calendar.aside', id: 'certs', aside: false }
    const preview = previewUpdate(shown(aside), [pickUp], NOW, { base: fixtureBase, edits: aside })
    expect(preview.problem).toBeNull()
    expect(preview.diff.added.length).toBeGreaterThan(0)

    const back = apply(aside, pickUp)
    expect(back.aside).toBeUndefined()
    const placed = courseSessions(shown(back), 'certs').filter((e) => !e.done)
    expect(placed.length).toBeGreaterThan(0)
    expect(placed.every((e) => parseLocal(e.start) >= MINSK_NOW)).toBe(true)
    expect(queueOrder(shown(back)).map((c) => c.id)).toContain('certs')

    const all = courseSessions(fixtureBase, 'hfagents')
    const finished = apply(emptyEdits(), {
      type: 'events.done',
      uids: all.map((e) => e.uid),
      done: true,
      actual: Object.fromEntries(all.map((e) => [e.uid, 60])),
    })
    expect(stateOf(finished, 'hfagents')).toBe('done')
    expect(queueOrder(shown(finished)).map((c) => c.id)).not.toContain('hfagents')
    expect(() => apply(finished, { type: 'calendar.aside', id: 'hfagents', aside: true })).toThrow(/finished/)
    const [entry] = courseLogbook(shown(finished))
    expect(entry?.calendar).toBe('hfagents')
    expect(entry?.spent).toBe(all.length)
  })
})
