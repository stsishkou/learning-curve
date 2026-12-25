import { Ajv } from 'ajv'
import { expect, test } from 'vitest'

import { PlanChangeError } from '../core/changes'
import { HOUR, parseLocal, toLocalString } from '../core/dates'
import type { Plan } from '../core/types'
import { fixtureNow, fixturePlan } from '../fixtures'
import { FREE_TIME_RESULT_SCHEMA, freeTimeReport, type FreeTimeQuery } from './free-time'
import { previewUpdate } from './update'

const valid = new Ajv({ allErrors: true, strict: true }).compile(FREE_TIME_RESULT_SCHEMA)
const noBusy: Parameters<typeof freeTimeReport>[3] = { blocks: [], read: 'none' }
const ahead = fixturePlan.events.find(
  (e) => e.kind === 'study' && !e.done && !e.rrule && e.start > toLocalString(fixtureNow),
)

test('free time for a length is the first free time of each day, earliest first, from now on', () => {
  const report = freeTimeReport(fixturePlan, { minutes: 60, count: 3 }, fixtureNow, noBusy)
  expect(valid(report), JSON.stringify(valid.errors)).toBe(true)
  expect(report).toMatchObject({ minutes: 60, budget: fixturePlan.meta.weeklyBudgetHours, busy: 'none' })
  expect(report.slots).toHaveLength(3)
  const days = report.slots.map((slot) => slot.start.slice(0, 10))
  expect(new Set(days).size).toBe(3)
  expect(days).toEqual(days.toSorted())
  for (const slot of report.slots) {
    expect(parseLocal(slot.start)).toBeGreaterThanOrEqual(fixtureNow)
    expect(parseLocal(slot.end) - parseLocal(slot.start)).toBe(HOUR)
    expect(slot.weekHours).toBeLessThanOrEqual(report.budget)
    expect(slot).not.toHaveProperty('update')
  }
})

test('free time for an event offers its own length near its own hour, each with the update that moves it', () => {
  if (!ahead) throw new Error('the fixture has a session ahead')
  const report = freeTimeReport(fixturePlan, { uid: ahead.uid }, fixtureNow, noBusy)
  expect(valid(report), JSON.stringify(valid.errors)).toBe(true)
  expect(report.minutes).toBe((parseLocal(ahead.end) - parseLocal(ahead.start)) / (HOUR / 60))
  expect(report.from).toBe(ahead.start.slice(0, 10))
  const first = report.slots.at(0)
  if (!first?.update) throw new Error('an offer for an event carries its update')
  expect(first.start > ahead.start).toBe(true)
  expect(first.update.changes).toEqual([
    { type: 'events.move', moves: [{ uid: ahead.uid, start: first.start, end: first.end }] },
  ])
  const preview = previewUpdate(fixturePlan, first.update.changes, fixtureNow)
  expect(preview.problem).toBeNull()
  expect(preview.warnings.filter((w) => w.rule === 'overlap' || w.rule === 'day')).toEqual([])
})

test('time taken in the busy calendar is not offered', () => {
  const plain = freeTimeReport(fixturePlan, { minutes: 60, count: 1, hour: 10 }, fixtureNow, noBusy).slots.at(0)
  if (!plain) throw new Error('the fixture has free time')
  const blocks = [{ title: 'Call', s: parseLocal(plain.start), e: parseLocal(plain.end) }]
  const report = freeTimeReport(fixturePlan, { minutes: 60, count: 1, hour: 10 }, fixtureNow, { blocks, read: 'read' })
  expect(report.busy).toBe('read')
  expect(report.slots.at(0)?.start).not.toBe(plain.start)
})

test('when every week is over the budget, nothing is offered inside it and the first time is named as sooner', () => {
  const full: Plan = { ...fixturePlan, meta: { ...fixturePlan.meta, weeklyBudgetHours: 0 } }
  const report = freeTimeReport(full, { minutes: 60 }, fixtureNow, noBusy)
  expect(valid(report), JSON.stringify(valid.errors)).toBe(true)
  expect(report.slots).toEqual([])
  expect(report.sooner?.weekHours).toBeGreaterThan(0)
})

const ask = (query: FreeTimeQuery) => () => freeTimeReport(fixturePlan, query, fixtureNow, noBusy)

test('an event with no single time to move, or a query with neither a length nor an event, is refused', () => {
  const repeating = fixturePlan.events.find((e) => e.rrule)
  expect(ask({ uid: 'no-such-event' })).toThrow(PlanChangeError)
  if (repeating) expect(ask({ uid: repeating.uid })).toThrow(/repeats/)
  expect(ask({})).toThrow(/minutes/)
})
