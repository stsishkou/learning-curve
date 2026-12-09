import { describe, expect, test } from 'vitest'

import { fixtureBase } from '../fixtures'
import { blockedDays } from './blocked-days'
import { applyChange, parseChange, type PlanChange } from './changes'
import { daysOffFor, type DayEntry } from './days'
import { applyEdits, emptyEdits } from './edits'
import type { Plan } from './types'

const NOW = Date.parse('2026-12-09T09:00:00Z')
const plan: Plan = { ...fixtureBase, meta: { ...fixtureBase.meta, days: [], holidays: [] } }
const pause = {
  type: 'calendar.pause',
  id: 'certs',
  pauses: [{ from: '2026-12-21', to: '2026-12-23' }],
} satisfies PlanChange

describe('a pause of one course is the course’s own', () => {
  test('calendar.pause keeps the course’s pauses, which keep its sessions off those days and no other’s', () => {
    const shown = applyEdits(plan, applyChange(plan, emptyEdits(), pause, NOW)).plan
    expect(shown.calendars.find((c) => c.id === 'certs')?.pauses).toEqual(pause.pauses)
    expect(daysOffFor(shown, 'certs')).toEqual(['2026-12-21', '2026-12-22', '2026-12-23'])
    expect(daysOffFor(shown, 'journey')).toEqual([])
    expect(blockedDays(shown, 'certs').has('2026-12-22')).toBe(true)
    expect(blockedDays(shown).has('2026-12-22')).toBe(false)
    const cleared = applyChange(plan, applyChange(plan, emptyEdits(), pause, NOW), { ...pause, pauses: [] }, NOW)
    expect(cleared.pauses).toBeUndefined()
  })

  test('a day set apart for some calendars, kept from before, reads as their pauses and leaves the days set apart', () => {
    const old: DayEntry = { id: 'old', kind: 'off', from: '2026-12-14', to: '2026-12-15', calendars: ['certs'] }
    const shown = applyEdits(plan, { ...emptyEdits(), days: { old } }).plan
    expect(shown.calendars.find((c) => c.id === 'certs')?.pauses).toEqual([{ from: '2026-12-14', to: '2026-12-15' }])
    expect(shown.meta.days?.some((entry) => entry.id === 'old')).toBe(false)
    expect(daysOffFor(shown, 'certs')).toEqual(['2026-12-14', '2026-12-15'])
  })

  test('pausing a course takes it out of the old entries, so the list it was given is the whole of its pauses', () => {
    const old: DayEntry = { id: 'old', kind: 'off', from: '2026-12-14', calendars: ['certs', 'journey'] }
    const edits = applyChange(plan, { ...emptyEdits(), days: { old } }, { ...pause, pauses: [] }, NOW)
    expect(edits.days?.old?.calendars).toEqual(['journey'])
    expect(applyEdits(plan, edits).plan.calendars.find((c) => c.id === 'certs')?.pauses).toBeUndefined()
  })

  test('day.save sets days apart for every calendar only; a pause is refused with a pointer to calendar.pause', () => {
    const save = {
      type: 'day.save',
      entry: { kind: 'off', from: '2026-12-14', calendars: ['certs'] },
    } satisfies PlanChange
    expect(() => applyChange(plan, emptyEdits(), save, NOW)).toThrow(/calendar\.pause/)
    expect(parseChange(pause)).toEqual(pause)
    expect(() => parseChange({ ...pause, pauses: [{ from: '2026-12-23', to: '2026-12-21' }] })).toThrow(/pauses/)
  })
})
