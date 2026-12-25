import { expect, test } from 'vitest'

import { fixtureWorked, fixtureWorkedNow } from '../fixtures'
import { parseLevers, whatIfReport, whatIfScenario, type WhatIfLever } from './what-if'

test('levers become ordinary changes, finishes and chances move with them, and a lever the plan cannot make is left out (WIF-levers, WIF-chance, WIF-left-out)', () => {
  const plan = fixtureWorked(0.8)
  const levers = parseLevers([
    { kind: 'hours', perWeek: 8 },
    { kind: 'deadline', calendar: 'certs', day: '2027-01-13' },
    { kind: 'aside', calendar: 'hfllm' },
    { kind: 'hours', perWeek: 14 },
  ])
  const scenario = whatIfScenario(plan, levers, fixtureWorkedNow)
  expect(scenario.left).toEqual([{ index: 3, reason: 'more-hours' }])
  expect(scenario.changes.map((change) => change.type)).toEqual(
    expect.arrayContaining(['plan.budget', 'event.patch', 'calendar.aside']),
  )
  expect(scenario.after.meta.weeklyBudgetHours).toBe(8)

  const report = whatIfReport(plan, scenario.after, levers, fixtureWorkedNow)
  const row = (id: string) => report.rows.find((r) => r.calendar === id)
  expect(report.chances).toBe(true)
  expect(row('certs')).toMatchObject({
    deadlineMoved: true,
    now: { target: '2026-12-30' },
    after: { target: '2027-01-13' },
  })
  expect(row('hfllm')).toMatchObject({ aside: true, after: { finish: null }, days: null })
  expect((row('hfagents')?.days ?? 0) > 0).toBe(true)
  // Chances are whole percent in steps of 5 within 5 and 95, as the forecast shows them (FO-shown).
  const percents = report.rows.flatMap((r) => [r.now.percent, r.after.percent]).filter((p) => p !== null)
  expect(percents.length).toBeGreaterThan(0)
  expect(percents.every((p) => p % 5 === 0 && p >= 5 && p <= 95)).toBe(true)

  // Nothing is stored by working it out: the same levers give the same answer, and the plan is as it was.
  expect(whatIfScenario(plan, levers, fixtureWorkedNow).changes).toEqual(scenario.changes)
  expect(plan.meta.weeklyBudgetHours).toBe(12)
  expect(() => parseLevers([{ kind: 'off', from: '2027-02-02', to: '2027-02-01' } satisfies WhatIfLever])).toThrow()
})
