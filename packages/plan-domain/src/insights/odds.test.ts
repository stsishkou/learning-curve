import { expect, test, vi } from 'vitest'

import { DAY, addDays, parseLocal, ymd } from '../core/dates'
import { applyEdits, emptyEdits, type EventPatch } from '../core/edits'
import { isSession } from '../core/progress'
import type { Plan, PlanEvent } from '../core/types'
import { fixtureBase } from '../fixtures'
import { weekShare } from './forecast'
import { ODDS_GOAL, finishOdds } from './odds'

// A chance takes a thousand futures and its advice several thousand: a busy machine needs more than five seconds.
vi.setConfig({ testTimeout: 30_000 })

const base = fixtureBase
const monday = parseLocal('2026-12-21T00:00')
const SPREAD = [0.4, 1, 0.6, 1]
const weeks = ['2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14']
const minutesOf = (e: PlanEvent) => (parseLocal(e.end) - parseLocal(e.start)) / 60_000
const certs = base.events.filter((e) => e.calendar === 'certs' && isSession(e))
const weekOf = (start: string) =>
  certs.filter((e) => e.start >= start && parseLocal(e.start) < parseLocal(`${start}T00:00`) + 7 * DAY)

/** The first `count` weeks of certs, each doing `share` of its hours, every done session logged at its length. */
const worked = (
  count: number,
  shares: number[],
  deadline: number,
  extra: Partial<Plan['meta']> = {},
  calendar = 'certs',
): Plan => {
  const patches = weeks.slice(0, count).flatMap((start, i) => {
    let left = weekOf(start).reduce((sum, e) => sum + minutesOf(e), 0) * (shares[i % shares.length] ?? 1)
    return weekOf(start).map((e): [string, EventPatch] => {
      const done = left >= minutesOf(e)
      left -= done ? minutesOf(e) : 0
      return [e.uid, done ? { done: true, actual: minutesOf(e) } : { done: true, skipped: true }]
    })
  })
  const last =
    base.events
      .filter((e) => e.calendar === calendar && isSession(e))
      .map((e) => e.start)
      .toSorted()
      .at(-1)
      ?.slice(0, 10) ?? ''
  const plan = applyEdits(base, { ...emptyEdits(), events: Object.fromEntries(patches) }).plan
  const milestone: PlanEvent = {
    uid: `${calendar}-deadline`,
    calendar,
    title: 'Deadline',
    start: `${addDays(last, deadline)}T00:00`,
    end: `${addDays(last, deadline)}T23:59`,
    description: '',
    kind: 'milestone',
    availability: 'free',
    allDay: true,
  }
  return {
    ...plan,
    meta: { ...plan.meta, ...extra },
    events: [...plan.events.filter((e) => !(e.calendar === calendar && e.kind === 'milestone')), milestone],
  }
}

const probe = (plan: Plan, calendar = 'certs') => finishOdds(plan, monday).find((o) => o.calendar === calendar)

test('a chance comes from the weeks worked, names the cheapest change below 90, and says nothing on thin history (FO-thin, FO-levers)', () => {
  // Three weeks are too few: no percent, no advice, and the weeks are counted.
  const thin = finishOdds(worked(3, [0.6], 2), parseLocal('2026-12-14T00:00')).find((o) => o.calendar === 'certs')
  expect(thin).toMatchObject({ percent: null, likely: null, advice: null, weeks: 3 })
  // Only a course with a deadline ahead is listed.
  expect(finishOdds(worked(3, [0.6], 2), parseLocal('2026-12-14T00:00')).map((o) => o.calendar)).toEqual(['certs'])

  // Weeks that did all they asked leave no doubt; the same plan with weeks that did 60 % does.
  const whole = probe(worked(4, [1], 2))
  expect(whole?.percent).toBe(95)
  expect(whole?.advice).toBeNull()
  const slow = probe(worked(4, SPREAD, 2))
  expect(slow?.percent).not.toBeNull()
  expect(slow?.percent ?? 100).toBeLessThan(ODDS_GOAL * 100)
  expect(slow?.percent ?? 0).toBeGreaterThanOrEqual(5)
  expect((slow?.percent ?? 0) % 5).toBe(0)
  expect(slow?.advice).not.toBeNull()
  expect(probe(worked(4, SPREAD, 2))).toEqual(slow)

  // The advice reaches the goal: the date it names, taken as the deadline, gives 90 or more.
  const advice = slow?.advice
  if (advice?.lever.kind === 'date') {
    const moved = worked(4, SPREAD, advice.lever.days + 2)
    expect(probe(moved)?.percent ?? 0).toBeGreaterThanOrEqual(90)
    expect(advice.reaches).toBe(true)
  }

  // A week lowered to what was done of it is no failure: it is read against its lowered budget.
  const lowered = worked(4, [1], 2, { weekCapacity: { '2026-12-14': { hours: 2 } } })
  expect(weekShare(lowered, monday).share).toBe(1)
  expect(ymd(monday)).toBe('2026-12-21')
})

test('more hours a week is advised when they reach 90, a later date when only that does, and the best one when none does (FO-levers)', () => {
  // A course with months of work left, short of its deadline by a little: an hour more a week is enough.
  const mild = probe(worked(4, [0.8, 1, 0.9, 1], 2, {}, 'pypy'), 'pypy')
  expect(mild?.percent ?? 100).toBeLessThan(90)
  expect(mild?.advice).toMatchObject({ reaches: true, lever: { kind: 'hours' } })
  expect(mild?.advice?.lever.percent ?? 0).toBeGreaterThanOrEqual(90)

  // Weeks that did two in five of their plan: no hours reach 90, a later date does and names its day.
  const hard = probe(worked(4, SPREAD, 25, {}, 'pypy'), 'pypy')
  expect(hard?.advice).toMatchObject({ reaches: true, lever: { kind: 'date' } })

  // An exam's own day is not the person's to move, and no hours reach 90: the best change is named, and it says so.
  const plan = worked(4, SPREAD, -30, {}, 'pypy')
  const exam = { ...plan, calendars: plan.calendars.map((c) => (c.id === 'pypy' ? { ...c, exam: { margin: 1 } } : c)) }
  const far = probe(exam, 'pypy')
  expect(far?.target.exam).toBeDefined()
  expect(far?.advice?.reaches).toBe(false)
  expect(far?.advice?.lever.kind).not.toBe('date')
})
