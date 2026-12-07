import { describe, expect, it } from 'vitest'

import { DAY, isSession, parseLocal, startOfDay, type Plan, type PlanEvent } from '../core'
import { fixtureNow, fixturePlan, itemAt } from '../fixtures'
import { focusQueue, sessionToTime } from './queue'

const open = fixturePlan.events
  .filter((e) => isSession(e) && !e.done)
  .toSorted((a, b) => parseLocal(a.start) - parseLocal(b.start))
/** A week on, so several open sessions lie on earlier days */
const later = fixtureNow + 7 * DAY
const idle = { picked: undefined, timed: null, running: false }

describe('focusQueue', () => {
  it('lists every open session by start, and at most 6 of them', () => {
    const { open: all, queue } = focusQueue(fixturePlan, fixtureNow)
    expect(all.map((e) => e.uid)).toEqual(open.map((e) => e.uid))
    expect(queue).toHaveLength(6)
  })

  it('gives at most 3 places to sessions missed on earlier days, the most recent of them', () => {
    const today = startOfDay(later)
    const missed = open.filter((e) => parseLocal(e.end) <= today)
    expect(missed.length).toBeGreaterThan(3)
    const { queue } = focusQueue(fixturePlan, later)
    expect(queue.slice(0, 3).map((e) => e.uid)).toEqual(missed.slice(-3).map((e) => e.uid))
    expect(queue.slice(3).every((e) => parseLocal(e.start) >= today)).toBe(true)
  })

  it('leaves a hidden calendar out of the queue and keeps it among the open', () => {
    const first = itemAt(focusQueue(fixturePlan, fixtureNow).queue)
    const plan: Plan = {
      ...fixturePlan,
      calendars: fixturePlan.calendars.map((c) => (c.id === first.calendar ? { ...c, hidden: true } : c)),
    }
    const { open: all, queue } = focusQueue(plan, fixtureNow)
    expect(queue.some((e) => e.calendar === first.calendar)).toBe(false)
    expect(all.some((e) => e.uid === first.uid)).toBe(true)
  })

  it('lists from the first open session while the present is not known', () => {
    expect(focusQueue(fixturePlan, null).queue.map((e) => e.uid)).toEqual(open.slice(0, 6).map((e) => e.uid))
  })
})

describe('sessionToTime', () => {
  const q = focusQueue(fixturePlan, fixtureNow)
  const at = (n: number): PlanEvent => itemAt(q.queue, n)
  const inProgress = q.queue.find((e) => parseLocal(e.start) <= fixtureNow && fixtureNow < parseLocal(e.end))

  it('keeps the session a running stopwatch times, whatever was picked', () => {
    const got = sessionToTime(q, { now: fixtureNow, picked: at(4).uid, timed: at(5).uid, running: true })
    expect(got?.uid).toBe(at(5).uid)
  })

  it('takes the pick before a paused stopwatch', () => {
    const got = sessionToTime(q, { now: fixtureNow, picked: at(4).uid, timed: at(5).uid, running: false })
    expect(got?.uid).toBe(at(4).uid)
  })

  it('takes a paused stopwatch before the clock', () => {
    expect(sessionToTime(q, { ...idle, now: fixtureNow, timed: at(5).uid })?.uid).toBe(at(5).uid)
  })

  it('takes the session under way by the clock', () => {
    expect(inProgress).toBeDefined()
    expect(sessionToTime(q, { ...idle, now: fixtureNow })?.uid).toBe(inProgress?.uid)
  })

  it('takes the next to end when none is under way', () => {
    const between = parseLocal(itemAt(q.queue, 1).start) - 60_000
    const upcoming = q.queue.find((e) => parseLocal(e.end) > between)
    expect(parseLocal(itemAt(q.queue, 0).end)).toBeLessThanOrEqual(between)
    expect(sessionToTime(q, { ...idle, now: between })?.uid).toBe(upcoming?.uid)
  })

  it('takes the head of the queue while the present is not known, and the first open when the queue is empty', () => {
    expect(sessionToTime(q, { ...idle, now: null })?.uid).toBe(at(0).uid)
    expect(sessionToTime({ open: q.open, queue: [] }, { ...idle, now: null })?.uid).toBe(itemAt(q.open).uid)
    expect(sessionToTime({ open: [], queue: [] }, { ...idle, now: fixtureNow })).toBeNull()
  })

  it('ignores a pick or a stopwatch on a session that is not open', () => {
    expect(sessionToTime(q, { now: null, picked: 'gone', timed: 'gone', running: true })?.uid).toBe(at(0).uid)
  })
})
