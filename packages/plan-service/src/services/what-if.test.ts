import { isSession, parseLocal } from '@lc/plan-domain'
import type { WhatIfLever } from '@lc/plan-domain/insights'
import { expect, test } from 'vitest'

import { DEFAULT_PLAN, LOCAL_ACTOR } from '../actor'
import { failureMessage, type PlanFailure } from '../failure'
import type { Result } from '../result'
import { createMemoryPorts } from '../testing'
import { createPlanServices } from './create'

const value = <T>(result: Result<T, PlanFailure>): T => {
  if (!result.ok) throw new Error(failureMessage(result.error))
  return result.value
}

const LEVERS: WhatIfLever[] = [
  { kind: 'hours', perWeek: 8 },
  { kind: 'off', from: '2026-12-14', to: '2026-12-27' },
]

test('a what-if moves the finishes and stores nothing; kept, it is one named step that undo takes back (WIF-dates, WIF-leave, WIF-keep)', async () => {
  const ports = createMemoryPorts()
  const { plans, whatIf } = createPlanServices(ports)
  const stored = async () => {
    const found = await ports.plans.get(DEFAULT_PLAN)
    if (!found) throw new Error('No default plan')
    return found
  }
  const before = await stored()

  const answer = value(await whatIf.explore(LOCAL_ACTOR, LEVERS))
  expect(answer.left).toEqual([])
  const later = answer.report.rows.filter((row) => (row.days ?? 0) > 0)
  expect(later.length).toBeGreaterThan(0)
  // The chance is shown only from enough worked weeks: this plan has none.
  expect(answer.report.chances).toBe(false)
  // Leaving is the absence of a call: working it out stored no edit and no step.
  expect(await stored()).toEqual(before)

  const kept = value(await whatIf.keep(LOCAL_ACTOR, LEVERS, 'What if: 8 h a week, time off 14–27 Dec', answer.over))
  expect(kept.history.steps).toHaveLength(before.history.steps.length + 1)
  expect(kept.history.steps.at(-1)?.name).toBe('What if: 8 h a week, time off 14–27 Dec')
  expect(kept.plan.events).toEqual(answer.after.events)

  const undone = value(await plans.travel(LOCAL_ACTOR, kept.history.cursor - 1))
  expect(undone.plan.events).toEqual(before.plan.events)
  expect(undone.plan.meta.weeklyBudgetHours).toBe(before.plan.meta.weeklyBudgetHours)

  // A scenario worked out over a plan written since is refused, storing nothing.
  const after = await stored()
  expect(await whatIf.keep(LOCAL_ACTOR, LEVERS, 'Late', answer.over)).toEqual({ ok: false, error: { kind: 'stale' } })
  expect(await stored()).toEqual(after)
})

test('a session the levers move stands clear of a meeting in another calendar (WIF-busy)', async () => {
  const memory = createMemoryPorts({ busyFeed: { url: 'https://cal.example/busy.ics', fixed: false } })
  const free = value(await createPlanServices(memory).whatIf.explore(LOCAL_ACTOR, LEVERS))
  const stored = await memory.plans.get(DEFAULT_PLAN)
  const was = new Map(stored?.plan.events.map((e) => [e.uid, e.start]))
  const moved = free.after.events.filter((e) => isSession(e) && !e.done && was.get(e.uid) !== e.start)
  expect(moved.length).toBeGreaterThan(3)

  const meetings = moved.map((e) => ({ title: 'Meeting', s: parseLocal(e.start), e: parseLocal(e.end) }))
  const { whatIf } = createPlanServices({ ...memory, busy: { read: async () => Promise.resolve(meetings) } })
  const { after } = value(await whatIf.explore(LOCAL_ACTOR, LEVERS))
  const onMeeting = after.events.filter(
    (e) =>
      isSession(e) &&
      was.get(e.uid) !== e.start &&
      meetings.some((block) => block.s < parseLocal(e.end) && block.e > parseLocal(e.start)),
  )
  expect(onMeeting.map((e) => `${e.title} ${e.start}`)).toEqual([])
})
