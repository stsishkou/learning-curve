import { expect, test } from 'vitest'

import { fixtureBase } from '../fixtures'
import { courseTarget } from '../insights/schedule'
import { applyChange, type PlanChange } from './changes'
import { addDays, parseLocal } from './dates'
import { deadlineEvent, examOf } from './deadlines'
import { applyEdits, emptyEdits, type PlanEdits } from './edits'
import { isRecall, recallRoom } from './exam'
import { weekBudget, weeklyHours } from './weekly-hours'

const NOW = Date.parse('2026-11-23T09:00:00Z')
const apply = (changes: PlanChange[], from: PlanEdits = emptyEdits()) =>
  changes.reduce((edits, change) => applyChange(fixtureBase, edits, change, NOW), from)
const recalls = (edits: PlanEdits) => applyEdits(fixtureBase, edits).plan.events.filter(isRecall)

test('an exam deadline places its recall sessions spaced back from the date inside each week’s capacity, moves them with the date and removes them when it stops being an exam; material aims at the margin', () => {
  const plan = applyEdits(fixtureBase, emptyEdits()).plan
  const milestone = plan.events.find((e) => e.kind === 'milestone')
  if (!milestone) throw new Error('the fixture has a deadline')
  const { calendar, uid } = milestone
  const day = milestone.start.slice(0, 10)

  const marked = apply([{ type: 'calendar.exam', id: calendar, exam: { margin: 14 } }])
  const shown = applyEdits(fixtureBase, marked).plan
  const exam = examOf(shown, calendar)
  expect(exam).toEqual({ day, margin: 14, materialBy: addDays(day, -14) })
  expect(courseTarget(shown, calendar)).toEqual({ kind: 'deadline', day: addDays(day, -14), exam: day })

  const placed = recalls(marked)
  expect(placed.length).toBeGreaterThan(1)
  for (const e of placed) {
    expect(e.kind).toBe('review')
    expect(e.calendar).toBe(calendar)
    expect(parseLocal(e.end) - parseLocal(e.start)).toBe(30 * 60_000)
    expect(e.start.slice(0, 10) >= addDays(day, -14) && e.start.slice(0, 10) < day).toBe(true)
  }
  const gaps = placed.map((e) =>
    Math.round((parseLocal(`${day}T00:00`) - parseLocal(`${e.start.slice(0, 10)}T00:00`)) / 86_400_000),
  )
  expect(gaps).toEqual(gaps.toSorted((a, b) => b - a))
  expect(gaps.every((gap) => gap <= 7)).toBe(true)
  expect(new Set(placed.map((e) => e.start.slice(0, 10))).size).toBe(placed.length)
  const before = weeklyHours(applyEdits(fixtureBase, emptyEdits()).plan)
  for (const [monday, hours] of Object.entries(weeklyHours(shown))) {
    expect(hours).toBeLessThanOrEqual(
      Math.max(weekBudget(shown, parseLocal(`${monday}T00:00`)), before[monday] ?? 0) + 1e-9,
    )
  }

  const later = addDays(day, 14)
  const moved = apply([{ type: 'event.patch', uid, patch: { start: `${later}T00:00`, end: `${later}T00:00` } }], marked)
  const again = recalls(moved)
  expect(again.length).toBeGreaterThan(0)
  expect(again.every((e) => e.start.slice(0, 10) >= addDays(later, -14) && e.start.slice(0, 10) < later)).toBe(true)
  expect(deadlineEvent(applyEdits(fixtureBase, moved).plan, calendar)?.start.slice(0, 10)).toBe(later)

  const plain = apply([{ type: 'calendar.exam', id: calendar, exam: null }], moved)
  expect(recalls(plain)).toEqual([])
  expect(plain.exams).toBeUndefined()
})

test('an exam close to today keeps only the days left, so its material is never due before today, and says how many recalls fit', () => {
  const milestone = applyEdits(fixtureBase, emptyEdits()).plan.events.find((e) => e.kind === 'milestone')
  if (!milestone) throw new Error('the fixture has a deadline')
  const { calendar } = milestone
  const day = milestone.start.slice(0, 10)
  const close = Date.parse(`${addDays(day, -5)}T09:00:00Z`)

  for (const exam of [{}, { margin: 20 }]) {
    const edits = applyChange(fixtureBase, emptyEdits(), { type: 'calendar.exam', id: calendar, exam }, close)
    const shown = examOf(applyEdits(fixtureBase, edits).plan, calendar)
    expect(shown).toEqual({ day, margin: 5, materialBy: addDays(day, -5) })
  }
  expect([recallRoom(5), recallRoom(2), recallRoom(0), recallRoom(7), recallRoom(30)]).toEqual([2, 1, 0, 3, 3])
})
