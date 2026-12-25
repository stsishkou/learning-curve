import { describe, expect, test } from 'vitest'

import { fixtureBase } from '../fixtures'
import { applyChange, type PlanChange } from './changes'
import { applyEdits, emptyEdits, shownPlan, type PlanEdits } from './edits'
import { PERSONAL_CALENDAR } from './kinds'
import type { Plan } from './types'

const base = fixtureBase
const NOW = Date.parse('2026-12-09T09:00:00Z')
const apply = (changes: PlanChange[], edits: PlanEdits = emptyEdits()) =>
  changes.reduce((sofar, change) => applyChange(base, sofar, change, NOW), edits)
const planOf = (edits: PlanEdits, from: Plan = base): Plan => applyEdits(from, edits).plan
const personalOf = (plan: Plan) => plan.calendars.find((c) => c.id === PERSONAL_CALENDAR)

describe('«Личное», the system calendar', () => {
  test('every plan has it, marked as the system calendar', () => {
    expect(personalOf(planOf(emptyEdits()))).toMatchObject({ system: true })
    const without: Plan = {
      ...base,
      calendars: base.calendars.filter((c) => c.id !== PERSONAL_CALENDAR),
      events: base.events.filter((e) => e.calendar !== PERSONAL_CALENDAR),
    }
    expect(personalOf(planOf(emptyEdits(), without))).toMatchObject({ id: PERSONAL_CALENDAR, name: 'Личное' })
  })

  test('«Личное» cannot be removed', () => {
    expect(() => apply([{ type: 'calendar.remove', id: PERSONAL_CALENDAR }])).toThrow(/time away/)
  })

  test('«Личное» cannot be hidden, and every course calendar can', () => {
    expect(() => apply([{ type: 'calendar.hide', id: PERSONAL_CALENDAR, hidden: true }])).toThrow(/time away/)
    const courses = base.calendars.filter((c) => c.id !== PERSONAL_CALENDAR)
    const all = apply(courses.map((c): PlanChange => ({ type: 'calendar.hide', id: c.id, hidden: true })))
    expect(shownPlan(planOf(all)).calendars.map((c) => c.id)).toEqual([PERSONAL_CALENDAR])
  })

  test('hiding a label leaves «Личное» shown', () => {
    const tagged = apply([
      { type: 'calendar.labels', id: PERSONAL_CALENDAR, labels: ['Home'] },
      { type: 'calendar.labels', id: 'journey', labels: ['Home'] },
      { type: 'label.hide', label: 'Home', hidden: true },
    ])
    const plan = planOf(tagged)
    expect(personalOf(plan)?.hidden).toBeUndefined()
    expect(plan.calendars.find((c) => c.id === 'journey')?.hidden).toBe(true)
  })

  test('an old edit that hid or removed «Личное» is ignored, so its events come back', () => {
    const old: PlanEdits = {
      ...emptyEdits(),
      hidden: [PERSONAL_CALENDAR],
      removed: { events: {}, calendars: { [PERSONAL_CALENDAR]: '2026-12-01T10:00:00.000Z' } },
    }
    const plan = planOf(old)
    expect(personalOf(plan)?.hidden).toBeUndefined()
    expect(plan.events.some((e) => e.calendar === PERSONAL_CALENDAR)).toBe(true)
    expect(shownPlan(plan).calendars.some((c) => c.id === PERSONAL_CALENDAR)).toBe(true)
  })

  test('«Личное» may be renamed and recoloured, and keeps its id', () => {
    const saved = apply([{ type: 'calendar.save', id: PERSONAL_CALENDAR, name: 'Моё время', color: '#336699' }])
    expect(personalOf(planOf(saved))).toMatchObject({ name: 'Моё время', color: '#336699', system: true })
  })
})
