import { expect, test } from 'vitest'

import { fixtureNow, fixturePlan, itemAt } from '../fixtures'
import { previewUpdate, reportPreview } from '../protocol/update'
import type { PlanChange } from './changes'
import { parseLocal } from './dates'
import { isSession } from './progress'
import { studyHoursOn } from './rules'

const upcoming = fixturePlan.events.filter((e) => isSession(e) && !e.done && parseLocal(e.start) > fixtureNow)
const first = itemAt(upcoming)
const second = itemAt(upcoming, 1)
const finished = itemAt(fixturePlan.events.filter((e) => e.done))

const move = (uid: string, start: string, end: string): PlanChange => ({
  type: 'event.patch',
  uid,
  patch: { start, end },
})
const rules = (changes: PlanChange[]) => previewUpdate(fixturePlan, changes).warnings.map((w) => w.rule)

test('a move that keeps every rule has no warnings', () => {
  expect(rules([move(first.uid, '2026-12-03T20:00', '2026-12-03T21:00')])).toEqual([])
})

test('a session on a holiday is flagged', () => {
  expect(rules([move(first.uid, '2026-12-25T20:00', '2026-12-25T21:00')])).toEqual(['holiday'])
})

test('a session on a weekend is flagged', () => {
  expect(rules([move(first.uid, '2026-12-06T20:00', '2026-12-06T21:00')])).toEqual(['weekend'])
})

test('a session on top of another busy event is flagged once per pair', () => {
  const warnings = previewUpdate(fixturePlan, [
    move(first.uid, second.start, second.end),
    move(second.uid, second.start, second.end),
  ]).warnings
  expect(warnings).toHaveLength(1)
  expect(warnings[0]).toMatchObject({ rule: 'overlap', event: { uid: first.uid }, other: { uid: second.uid } })
})

test('a session after the deadline of its course is flagged', () => {
  const cert = itemAt(upcoming.filter((e) => e.calendar === 'certs'))
  expect(rules([move(cert.uid, '2027-01-05T20:00', '2027-01-05T21:00')])).toEqual(['deadline'])
})

test('a planned finish is not a deadline: no rule check fails because of it, and no milestone is added for it', () => {
  const late = move(itemAt(upcoming.filter((e) => e.calendar === 'hfllm')).uid, '2026-12-03T20:00', '2026-12-03T21:00')
  const early: PlanChange = { type: 'calendar.finish', id: 'hfllm', day: '2026-12-01' }
  expect(rules([early, late])).toEqual([])
  const set = previewUpdate(fixturePlan, [early])
  expect(set.after.calendars.find((c) => c.id === 'hfllm')?.finish).toBe('2026-12-01')
  expect(set.diff.added).toEqual([])
  const course: PlanChange = {
    type: 'course.add',
    name: 'New course',
    color: '#0A7F5A',
    sessions: [
      { title: 'Intro', start: '2026-12-03T20:00', end: '2026-12-03T21:00', description: '', availability: 'busy' },
    ],
  }
  const added = previewUpdate(fixturePlan, [course]).after
  expect(added.calendars.find((c) => c.name === 'New course')?.finish).toBe('2026-12-03')
  expect(added.events.filter((e) => e.kind === 'milestone')).toEqual(
    fixturePlan.events.filter((e) => e.kind === 'milestone'),
  )
})

test('changing or removing a finished session is flagged', () => {
  expect(rules([{ type: 'event.patch', uid: finished.uid, patch: { title: 'Renamed' } }])).toEqual(['done'])
  expect(rules([{ type: 'event.remove', uid: finished.uid }])).toEqual(['done'])
})

test('logging how long a finished session took is not flagged; taking its done mark away is', () => {
  expect(rules([{ type: 'event.patch', uid: finished.uid, patch: { actual: 75 } }])).toEqual([])
  expect(rules([{ type: 'events.done', uids: [finished.uid], done: false }])).toEqual(['done'])
})

test('a rule the event already broke is not repeated when something else changes', () => {
  const onHoliday = previewUpdate(fixturePlan, [move(first.uid, '2026-12-25T20:00', '2026-12-25T21:00')]).after
  const renamed = previewUpdate(onHoliday, [{ type: 'event.patch', uid: first.uid, patch: { title: 'Renamed' } }])
  expect(renamed.warnings).toEqual([])
})

test('warnings reach a tool as words, and do not stop the update', () => {
  const report = reportPreview(previewUpdate(fixturePlan, [move(first.uid, '2026-12-25T20:00', '2026-12-25T21:00')]))
  expect(report.ok).toBe(true)
  expect(report.warnings).toEqual([
    { rule: 'holiday', uid: first.uid, message: `"${first.title}" (${first.uid}) falls on 2026-12-25, a holiday` },
  ])
})

test('a change that only marks a session done, logs its time or skips a repeat is shown as a change', () => {
  const repeat = itemAt(fixturePlan.events.filter((e) => e.rrule))
  const day = repeat.start.slice(0, 10)
  const { diff } = previewUpdate(fixturePlan, [
    { type: 'events.done', uids: [first.uid], done: true },
    { type: 'event.patch', uid: finished.uid, patch: { actual: 75 } },
    { type: 'event.patch', uid: repeat.uid, patch: { skip: [...(repeat.skip ?? []), day] } },
  ])
  expect(diff.changed.map((c) => c.after.uid).toSorted()).toEqual([first.uid, finished.uid, repeat.uid].toSorted())
})

test('a day past the limit is flagged once, with its hours', () => {
  const limited = { ...fixturePlan, meta: { ...fixturePlan.meta, dayLimit: 0.5 } }
  const warnings = previewUpdate(limited, [
    move(first.uid, '2026-12-03T19:00', '2026-12-03T20:00'),
    move(second.uid, '2026-12-03T20:00', '2026-12-03T21:00'),
  ]).warnings.filter((w) => w.rule === 'day')
  expect(warnings).toHaveLength(1)
  expect(warnings[0]).toMatchObject({ rule: 'day', limit: 0.5 })
  expect(rules([move(first.uid, '2026-12-03T20:00', '2026-12-03T21:00')])).not.toContain('day')
})

const quiet = { ...fixturePlan, events: [first] }
const night = { ...first, start: '2026-12-08T23:00', end: '2026-12-09T01:00' }

test('a session past midnight counts toward the day it starts on, not toward both', () => {
  const plan = { ...quiet, events: [night] }
  expect(studyHoursOn(plan, '2026-12-08')).toBe(2)
  expect(studyHoursOn(plan, '2026-12-09')).toBe(0)
})

const late = (holiday: string) => ({
  ...fixturePlan,
  meta: { ...fixturePlan.meta, holidays: [holiday], studyTime: [{ day: 2, from: '22:00', to: '02:00' }] },
})

test('after midnight, inside a study window that opened the evening before, a session is of that evening', () => {
  const warned = (holiday: string) =>
    previewUpdate(late(holiday), [move(first.uid, '2026-12-09T00:30', '2026-12-09T01:30')]).warnings.map((w) => w.rule)
  expect(warned('2026-12-09')).toEqual([])
  expect(warned('2026-12-08')).toEqual(['holiday'])
  expect(
    studyHoursOn({ ...late('2026-12-25'), events: [{ ...first, ...night, start: '2026-12-09T00:30' }] }, '2026-12-08'),
  ).toBe(0.5)
})
