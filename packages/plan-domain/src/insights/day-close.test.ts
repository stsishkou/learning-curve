import { expect, test } from 'vitest'

import { DAY, HOUR, parseLocal, toLocalString } from '../core/dates'
import type { Plan, PlanEvent } from '../core/types'
import { fixturePlan } from '../fixtures'
import { dayClose } from './day-close'

// Wednesday 16 Dec 2026; the week starts on Monday 14 Dec.
const WED = parseLocal('2026-12-16T00:00')

const session = (uid: string, start: number, extra: Partial<PlanEvent> = {}): PlanEvent => ({
  uid,
  calendar: 'c',
  title: `Тема ${uid}`,
  start: toLocalString(start),
  end: toLocalString(start + HOUR),
  description: '',
  kind: 'study',
  availability: 'busy',
  ...extra,
})
const planOf = (events: PlanEvent[]): Plan => ({
  meta: { ...fixturePlan.meta, weeklyBudgetHours: 12, holidays: [] },
  calendars: [{ id: 'c', name: 'Курс', color: '#336699', isNew: false }],
  events,
})
const DONE = { done: true } as const
const SKIPPED = { done: true, skipped: true } as const

test('the close waits for the answer to the day’s last session, not for the clock (REW-close-when)', () => {
  const events = [session('a', WED + 12 * HOUR, DONE), session('b', WED + 13 * HOUR)]
  expect(dayClose(planOf(events), WED + 23 * HOUR)).toBeNull()
  expect(dayClose(planOf([]), WED + 23 * HOUR)).toBeNull()
})

test('with the last session answered, the close counts the sessions left without an answer (REW-close-says)', () => {
  const events = [session('a', WED + 12 * HOUR), session('b', WED + 13 * HOUR, DONE)]
  expect(dayClose(planOf(events), WED + 14 * HOUR)).toMatchObject({
    day: WED,
    sessions: 2,
    done: 1,
    skipped: 0,
    open: 1,
    hours: 1,
  })
})

test('a day with every session answered is closed: done, skipped and their hours (REW-close-says)', () => {
  const events = [session('a', WED + 12 * HOUR, DONE), session('b', WED + 13 * HOUR, SKIPPED)]
  expect(dayClose(planOf(events), WED + 13 * HOUR + 10 * 60_000)).toMatchObject({
    sessions: 2,
    done: 1,
    skipped: 1,
    open: 0,
    hours: 1,
  })
})

test('the close names tomorrow’s open sessions and the first of them (REW-close-tomorrow)', () => {
  const events = [
    session('a', WED + 12 * HOUR, DONE),
    session('t2', WED + DAY + 13 * HOUR),
    session('t1', WED + DAY + 11 * HOUR),
    session('ahead', WED + DAY + 15 * HOUR, DONE),
  ]
  const close = dayClose(planOf(events), WED + 20 * HOUR)
  expect(close?.tomorrow).toEqual({
    sessions: 2,
    hours: 2,
    first: { start: WED + DAY + 11 * HOUR, title: 'Тема t1', calendar: 'c' },
  })
  expect(close?.next).toBeNull()
})

test('without a session tomorrow, the close names the next one; with none ahead, nothing (REW-close-tomorrow)', () => {
  const today = session('a', WED + 12 * HOUR, DONE)
  const later = dayClose(planOf([today, session('mon', WED + 5 * DAY + 11 * HOUR)]), WED + 20 * HOUR)
  expect(later).toMatchObject({ tomorrow: null, next: { start: WED + 5 * DAY + 11 * HOUR, title: 'Тема mon' } })
  expect(dayClose(planOf([today]), WED + 20 * HOUR)).toMatchObject({ tomorrow: null, next: null })
})

test('the close says the week counts only on the day today’s work made it count (REW-close-week)', () => {
  // The week plans 6 h: its bar is 3 h. Monday and Tuesday did 2 h.
  const week = [
    session('mon', WED - 2 * DAY + 12 * HOUR, DONE),
    session('tue', WED - DAY + 12 * HOUR, DONE),
    session('fri1', WED + 2 * DAY + 12 * HOUR),
    session('fri2', WED + 2 * DAY + 13 * HOUR),
    session('fri3', WED + 2 * DAY + 14 * HOUR),
  ]
  const today = session('wed', WED + 12 * HOUR, DONE)
  expect(dayClose(planOf([...week, today]), WED + 20 * HOUR)?.weekMet).toBe(true)
  // With 8 h planned the bar is 4 h, and Wednesday's work already reached it: Thursday's adds nothing new.
  const thursday = [session('tue2', WED - DAY + 14 * HOUR, DONE), session('thu', WED + DAY + 12 * HOUR, DONE)]
  expect(dayClose(planOf([...week, today, ...thursday]), WED + DAY + 20 * HOUR)?.weekMet).toBe(false)
  const skipped = session('wed', WED + 12 * HOUR, SKIPPED)
  expect(dayClose(planOf([...week, skipped]), WED + 20 * HOUR)?.weekMet).toBe(false)
})

test('after midnight the close is still the evening’s: a 23:24 session ticked at 00:47 closes its day (REW-close-when)', () => {
  const events = [
    session('a', WED + 12 * HOUR, DONE),
    session('late', WED + 23 * HOUR + 24 * 60_000, { ...DONE, end: toLocalString(WED + DAY + 24 * 60_000) }),
    session('thu', WED + DAY + 12 * HOUR),
  ]
  const close = dayClose(planOf(events), WED + DAY + 47 * 60_000)
  expect(close).toMatchObject({ day: WED, sessions: 2, done: 2, open: 0 })
  expect(close?.tomorrow?.first.title).toBe('Тема thu')
  // In the morning the new day has begun, and its session is not answered yet.
  expect(dayClose(planOf(events), WED + DAY + 9 * HOUR)).toBeNull()
})

test('a session after midnight inside a window that crosses it is of the evening before (REW-close-when)', () => {
  const night = [{ day: 3, from: '21:00', to: '06:00' }]
  const events = [session('a', WED + 22 * HOUR, DONE), session('b', WED + DAY + 5 * HOUR, DONE)]
  const plan = { ...planOf(events), meta: { ...planOf(events).meta, studyTime: night } }
  expect(dayClose(plan, WED + DAY + 5 * HOUR + 45 * 60_000)).toMatchObject({ day: WED, sessions: 2, done: 2 })
})

test('a session ticked early closes nothing while an unanswered one of the day is still ahead (REW-close-when)', () => {
  const events = [session('a', WED + 13 * HOUR), session('b', WED + 15 * HOUR), session('c', WED + 18 * HOUR, DONE)]
  expect(dayClose(planOf(events), WED + 10 * HOUR)).toBeNull()
  expect(dayClose(planOf(events), WED + 15 * HOUR + 30 * 60_000)).toBeNull()
  // Once both are over, the close counts them as without an answer.
  expect(dayClose(planOf(events), WED + 16 * HOUR + 30 * 60_000)).toMatchObject({ done: 1, open: 2 })
})
