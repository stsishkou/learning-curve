import { expect, test } from 'vitest'

import { applyChange } from '../core/changes'
import { HOUR, parseLocal } from '../core/dates'
import { applyEdits, emptyEdits } from '../core/edits'
import type { Plan, PlanEvent } from '../core/types'
import { fixturePlan } from '../fixtures'
import { conflictMove, conflictOffers, conflictSlots, detectConflicts, MIN_OVERLAP } from './conflicts'

const session = (n: number, day: string, hour: number): PlanEvent => ({
  uid: `adk-${n}`,
  calendar: 'course',
  title: `ADK: tools (${n}/3)`,
  start: `${day}T${hour}:00`,
  end: `${day}T${hour + 1}:00`,
  description: '',
  kind: 'study',
  availability: 'busy',
})

/** Three sessions of one course on Tuesday to Thursday at 14:00, in a week with room to spare; now is its Monday. */
const week: Plan = {
  ...fixturePlan,
  meta: { ...fixturePlan.meta, weeklyBudgetHours: 12, holidays: [] },
  calendars: [...fixturePlan.calendars, { id: 'course', name: 'Course', color: '#0a7d4f', isNew: false }],
  events: [session(1, '2026-12-08', 14), session(2, '2026-12-09', 14), session(3, '2026-12-10', 14)],
}
const now = parseLocal('2026-12-07T08:00')
const at = (wall: string) => parseLocal(wall)
const meeting = (from: string, to: string, more = {}) => ({ title: 'Sync', s: at(from), e: at(to), ...more })

test('a meeting on an open session is offered the nearest slot of the week, in order, and moving takes it there', () => {
  const sync = meeting('2026-12-09T14:30', '2026-12-09T15:30')
  const [offer] = conflictOffers(week, [sync], now)

  expect(offer).toMatchObject({ session: { uid: 'adk-2' }, outside: { title: 'Sync' } })
  expect(offer?.overlap).toBe(HOUR / 2)
  // Past the meeting that day, then the day after, still before the course's next session: never after (3/3).
  expect(offer?.slots.map((slot) => [slot.s, slot.e])).toEqual([
    [at('2026-12-09T15:30'), at('2026-12-09T16:30')],
    [at('2026-12-10T13:00'), at('2026-12-10T14:00')],
  ])
  const [slot] = offer?.slots ?? []
  if (!offer || !slot) throw new Error('no offer')
  const [change] = conflictMove(offer, slot)
  if (change?.type !== 'event.patch') throw new Error('not a patch')
  const moved = applyEdits(week, applyChange(week, emptyEdits(), change)).plan
  expect(moved.events.find((e) => e.uid === 'adk-2')?.start).toBe('2026-12-09T15:30')
  expect(detectConflicts(moved, [sync], now)).toEqual([])
})

test('two sessions on one meeting are offered different places', () => {
  const other: PlanEvent = { ...session(9, '2026-12-09', 15), uid: 'other-1', calendar: 'certs', title: 'Other' }
  const both: Plan = { ...week, events: [...week.events, other] }
  const offers = conflictOffers(both, [meeting('2026-12-09T14:30', '2026-12-09T15:30')], now)
  expect(offers.map((o) => o.session.uid)).toEqual(['adk-2', 'other-1'])
  const firsts = offers.map((o) => o.slots[0]?.s)
  expect(firsts[0]).toBeDefined()
  expect(firsts[1]).toBeDefined()
  expect(firsts[0]).not.toBe(firsts[1])
})

test('what is not a conflict: a brush, a free or whole-day event, a done, running or kept session, a quiz', () => {
  const brush = meeting('2026-12-09T14:55', '2026-12-09T16:00')
  expect(brush.e - brush.s).toBeGreaterThan(MIN_OVERLAP)
  const long = [
    brush,
    meeting('2026-12-09T14:00', '2026-12-09T15:00', { free: true }),
    meeting('2026-12-09T00:00', '2026-12-10T00:00', { allDay: true }),
  ]
  expect(detectConflicts(week, long, now)).toEqual([])

  const on = meeting('2026-12-09T14:00', '2026-12-09T15:00')
  const [found] = detectConflicts(week, [on], now)
  if (!found) throw new Error('no conflict')
  expect(detectConflicts(week, [on], now, { running: 'adk-2' })).toEqual([])
  expect(detectConflicts(week, [on], now, { kept: new Set([found.key]) })).toEqual([])
  expect(detectConflicts(week, [{ ...on, e: on.e + 1 }], now, { kept: new Set([found.key]) })).toHaveLength(1)
  const done = { ...week, events: week.events.map((e) => (e.uid === 'adk-2' ? { ...e, done: true } : e)) }
  expect(detectConflicts(done, [on], now)).toEqual([])
  const quiz = { ...week, events: week.events.map((e) => (e.uid === 'adk-2' ? { ...e, kind: 'quiz' as const } : e)) }
  expect(detectConflicts(quiz, [on], now)).toEqual([])
  expect(detectConflicts(week, [on], at('2026-12-09T14:10'))).toEqual([])
})

test('a week with no room offers none, and an exam’s material-by day closes the days it passes', () => {
  const friday: Plan = { ...week, events: [session(1, '2026-12-11', 14)] }
  const evening = meeting('2026-12-11T09:00', '2026-12-11T21:00')
  const [full] = conflictOffers(friday, [evening], now)
  expect(full?.slots).toEqual([])

  const aimed: Plan = {
    ...week,
    calendars: week.calendars.map((c) => (c.id === 'course' ? { ...c, exam: { margin: 7 } } : c)),
    events: [
      ...week.events,
      {
        ...session(9, '2026-12-17', 0),
        uid: 'deadline',
        calendar: 'course',
        title: 'Exam',
        kind: 'milestone',
        allDay: true,
        availability: 'free',
        end: '2026-12-17T00:00',
        start: '2026-12-17T00:00',
      },
    ],
  }
  const [found] = detectConflicts(aimed, [meeting('2026-12-09T14:00', '2026-12-09T15:00')], now)
  if (!found) throw new Error('no conflict')
  // Material is due on the 10th: nothing may be offered that ends after it begins.
  const slots = conflictSlots(aimed, found, [meeting('2026-12-09T14:00', '2026-12-09T15:00')], now)
  expect(slots.map((slot) => slot.s)).toEqual([at('2026-12-09T15:00')])
})
