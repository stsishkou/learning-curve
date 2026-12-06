import { expect, test } from 'vitest'

import { DAY, parseLocal } from '../core/dates'
import { nextDeadline } from '../core/deadlines'
import { isSession } from '../core/progress'
import { fixtureBase, fixtureNow, fixturePlan } from '../fixtures'
import { catchUpOptions, catchUpScenarios, planOutlook } from './replan'
import { scheduleStatus } from './schedule'

const plan = fixtureBase

test('squeeze names the missed sessions it found no room for, the latest ones, and moves the rest', () => {
  const sessions = plan.events.filter(isSession).toSorted((a, b) => a.start.localeCompare(b.start))
  const first = sessions.at(0)
  if (!first) throw new Error('The plan has no sessions')
  // Two months in with nothing done: more is missed than the buffers and spare hours ahead can take.
  const now = parseLocal(first.start) + 60 * DAY
  const missed = sessions.filter((e) => parseLocal(e.end) <= now).map((e) => e.uid)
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
