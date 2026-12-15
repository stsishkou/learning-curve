import { describe, expect, test } from 'vitest'

import { DAY, parseLocal, ymd } from '../core/dates'
import { applyEdits, emptyEdits, type EventPatch } from '../core/edits'
import { isSession, plannedHours } from '../core/progress'
import type { Plan, PlanEvent } from '../core/types'
import { fixtureBase } from '../fixtures'
import { MIN_WEEKS, forecastWeek, workedWeeks, type WorkedWeek } from './weeks'

const HORIZON = 183 * DAY
const certs = fixtureBase.events.filter((e) => e.calendar === 'certs' && isSession(e))
const weekOf = (monday: string) =>
  certs.filter((e) => e.start >= monday && parseLocal(e.start) < parseLocal(`${monday}T00:00`) + 7 * DAY)

/** These sessions done, each logged at its planned length times `ratio`. */
const logged = (sessions: PlanEvent[], ratio: number) =>
  sessions.map((e): [string, EventPatch] => [e.uid, { done: true, actual: Math.round(plannedHours(e) * 60 * ratio) }])

const planOf = (...patches: [string, EventPatch][][]): Plan =>
  applyEdits(fixtureBase, { ...emptyEdits(), events: Object.fromEntries(patches.flat()) }).plan

const shown = (weeks: WorkedWeek[]) => weeks.map((w) => [ymd(w.monday), w.asked, w.worked, w.share])

describe('worked weeks (SC-forecast-worked-hours)', () => {
  test('a worked week is a full week: its hours worked over its hours asked, at most 1', () => {
    const plan = planOf(logged(weekOf('2026-11-23'), 0.5), logged(weekOf('2026-11-30'), 1.5))
    expect(shown(workedWeeks(plan, parseLocal('2026-12-09T10:00'), HORIZON))).toEqual([
      ['2026-11-23', 10, 5, 0.5],
      ['2026-11-30', 10, 15, 1],
    ])
  })

  test('the weeks start on the first Monday on or after the first logged session, and the current week waits', () => {
    const late = weekOf('2026-11-23').filter((e) => e.start >= '2026-11-25')
    const plan = planOf(logged(late, 1), logged(weekOf('2026-11-30'), 1), logged(weekOf('2026-12-07'), 1))
    expect(workedWeeks(plan, parseLocal('2026-12-13T23:00'), HORIZON).map((w) => ymd(w.monday))).toEqual(['2026-11-30'])
    expect(workedWeeks(plan, parseLocal('2026-12-14T00:00'), HORIZON).map((w) => ymd(w.monday))).toEqual([
      '2026-11-30',
      '2026-12-07',
    ])
  })

  test('a skipped session gives no hours, and one done without a time its planned hours', () => {
    const [first, second, third, ...rest] = weekOf('2026-11-23')
    const plan = planOf(
      logged(first ? [first] : [], 1),
      [second, third].flatMap((e): [string, EventPatch][] => (e ? [[e.uid, { done: true, skipped: true }]] : [])),
      rest.map((e): [string, EventPatch] => [e.uid, { done: true }]),
    )
    expect(shown(workedWeeks(plan, parseLocal('2026-11-30T09:00'), HORIZON))).toEqual([['2026-11-23', 10, 8, 0.8]])
  })

  test('a week that asked nothing is no sample', () => {
    const weeks = ['2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21']
    const plan = planOf(...weeks.map((monday) => logged(weekOf(monday), 1)))
    const worked = workedWeeks(plan, parseLocal('2027-01-05T09:00'), HORIZON)
    expect(worked.map((w) => ymd(w.monday))).toEqual(weeks)
    expect(worked.at(-1)?.asked).toBe(6)
  })

  test('weeks older than the horizon drop out', () => {
    const plan = planOf(logged(weekOf('2026-11-23'), 1), logged(weekOf('2026-11-30'), 1))
    expect(workedWeeks(plan, parseLocal('2026-12-08T09:00'), 10 * DAY).map((w) => ymd(w.monday))).toEqual([
      '2026-11-30',
    ])
  })

  test('nothing logged, no worked week', () => {
    expect(workedWeeks(fixtureBase, parseLocal('2027-01-05T09:00'), HORIZON)).toEqual([])
  })
})

const week = (share: number, i: number): WorkedWeek => ({ monday: i * 7 * DAY, asked: 10, worked: share * 10, share })

describe('the forecast week (SC-forecast-worked-hours, SC-forecast-worked-plan)', () => {
  const four = [0.5, 1, 0.75, 0.75].map(week)

  test(`below ${MIN_WEEKS} worked weeks a week ahead gives its budget, and says how many there are`, () => {
    expect(forecastWeek(four.slice(0, 3), 12, false)).toEqual({ basis: 'budget', weeks: 3, share: 1, hours: 12 })
  })

  test(`from ${MIN_WEEKS}, the mean of their shares of the budget`, () => {
    expect(forecastWeek(four, 12, false)).toEqual({ basis: 'worked', weeks: 4, share: 0.75, hours: 9 })
  })

  test('a forecast by plan gives the budget, whatever the worked weeks', () => {
    expect(forecastWeek(four, 12, true)).toEqual({ basis: 'budget', weeks: 4, share: 1, hours: 12 })
  })
})
