import { expect, test } from 'vitest'

import { DAY, HOUR, parseLocal } from '../core/dates'
import { emptyEdits } from '../core/edits'
import type { Plan } from '../core/types'
import { weeklyHours } from '../core/weekly-hours'
import { fixtureWorked, fixtureWorkedNow } from '../fixtures'
import { comingSessions, runningOrder } from './one-by-one'
import { startCheck } from './start-check'
import { leverHandOver, leverOfHandOver, whatIfScenario } from './what-if'

const now = fixtureWorkedNow + 2 * DAY
const order = (plan: Plan, calendar: string) => comingSessions(plan, calendar, now).map((e) => e.uid)

test('courses about to start are held against the weeks really done, and each way out keeps the order of a course (WIF-start-check, WIF-one-by-one, WIF-order)', () => {
  const plan = fixtureWorked(0.4)
  const check = startCheck(plan, now)
  if (!check) throw new Error('no check')
  expect(check.asks).toBeGreaterThan(check.most)
  expect(check.levers.map((lever) => lever.kind)).toEqual(['hours', 'queue'])
  for (const lever of check.levers) expect(leverOfHandOver(leverHandOver(lever) ?? '')).toEqual(lever)
  // Weeks done in full ask for nothing new, and a start weeks away is not yet a question.
  expect(startCheck(fixtureWorked(1), now)).toBeNull()
  expect(startCheck(plan, now - 7 * DAY)).toBeNull()
  expect(startCheck({ ...plan, meta: { ...plan.meta, quiet: true } }, now)).toBeNull()

  const courses = runningOrder(plan, now)
  const [fewer, queue] = check.levers.map((lever) => whatIfScenario(plan, [lever], now).after)
  if (!fewer || !queue) throw new Error('no scenario')
  for (const after of [fewer, queue]) {
    for (const { calendar } of courses) expect(order(after, calendar)).toEqual(order(plan, calendar))
  }
  const [hours] = check.levers
  const most = hours?.kind === 'hours' ? hours.perWeek : 0
  const ahead = Object.entries(weeklyHours(fewer)).filter(([week]) => week >= check.from)
  expect(Math.max(...ahead.map(([, h]) => h))).toBeLessThanOrEqual(most)

  // One after another: no course starts before the one ahead of it has ended.
  const spans = courses.map(({ calendar }) => comingSessions(queue, calendar, now))
  for (const [i, next] of spans.slice(1).entries()) {
    expect((next[0]?.start ?? '') >= (spans[i]?.at(-1)?.end ?? '')).toBe(true)
  }

  // A place a meeting stands on is handed to no session.
  const was = new Map(plan.events.map((e) => [e.uid, e.start]))
  const first = spans.flat().find((e) => was.get(e.uid) !== e.start)
  if (!first) throw new Error('nothing moved')
  const meeting = { title: 'Meeting', s: parseLocal(first.start), e: parseLocal(first.start) + HOUR }
  const around = whatIfScenario(plan, [{ kind: 'queue' }], now, {
    base: plan,
    edits: emptyEdits(),
    busy: [meeting],
  }).after
  expect(around.events.find((e) => e.uid === first.uid)?.start).not.toBe(first.start)
})
