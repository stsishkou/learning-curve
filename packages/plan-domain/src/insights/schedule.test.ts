import { expect, test } from 'vitest'

import { parseLocal } from '../core/dates'
import type { Plan, PlanCalendar, PlanEvent } from '../core/types'
import { fixturePlan } from '../fixtures'
import { courseTarget, forecastGap, gapTo, scheduleStatus } from './schedule'

// Thursday noon: the sessions of Monday to Wednesday are over, Friday's is ahead.
const now = parseLocal('2026-12-10T12:00')

const session = (day: string, extra: Partial<PlanEvent> = {}): PlanEvent => ({
  uid: `s-${day}`,
  calendar: 'c',
  title: 'Тема',
  start: `${day}T19:00`,
  end: `${day}T20:00`,
  description: '',
  kind: 'study',
  availability: 'busy',
  ...extra,
})
const done = (day: string, extra: Partial<PlanEvent> = {}) => session(day, { done: true, ...extra })
const deadline = (day: string): PlanEvent => ({
  ...session(day),
  uid: `d-${day}`,
  title: 'Дедлайн',
  start: `${day}T00:00`,
  end: `${day}T00:00`,
  kind: 'milestone',
  availability: 'free',
})
const planOf = (events: PlanEvent[], calendar: Partial<PlanCalendar> = {}): Plan => ({
  ...fixturePlan,
  calendars: [{ id: 'c', name: 'Курс', color: '#336699', isNew: false, ...calendar }],
  events,
})

test('сделано к плану in hours is the earned hours less the hours due, a skipped session as owed', () => {
  const plan = planOf([
    done('2026-12-07'),
    done('2026-12-08', { skipped: true }),
    session('2026-12-09'),
    session('2026-12-11'),
  ])
  expect(scheduleStatus(plan, now, 'c').hours).toBe(-2)
})

test('behind, сделано к плану counts back to the first session the earned hours do not cover', () => {
  expect(scheduleStatus(planOf([done('2026-12-07'), done('2026-12-08'), session('2026-12-09')]), now, 'c').days).toBe(
    -1,
  )
  // One hour earned of three due: the plan expected that hour by Monday, so the work stands where Tuesday began.
  const behind = planOf([session('2026-12-07'), done('2026-12-08'), session('2026-12-09'), session('2026-12-11')])
  expect(scheduleStatus(behind, now, 'c').days).toBe(-2)
})

test('ahead, сделано к плану counts on to the last session the earned hours cover', () => {
  const ahead = planOf([
    done('2026-12-07'),
    done('2026-12-08'),
    done('2026-12-09'),
    done('2026-12-11'),
    session('2026-12-12'),
  ])
  expect(scheduleStatus(ahead, now, 'c').days).toBe(1)
  // Half an hour ahead does not reach Friday's hour: no day is gained yet.
  const half = planOf([
    done('2026-12-07'),
    done('2026-12-08'),
    done('2026-12-09'),
    session('2026-12-11'),
    done('2026-12-13', { end: '2026-12-13T19:30' }),
  ])
  expect(scheduleStatus(half, now, 'c')).toMatchObject({ hours: 0.5, days: 0 })
})

test('on plan between two sessions, сделано к плану is 0', () => {
  const even = planOf([done('2026-12-07'), done('2026-12-08'), done('2026-12-09'), session('2026-12-11')])
  expect(scheduleStatus(even, now, 'c')).toMatchObject({ hours: 0, days: 0 })
})

test('the target is the deadline, else the planned finish', () => {
  const sessions = [done('2026-12-07'), session('2026-12-18')]
  expect(courseTarget(planOf([...sessions, deadline('2026-12-20')], { finish: '2026-12-31' }), 'c')).toEqual({
    kind: 'deadline',
    day: '2026-12-20',
  })
  expect(courseTarget(planOf(sessions, { finish: '2026-12-31' }), 'c')).toEqual({ kind: 'planned', day: '2026-12-31' })
  expect(courseTarget(planOf(sessions), 'c')).toBeNull()
})

test('план к цели counts from the plan finish to the last allowed day of the target', () => {
  const sessions = [done('2026-12-07'), session('2026-12-18'), session('2026-12-19', { skipped: true })]
  expect(scheduleStatus(planOf([...sessions, deadline('2026-12-22')]), now, 'c')).toMatchObject({
    finish: '2026-12-18',
    planGap: 3,
  })
  expect(scheduleStatus(planOf(sessions, { finish: '2026-12-16' }), now, 'c').planGap).toBe(-2)
  expect(scheduleStatus(planOf(sessions), now, 'c').planGap).toBeNull()
  expect(scheduleStatus(planOf([deadline('2026-12-22')]), now, 'c')).toMatchObject({ finish: null, planGap: null })
})

test('a session on the deadline day is a day late, one on the planned finish is on time', () => {
  expect(gapTo({ kind: 'deadline', day: '2026-12-20' }, '2026-12-20')).toBe(-1)
  expect(gapTo({ kind: 'deadline', day: '2026-12-20' }, '2026-12-19')).toBe(0)
  expect(gapTo({ kind: 'planned', day: '2026-12-20' }, '2026-12-20')).toBe(0)
  expect(gapTo({ kind: 'planned', day: '2026-12-20' }, '2026-12-21')).toBe(-1)
})

test('прогноз к цели measures the forecast against the target, else against the plan finish', () => {
  const sessions = [done('2026-12-07'), session('2026-12-18')]
  expect(forecastGap(scheduleStatus(planOf([...sessions, deadline('2026-12-20')]), now, 'c'), '2026-12-22')).toBe(-3)
  expect(forecastGap(scheduleStatus(planOf(sessions), now, 'c'), '2026-12-22')).toBe(-4)
  expect(forecastGap(scheduleStatus(planOf(sessions), now, 'c'), '2026-12-15')).toBe(3)
  expect(forecastGap(scheduleStatus(planOf([]), now, 'c'), '2026-12-15')).toBeNull()
})

test('the whole plan has no target and counts the sessions of every course', () => {
  const plan: Plan = {
    ...planOf([done('2026-12-07'), session('2026-12-09'), deadline('2026-12-20')]),
    events: [
      done('2026-12-07'),
      session('2026-12-09'),
      deadline('2026-12-20'),
      { ...session('2026-12-08'), uid: 'other', calendar: 'o' },
    ],
  }
  expect(scheduleStatus(plan, now)).toMatchObject({ hours: -2, days: -2, finish: '2026-12-09', target: null })
})
