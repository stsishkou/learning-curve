import { expect, test } from 'vitest'

import { DAY, mondayOf, parseLocal, ymd } from '../core/dates'
import { nextDeadline } from '../core/deadlines'
import { isMissed } from '../core/outcome'
import { isSession } from '../core/progress'
import { studyHoursOn } from '../core/rules'
import type { StudyWindow } from '../core/types'
import { weekBudget, weeklyHours } from '../core/weekly-hours'
import { fixtureBase, fixtureNow, fixturePlan, itemAt } from '../fixtures'
import { previewUpdate } from '../protocol/update'
import { catchUpOptions, catchUpScenarios, planOutlook, wayBack, withMoves } from './replan'
import { scheduleStatus } from './schedule'

const plan = fixtureBase

test('squeeze names the missed sessions it found no room for, the latest ones, and moves the rest', () => {
  const sessions = plan.events.filter(isSession).toSorted((a, b) => a.start.localeCompare(b.start))
  const first = sessions.at(0)
  if (!first) throw new Error('The plan has no sessions')
  // Two months in with nothing done: more is missed than the buffers and spare hours ahead can take.
  const now = parseLocal(first.start) + 60 * DAY
  const missed = sessions.filter((e) => isMissed(e, now, plan.meta.studyTime)).map((e) => e.uid)
  const squeeze = catchUpScenarios(plan, now).find((scenario) => scenario.id === 'squeeze')
  const unplaced = squeeze?.unplaced ?? []
  const cut = missed.length - unplaced.length
  expect(unplaced.length).toBeGreaterThan(0)
  expect(squeeze?.moves.map((move) => move.uid)).toEqual(missed.slice(0, cut))
  expect(unplaced).toEqual(missed.slice(cut))
})

test('the deadline margin is план к цели of its course', () => {
  const next = nextDeadline(fixturePlan, fixtureNow)
  if (!next) throw new Error('the fixture has a deadline ahead')
  const margin = planOutlook(fixturePlan, fixtureNow).deadlineMargin
  expect(margin).not.toBeNull()
  expect(margin).toBe(scheduleStatus(fixturePlan, fixtureNow, next.calendar).planGap)
})

test('the catch-up options are the plan as it stands and each scenario, with what each would promise', () => {
  const { asIs, scenarios } = catchUpOptions(plan, fixtureNow)
  expect(asIs).toEqual(planOutlook(plan, fixtureNow))
  expect(asIs.missed).toBeGreaterThan(0)
  expect(scenarios.map((s) => s.id)).toEqual(catchUpScenarios(plan, fixtureNow).map((s) => s.id))
  const squeeze = scenarios.find((s) => s.id === 'squeeze')
  expect(squeeze?.outlook.missed).toBe(0)
  expect(squeeze?.outlook.finish).toBe(asIs.finish)
  expect(catchUpOptions(fixturePlan, fixtureNow).scenarios).toEqual([])
})

test('catch-up leaves a session that waits for its mark, and takes it up once its study day is over', () => {
  const sessions = plan.events.filter(isSession).toSorted((a, b) => a.start.localeCompare(b.start))
  // A session of the second week that ends by the evening, everything before it done.
  const ended = sessions.find(
    (e, i) => i > 5 && e.end.slice(0, 10) === e.start.slice(0, 10) && e.end < `${e.start.slice(0, 10)}T20:00`,
  )
  if (!ended) throw new Error('The plan has no session that ends by the evening')
  const done = new Set(sessions.filter((e) => e.start < ended.start).map((e) => e.uid))
  const kept = { ...plan, events: plan.events.map((e) => (done.has(e.uid) ? { ...e, done: true } : e)) }

  const sameDay = parseLocal(ended.end) + 30 * 60_000
  expect(planOutlook(kept, sameDay).missed).toBe(0)
  const waiting = catchUpScenarios(kept, sameDay)
  expect(waiting.map((scenario) => scenario.id)).not.toContain('push')
  expect(waiting.flatMap((scenario) => scenario.moves).some((move) => move.uid === ended.uid)).toBe(false)

  const nextDay = parseLocal(`${ended.start.slice(0, 10)}T12:00`) + DAY
  expect(planOutlook(kept, nextDay).missed).toBeGreaterThan(0)
  const squeeze = catchUpScenarios(kept, nextDay).find((scenario) => scenario.id === 'squeeze')
  expect(squeeze?.moves.map((move) => move.uid)).toContain(ended.uid)
})

const weekOf = (e: { start: string }) => ymd(mondayOf(parseLocal(e.start)))
const dayAfter = (day: string) => parseLocal(`${day}T12:00`) + DAY

test('a missed stretch gets one move to the next study days that keeps the weeks; one miss, the way that keeps the deadline and moves least (PL-back-which, PL-back-gentle)', () => {
  const sessions = plan.events.filter(isSession).toSorted((a, b) => a.start.localeCompare(b.start))
  const days = [...new Set(sessions.map((e) => e.start.slice(0, 10)))]
  const oneDay = sessions.filter((e) => e.start.slice(0, 10) === days[0])
  const first = itemAt(oneDay)
  const one = {
    ...plan,
    events: plan.events.map((e) => (e.uid === first.uid ? { ...e, done: false } : { ...e, done: true })),
  }
  expect(wayBack(one, dayAfter(days[0] ?? ''))).toMatchObject({ missed: 1, stretch: false })
  // The deadline the day after the last session: sliding every session would lose it.
  const second = days[1] ?? ''
  const late = dayAfter(second)
  const open = { ...plan, events: plan.events.map((e) => (e.start < second ? { ...e, done: true } : e)) }
  const due = nextDeadline(open, late)?.calendar
  const last = sessions.findLast((e) => e.calendar === due)?.start.slice(0, 10) ?? ''
  const day = `${ymd(parseLocal(`${last}T00:00`) + DAY)}T00:00`
  const tight = {
    ...open,
    events: open.events.map((e) => (e.kind === 'milestone' && e.calendar === due ? { ...e, start: day, end: day } : e)),
  }
  const { asIs, scenarios } = catchUpOptions(tight, late)
  expect(asIs.deadlineMargin).toBe(0)
  expect(scenarios.find((s) => s.id === 'push')?.outlook.deadlineMargin).toBeLessThan(0)
  expect(wayBack(tight, late)?.way?.id).toBe('squeeze')

  const stretch = plan
  const now = dayAfter(days[4] ?? '')
  const offer = wayBack(stretch, now)
  if (!offer) throw new Error('five days missed offer a fresh start')
  expect(offer.days).toBe(5)
  expect(offer.changes).toHaveLength(1)
  const before = planOutlook(stretch, now)
  const after = planOutlook(previewUpdate(stretch, offer.changes, now).after, now)
  expect(after.missed).toBe(0)
  expect(after.peakWeek).toBeLessThanOrEqual(Math.max(before.peakWeek, stretch.meta.weeklyBudgetHours))
})

test('start again and the slide give a week it would overload its excess, which moves on to the next week with room, not left behind (CAP-return-catch-up)', () => {
  const sessions = plan.events.filter(isSession).toSorted((a, b) => a.start.localeCompare(b.start))
  const days = [...new Set(sessions.map((e) => e.start.slice(0, 10)))]
  const now = dayAfter(days[4] ?? '')
  // A week the plain slide loads more: the person lowers it to the hours it holds now.
  const plain = wayBack(plan, now)
  const slid = previewUpdate(plan, plain?.changes ?? [], now).after
  const held = weeklyHours(plan)
  const grown = Object.entries(weeklyHours(slid)).find(([week, h]) => h > (held[week] ?? 0) + 1)?.[0]
  if (!grown) throw new Error('the slide loads some week more')
  const nextWeek = grown
  const lowered: typeof plan = {
    ...plan,
    meta: { ...plan.meta, weekCapacity: { [nextWeek]: { hours: Math.floor((held[nextWeek] ?? 0) * 2) / 2 } } },
  }
  const offer = wayBack(lowered, now)
  if (!offer) throw new Error('five days missed offer a fresh start')
  const stored = previewUpdate(lowered, offer.changes, now).after
  const open = stored.events.filter((e) => isSession(e) && !e.done)
  const hours = weeklyHours(stored)
  const before = weeklyHours(lowered)

  // Nothing is left behind: no session is still missed, and no week the slide touched holds more than it may.
  expect(open.filter((e) => isMissed(e, now, stored.meta.studyTime))).toEqual([])
  expect(hours[nextWeek] ?? 0).toBeLessThanOrEqual(
    Math.max(before[nextWeek] ?? 0, weekBudget(stored, mondayOf(parseLocal(`${nextWeek}T00:00`)))),
  )
  for (const [week, h] of Object.entries(hours)) {
    expect(h).toBeLessThanOrEqual(Math.max(before[week] ?? 0, weekBudget(stored, parseLocal(`${week}T00:00`))) + 1e-9)
  }
  // The same sessions, every hour of them, only later.
  expect(open).toHaveLength(lowered.events.filter((e) => isSession(e) && !e.done).length)
  expect(Math.max(...open.map((e) => parseLocal(e.start)))).toBeGreaterThanOrEqual(
    Math.max(...lowered.events.filter((e) => isSession(e) && !e.done).map((e) => parseLocal(e.start))),
  )
  expect(open.some((e) => weekOf(e) > nextWeek)).toBe(true)
})

test('catch-up keeps to the study windows of the day it lands on, and an extra hour to the day limit (PL-catch-up-windows)', () => {
  const sessions = plan.events.filter(isSession).toSorted((a, b) => a.start.localeCompare(b.start))
  const days = [...new Set(sessions.map((e) => e.start.slice(0, 10)))]
  const now = dayAfter(days[2] ?? '')
  // Wednesday has another window than the days whose sessions slide onto it.
  const studyTime = [1, 2, 3, 4, 5, 6].map((day): StudyWindow =>
    day === 3 ? { day, from: '08:00', to: '11:00' } : { day, from: '11:00', to: '23:00' },
  )
  const given = { ...plan, meta: { ...plan.meta, studyTime, dayLimit: 2 } }
  const inside = (start: string, end: string) => {
    const window = studyTime.find((w) => w.day === new Date(parseLocal(start)).getUTCDay())
    return window !== undefined && start.slice(11) >= window.from && end.slice(11) <= window.to
  }
  const stood = new Map(given.events.map((e) => [e.uid, inside(e.start, e.end)]))
  const [push, squeeze] = ['push', 'squeeze'].map((id) => catchUpScenarios(given, now).find((s) => s.id === id))
  const moved = push?.moves.filter((move) => stood.get(move.uid)) ?? []
  expect(moved.some((move) => new Date(parseLocal(move.start)).getUTCDay() === 3)).toBe(true)
  expect(moved.filter((move) => !inside(move.start, move.end))).toEqual([])

  const buffers = new Set(given.events.filter((e) => e.kind === 'buffer').map((e) => e.start.slice(0, 10)))
  const extra = squeeze?.moves.filter((move) => !buffers.has(move.start.slice(0, 10))) ?? []
  expect(extra.filter((move) => !inside(move.start, move.end))).toEqual([])
  const after = withMoves(given, squeeze?.moves ?? [])
  expect(extra.filter((move) => studyHoursOn(after, move.start.slice(0, 10)) > 2)).toEqual([])
})
