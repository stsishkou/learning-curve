import { expect, test } from 'vitest'

import { parseLocal, ymd } from '../core/dates'
import { shownPlan } from '../core/edits'
import type { Plan, PlanEvent } from '../core/types'
import { fixtureNow, fixturePlan } from '../fixtures'
import { paceForecast } from './forecast'
import { PROGRESS_DAYS, studyProgress } from './progress'
import { studyStreak, weekStreak } from './streak'

const NOW = parseLocal('2026-12-02T18:00')

const event = (uid: string, start: string, end: string, more: Partial<PlanEvent> = {}): PlanEvent => ({
  uid,
  calendar: 'course',
  title: uid,
  start,
  end,
  description: '',
  kind: 'study',
  availability: 'busy',
  ...more,
})

const plan = (events: PlanEvent[], meta: Partial<Plan['meta']> = {}): Plan => ({
  meta: {
    title: 'Plan',
    version: 1,
    timezone: 'Europe/Minsk',
    generated: '2026-11-01T00:00',
    weeklyBudgetHours: 12,
    holidays: [],
    planEnd: '2026-12-31',
    ...meta,
  },
  calendars: [
    { id: 'course', name: 'Course', color: '#112233', isNew: false },
    { id: 'parked', name: 'Parked', color: '#445566', isNew: false, hidden: true },
  ],
  events,
})

test('today counts what is planned, what is done, the time spent and the work taken ahead', () => {
  const { today } = studyProgress(
    plan([
      event('own', '2026-12-02T14:00', '2026-12-02T15:00', { done: true, actual: 45 }),
      event('ahead', '2026-12-02T16:00', '2026-12-02T17:00', { done: true, pulled: '2026-12-03' }),
      event('open', '2026-12-02T19:00', '2026-12-02T20:30'),
      event('skipped', '2026-12-02T09:00', '2026-12-02T10:00', { done: true, skipped: true }),
      event('gym', '2026-12-02T20:00', '2026-12-02T21:00', { kind: 'personal' }),
      event('hidden', '2026-12-02T10:00', '2026-12-02T11:00', { calendar: 'parked' }),
    ]),
    NOW,
  )
  expect(today).toEqual({ planned: 270, done: 120, spent: 105, pulled: 60 })
})

test('the days are the last two weeks with today last, and the week runs from Monday', () => {
  const progress = studyProgress(
    plan([
      event('monday', '2026-11-30T14:00', '2026-11-30T15:00', { done: true }),
      event('sunday before', '2026-11-29T14:00', '2026-11-29T15:00', { done: true }),
      event('friday', '2026-12-04T14:00', '2026-12-04T16:00'),
      event('long ago', '2026-11-01T14:00', '2026-11-01T15:00', { done: true }),
    ]),
    NOW,
  )
  expect(progress.days).toHaveLength(PROGRESS_DAYS)
  expect(progress.days.at(0)?.day).toBe('2026-11-19')
  expect(progress.days.at(-1)).toEqual({ day: '2026-12-02', planned: 0, done: 0, pulled: 0 })
  expect(progress.days.find((d) => d.day === '2026-11-30')).toEqual({
    day: '2026-11-30',
    planned: 60,
    done: 60,
    pulled: 0,
  })
  expect(progress.week).toEqual({ planned: 180, done: 60, budget: 720 })
})

test('the day limit is in minutes, and no pace is given until enough sessions are logged', () => {
  const few = studyProgress(plan([event('a', '2026-12-01T14:00', '2026-12-01T15:00', { done: true, actual: 30 })]), NOW)
  expect(few.dayLimit).toBeNull()
  expect(few.pace).toBeNull()
  expect(studyProgress(plan([], { dayLimit: 2.5 }), NOW).dayLimit).toBe(150)
})

test('with nothing left there is no day to finish on', () => {
  expect(studyProgress(plan([]), NOW)).toMatchObject({ planned: null, finish: null, streak: 0 })
})

test('the fixture plan has a day to finish on and a run of study days', () => {
  const progress = studyProgress(fixturePlan, fixtureNow)
  expect(progress.planned).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  expect(progress.finish).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  expect(progress.streak).toBeGreaterThan(0)
})

test('the progress carries the run of weeks as the streak counts it (REW-mac-weeks)', () => {
  const progress = studyProgress(fixturePlan, fixtureNow)
  expect(progress.weeks).toBe(weekStreak(fixturePlan, fixtureNow).current)
  expect(progress.weeks).toBeGreaterThan(0)
  expect(studyProgress(plan([]), NOW).weeks).toBe(0)
})

test('the run of weeks leaves out hidden calendars, as Progress shows it (REW-mac-weeks)', () => {
  // Each week does its 2 h of «course» and leaves the 4 h of the hidden «parked» open.
  const weeks = ['2026-11-16', '2026-11-23', '2026-11-30'].flatMap((monday) => [
    event(`c${monday}`, `${monday}T10:00`, `${monday}T12:00`, { done: true }),
    event(`p${monday}`, `${monday}T13:00`, `${monday}T17:00`, { calendar: 'parked' }),
  ])
  const progress = studyProgress(plan(weeks), NOW)
  expect(progress.weeks).toBe(weekStreak(shownPlan(plan(weeks)), NOW).current)
  expect(progress.weeks).toBe(3)
})

test('the forecast and the run of study days leave out hidden calendars too, as Progress shows it', () => {
  // «course» was studied on 1 and 2 December and ends on the 3rd; the hidden «parked» was studied on 30 November
  // and goes on to the 19th.
  const whole = plan([
    event('c1', '2026-12-01T10:00', '2026-12-01T11:00', { done: true }),
    event('c2', '2026-12-02T10:00', '2026-12-02T11:00', { done: true }),
    event('c3', '2026-12-03T10:00', '2026-12-03T11:00'),
    event('p0', '2026-11-30T10:00', '2026-11-30T11:00', { calendar: 'parked', done: true }),
    ...Array.from({ length: 10 }, (_, i) =>
      event(`p${i + 1}`, `2026-12-${10 + i}T10:00`, `2026-12-${10 + i}T11:00`, { calendar: 'parked' }),
    ),
  ])
  const shown = shownPlan(whole)
  const progress = studyProgress(whole, NOW)
  const forecast = paceForecast(shown, NOW)
  expect(progress.streak).toBe(studyStreak(shown, NOW).current)
  expect(progress.planned).toBe(forecast.planned === null ? null : ymd(forecast.planned))
  expect(progress.finish).toBe(forecast.finish === null ? null : ymd(forecast.finish))
  // Counted on the whole plan, the hidden course would show in both.
  expect(studyStreak(whole, NOW).current).not.toBe(progress.streak)
  expect(paceForecast(whole, NOW).planned).not.toBe(forecast.planned)
})

test("the progress carries the share of its work a week ahead does, once it is the worked weeks' (SC-forecast-week-reported)", () => {
  const days = ['02', '09', '16', '23'].flatMap((monday) =>
    [0, 1, 2, 3, 4].map((i) => `2026-11-${String(Number(monday) + i).padStart(2, '0')}`),
  )
  const sessions = days.map((day, i) =>
    event(
      `s${i}`,
      `${day}T14:00`,
      `${day}T16:00`,
      i % 5 < 3 ? { done: true, actual: 120 } : { done: true, skipped: true },
    ),
  )
  const ahead = event('next', '2026-12-03T14:00', '2026-12-03T16:00')
  expect(studyProgress(plan([...sessions, ahead]), NOW).weekShare).toBe(0.6)
  expect(studyProgress(plan([...sessions.slice(5), ahead]), NOW).weekShare).toBeNull()
})
