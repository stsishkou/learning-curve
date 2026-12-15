import {
  DAY,
  applyChange,
  applyEdits,
  emptyEdits,
  emptyHistory,
  historyView,
  isSession,
  parseLocal,
  recordChange,
  toLocalString,
  ymd,
  type HistoryView,
  type Plan,
  type PlanChange,
} from '@lc/plan-domain'
import { fixtureNow, fixturePlan } from '@lc/plan-domain/fixtures'
import { pullStep } from '@lc/plan-domain/focus'
import { movingSessions } from '@lc/plan-domain/rebalance'
import { describe, expect, test } from 'vitest'

import { pullOffer } from './pull-offer'

/** The first open session of a later day than the fixture's now, with others of its course after it */
const later = fixturePlan.events
  .filter((e) => isSession(e) && !e.done && parseLocal(e.start) > fixtureNow + 86_400_000)
  .toSorted((a, b) => a.start.localeCompare(b.start))
  .find((e) => fixturePlan.events.some((o) => o.calendar === e.calendar && isSession(o) && o.start > e.start))

/** A history of the given changes, each a step stored at `at` (ms since the epoch) */
function historyOf(plan: Plan, changes: PlanChange[], at: number): HistoryView {
  let steps = emptyHistory()
  let edits = emptyEdits()
  for (const change of changes) {
    const next = applyChange(plan, edits, change)
    steps = recordChange(steps, applyEdits(plan, edits).plan, change, next, undefined, at)
    edits = next
  }
  return historyView(steps)
}

describe('pullOffer', () => {
  if (!later) throw new Error('no later session in the fixture')
  const pull = pullStep(fixturePlan, later.uid, fixtureNow)
  if (!pull) throw new Error('no take ahead')
  // A Minsk wall-clock now is UTC + 3: the instant of the step is 3 h before it.
  const instant = fixtureNow - 3 * 3_600_000

  test('a take ahead at the cursor, stored today, offers its course with the open sessions after now', () => {
    const offer = pullOffer(fixturePlan, historyOf(fixturePlan, [pull], instant), fixtureNow)
    const after = fixturePlan.events.filter(
      (e) =>
        e.calendar === later.calendar &&
        isSession(e) &&
        !e.done &&
        e.uid !== later.uid &&
        parseLocal(e.start) > fixtureNow,
    )
    expect(offer).toMatchObject({ calendar: later.calendar, title: later.title, count: after.length })
  })

  test('its count is what the re-balance from today takes: a session missed this morning, not the one under way', () => {
    const now = fixtureNow + 7 * 60_000
    const missed: Plan['events'][number] = {
      ...later,
      uid: 'missed-this-morning',
      start: `${ymd(now)}T08:00`,
      end: `${ymd(now)}T09:00`,
    }
    const plan: Plan = { ...fixturePlan, events: [...fixturePlan.events, missed] }
    const step = pullStep(plan, later.uid, now)
    if (!step) throw new Error('no take ahead')
    const after = applyEdits(plan, applyChange(plan, emptyEdits(), step)).plan
    const moving = movingSessions(after, { calendar: later.calendar, from: ymd(now) }, now).map((e) => e.uid)
    expect(moving).toContain('missed-this-morning')
    expect(moving).not.toContain(later.uid)
    expect(pullOffer(after, historyOf(plan, [step], instant), now)?.count).toBe(moving.length)
  })

  test('it outlives later steps: the session taken ahead finished and noted, and a change elsewhere', () => {
    const finish: PlanChange = {
      type: 'session.finish',
      uid: later.uid,
      actual: 50,
      began: `${ymd(fixtureNow)}T12:40`,
      paused: 0,
    }
    const done: PlanChange = { type: 'event.patch', uid: later.uid, patch: { done: true } }
    const rename: PlanChange = { type: 'plan.rename', title: 'Other' }
    const offer = pullOffer(fixturePlan, historyOf(fixturePlan, [pull, finish, done, rename], instant), fixtureNow)
    expect(offer).toMatchObject({ calendar: later.calendar, title: later.title })
  })

  test('the latest take ahead of today is the one offered', () => {
    const next = fixturePlan.events
      .filter(
        (e) =>
          e.calendar !== later.calendar && isSession(e) && !e.done && parseLocal(e.start) > fixtureNow + 86_400_000,
      )
      .toSorted((a, b) => a.start.localeCompare(b.start))
      .at(0)
    if (!next) throw new Error('no session of another course')
    const second = pullStep(fixturePlan, next.uid, fixtureNow)
    if (!second) throw new Error('no second take ahead')
    const offer = pullOffer(fixturePlan, historyOf(fixturePlan, [pull, second], instant), fixtureNow)
    expect(offer?.calendar).toBe(next.calendar)
  })

  test('no offer once its course is re-balanced, after it is undone, or on another day', () => {
    const last = fixturePlan.events
      .filter((e) => e.calendar === later.calendar && isSession(e) && e.start > later.start)
      .at(-1)
    if (!last) throw new Error('no later session of the course')
    const moves = [
      {
        uid: last.uid,
        start: toLocalString(parseLocal(last.start) + DAY),
        end: toLocalString(parseLocal(last.end) + DAY),
      },
    ]
    const rebalanced: PlanChange = { type: 'events.move', moves, reason: 'rebalance', calendar: later.calendar }
    expect(pullOffer(fixturePlan, historyOf(fixturePlan, [pull, rebalanced], instant), fixtureNow)).toBeNull()
    const several: PlanChange = {
      type: 'events.move',
      moves,
      reason: 'rebalance',
      calendars: ['hfllm', later.calendar],
    }
    expect(pullOffer(fixturePlan, historyOf(fixturePlan, [pull, several], instant), fixtureNow)).toBeNull()
    const undone = historyOf(fixturePlan, [pull], instant)
    expect(pullOffer(fixturePlan, { ...undone, cursor: 0 }, fixtureNow)).toBeNull()
    expect(pullOffer(fixturePlan, historyOf(fixturePlan, [pull], instant - 86_400_000), fixtureNow)).toBeNull()
  })

  test('no offer when the course has nothing open after now', () => {
    const alone: Plan = {
      ...fixturePlan,
      events: fixturePlan.events.filter((e) => e.calendar !== later.calendar || e.uid === later.uid),
    }
    const only = pullStep(alone, later.uid, fixtureNow)
    if (!only) throw new Error('no take ahead')
    expect(pullOffer(alone, historyOf(alone, [only], instant), fixtureNow)).toBeNull()
  })
})
