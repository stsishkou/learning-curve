import { expect, test } from 'vitest'

import { DAY, HOUR, parseLocal, toLocalString } from '../core/dates'
import { freeSlots } from '../core/free-slot'
import type { Plan, PlanEvent } from '../core/types'
import { fixturePlan } from '../fixtures'
import { goodHours, hasVerdict, hourPreference } from './good-hours'

const session = (day: number, hour: number, done: boolean): PlanEvent => ({
  uid: `${day}-${hour}`,
  calendar: 'course',
  title: 'Course — Module',
  start: toLocalString(day + hour * HOUR),
  end: toLocalString(day + (hour + 1) * HOUR),
  description: '',
  kind: 'study',
  availability: 'busy',
  ...(done ? { done: true } : {}),
})

const mondays = [0, 7, 14, 21, 28, 35, 42, 49].map((n) => parseLocal('2026-11-02T00:00') + n * DAY)
/**
 * Eight weeks: every morning session done, the evening one done on Monday and Tuesday only, and a Saturday morning,
 * which no window keeps, always done.
 */
const history = mondays.flatMap((monday) => [
  ...[0, 1, 2, 3, 4].flatMap((d) => [session(monday + d * DAY, 9, true), session(monday + d * DAY, 20, d < 2)]),
  session(monday + 5 * DAY, 9, true),
])
const windows = [1, 2, 3, 4, 5].flatMap((day) => [
  { day, from: '09:00', to: '10:00' },
  { day, from: '20:00', to: '21:00' },
])
const base: Plan = {
  ...fixturePlan,
  meta: { ...fixturePlan.meta, holidays: [], weeklyBudgetHours: 40, studyTime: windows },
  events: history,
}
const now = parseLocal('2027-01-04T12:00')

test('where sessions hold and slip is read from the past, and the placer leans on it only when switched on (GH-count, GH-thin, GH-tie, GH-off)', () => {
  const hours = goodHours(base, now)
  expect(hours.sessions).toBe(88)
  // A day off is no evidence for or against an hour.
  expect(goodHours({ ...base, meta: { ...base.meta, holidays: ['2026-11-04'] } }, now).sessions).toBe(86)
  const morning = hours.parts.find((p) => p.part === 'morning')
  const evening = hours.parts.find((p) => p.part === 'evening')
  expect(morning).toMatchObject({ planned: 48, held: 48, undone: 0, verdict: 'good' })
  expect(evening).toMatchObject({ planned: 40, held: 16, undone: 24, verdict: 'weak' })
  // Eight sessions in a weekday's band are enough to call it: Wednesday evening slips, Saturday morning holds, and the
  // window in the first is offered a move toward the second, which keeps none.
  const call = (weekday: number, part: string) =>
    hours.cells.find((c) => c.weekday === weekday && c.part === part)?.verdict
  expect([call(3, 'evening'), call(6, 'morning'), call(1, 'evening')]).toEqual(['weak', 'good', 'good'])
  expect(hours.offer).toEqual({
    weak: { weekday: 3, part: 'evening', from: '20:00' },
    good: { weekday: 6, part: 'morning' },
  })
  expect(hasVerdict(hours)).toBe(true)
  expect(hasVerdict(goodHours({ ...base, events: history.slice(0, 12) }, now))).toBe(false)

  const ask = { from: parseLocal('2027-01-06T00:00'), length: HOUR, preferHour: 20 }
  const before = freeSlots(base, ask)
  expect(new Date(before.inside?.s ?? 0).getUTCHours()).toBe(20)

  expect(hourPreference(base, now)).toBeUndefined()
  expect(freeSlots(base, { ...ask, hours: hourPreference(base, now) })).toEqual(before)

  const on: Plan = { ...base, meta: { ...base.meta, goodHours: true } }
  const answer = freeSlots(on, { ...ask, hours: hourPreference(on, now) })
  expect(new Date(answer.inside?.s ?? 0).getUTCHours()).toBe(9)
  // Still the nearest day: only the hour within it moved.
  expect(answer.inside && toLocalString(answer.inside.s).slice(0, 10)).toBe('2027-01-06')
})
