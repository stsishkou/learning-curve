import { describe, expect, test } from 'vitest'

import { addDays } from '../core/dates'
import { WORK_DAYS, defaultStudyHours, windowsOn } from '../core/study-time'
import type { Plan, PlanEvent } from '../core/types'
import { fixturePlan } from '../fixtures'
import { coursesOf, currentRhythm, movingSessions, nearestRhythm, parseRebalanceRequest } from './request'

const event = (calendar: string, start: string, end: string, extra: Partial<PlanEvent> = {}): PlanEvent => ({
  uid: `${calendar}-${start}`,
  calendar,
  title: `${calendar} ${start}`,
  start,
  end,
  description: '',
  kind: 'study',
  availability: 'busy',
  ...extra,
})

const plan = (events: PlanEvent[], holidays: string[] = []): Plan => ({
  meta: {
    title: 'Test',
    version: 1,
    timezone: 'Europe/Minsk',
    generated: '2026-11-22',
    weeklyBudgetHours: 12,
    holidays,
    planEnd: '2027-12-31',
  },
  calendars: [
    { id: 'c', name: 'Course', color: '#2F5BEA', isNew: false },
    { id: 'o', name: 'Other', color: '#0A7F5A', isNew: false },
  ],
  events,
})

const valid = {
  calendar: 'c',
  from: '2026-12-07',
  target: { mode: 'rhythm', perDay: 1 },
  overBudget: false,
  windows: windowsOn(WORK_DAYS, { from: '11:00', to: '14:00' }),
}
const withMilestone = plan([event('c', '2027-01-15T00:00', '2027-01-15T00:00', { kind: 'milestone', allDay: true })])

const refuse =
  (overrides: object, on: Plan = plan([])) =>
  () =>
    parseRebalanceRequest({ ...valid, ...overrides }, on)

const limited = (dayLimit: number) => ({ ...fixturePlan, meta: { ...fixturePlan.meta, dayLimit } })

describe('defaultStudyHours', () => {
  test('is the smallest window that holds nine of ten open weekday sessions', () => {
    expect(defaultStudyHours(fixturePlan)).toEqual({ from: '11:00', to: '14:00' })
  })

  test('ends once it holds the day limit, and a limit longer than the window leaves it', () => {
    expect(defaultStudyHours(limited(2))).toEqual({ from: '11:00', to: '13:00' })
    expect(defaultStudyHours(limited(5))).toEqual({ from: '11:00', to: '14:00' })
  })

  test('is not stretched by a couple of sessions put late in the evening by hand', () => {
    const late = [
      event('certs', '2026-12-03T21:00', '2026-12-03T22:00'),
      event('certs', '2026-12-03T22:00', '2026-12-03T23:00'),
    ]
    expect(defaultStudyHours({ ...fixturePlan, events: [...fixturePlan.events, ...late] })).toEqual({
      from: '11:00',
      to: '14:00',
    })
  })

  test('runs past midnight when the sessions do, and a day limit ends it after that many hours', () => {
    const nights = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'].map((day) =>
      event('night', `${day}T23:00`, `${addDays(day, 1)}T01:00`),
    )
    const owl = { ...fixturePlan, events: nights }
    expect(defaultStudyHours(owl)).toEqual({ from: '23:00', to: '01:00' })
    expect(defaultStudyHours({ ...owl, meta: { ...owl.meta, dayLimit: 1.5 } })).toEqual({ from: '23:00', to: '00:30' })
  })
})

describe('parseRebalanceRequest', () => {
  test('reads a request', () => {
    expect(parseRebalanceRequest(valid, plan([]))).toEqual({ ...valid, deadline: undefined })
  })

  test('takes the default study hours when none are given', () => {
    const { windows: _windows, ...rest } = valid
    expect(parseRebalanceRequest({ ...rest, calendar: 'certs' }, fixturePlan).windows).toEqual(
      windowsOn(WORK_DAYS, { from: '11:00', to: '14:00' }),
    )
  })

  test('takes a third of a session a day as it comes back from JSON', () => {
    const target: unknown = JSON.parse('{"mode":"rhythm","perDay":0.3333333333333333}')
    const third = { ...valid, target }
    expect(parseRebalanceRequest(third, plan([])).target).toEqual({ mode: 'rhythm', perDay: 1 / 3 })
  })

  test('refuses an unknown calendar', () => {
    expect(refuse({ calendar: 'nope' })).toThrow('Unknown calendar "nope"')
  })

  test('refuses a day that is not a day', () => {
    expect(refuse({ from: '2026-13-01' })).toThrow('from must look like 2026-11-23')
    expect(refuse({ deadline: '15 Jan' })).toThrow('deadline must look like 2026-11-23')
  })

  test('refuses a rhythm that is not offered', () => {
    expect(refuse({ target: { mode: 'rhythm', perDay: 0.7 } })).toThrow(
      'The rhythm must be one of 1/3, 1/2, 1, 3/2, 2, 3 sessions a day',
    )
  })

  test('refuses the deadline mode when neither the request nor the calendar has a deadline', () => {
    expect(refuse({ target: { mode: 'deadline' } })).toThrow('needs a deadline')
    expect(parseRebalanceRequest({ ...valid, target: { mode: 'deadline' } }, withMilestone).target).toEqual({
      mode: 'deadline',
    })
  })

  test('refuses a deadline on or before the first day', () => {
    expect(refuse({ target: { mode: 'deadline' }, deadline: '2026-12-07' })).toThrow(
      'The deadline must come after the first day',
    )
    expect(refuse({ target: { mode: 'deadline' }, from: '2027-01-15' }, withMilestone)).toThrow(
      'The deadline must come after the first day',
    )
  })

  test('refuses study hours that end where they start, or off the half hour', () => {
    const { windows: _windows, ...rest } = valid
    const hours = (from: string, to: string) => () => parseRebalanceRequest({ ...rest, hours: { from, to } }, plan([]))
    expect(hours('14:00', '14:00')).toThrow('The study hours must end after they start')
    expect(hours('11:15', '14:00')).toThrow('Study hours must look like 11:00 or 11:30')
    expect(refuse({ windows: windowsOn([1, 1], { from: '11:00', to: '14:00' }) })).toThrow(/gap between two/)
  })

  test("a named day keeps every window the plan has on it, and one set of hours replaces a day's windows", () => {
    const { windows: _windows, ...rest } = valid
    const split = [
      { day: 1, from: '07:00', to: '08:00' },
      { day: 1, from: '19:00', to: '22:00' },
      { day: 3, from: '12:30', to: '13:30' },
    ]
    const own = { ...plan([]), meta: { ...plan([]).meta, studyTime: split } }
    expect(parseRebalanceRequest(rest, own).windows).toEqual(split)
    expect(parseRebalanceRequest({ ...rest, days: [1, 6] }, own).windows).toEqual([
      ...split.slice(0, 2),
      { day: 6, from: '10:00', to: '18:00' },
    ])
    expect(parseRebalanceRequest({ ...rest, hours: { from: '08:00', to: '09:00' } }, own).windows).toEqual(
      windowsOn([1, 3], { from: '08:00', to: '09:00' }),
    )
  })

  test('hours that end before they start run past midnight; hours that end where they start are refused', () => {
    const { windows: _windows, ...rest } = valid
    const own = {
      ...plan([]),
      meta: { ...plan([]).meta, studyTime: windowsOn([1, 3], { from: '19:00', to: '22:00' }) },
    }
    expect(parseRebalanceRequest({ ...rest, hours: { from: '22:00', to: '01:00' } }, own).windows).toEqual(
      windowsOn([1, 3], { from: '22:00', to: '01:00' }),
    )
    expect(() => parseRebalanceRequest({ ...rest, hours: { from: '22:00', to: '22:00' } }, own)).toThrow(/hours/)
  })

  test('keeps to the study time of the plan, on other days or at other hours when the request names them', () => {
    const { windows: _windows, ...rest } = valid
    const evenings = [
      { day: 1, from: '19:00', to: '22:00' },
      { day: 3, from: '18:00', to: '21:00' },
    ]
    const own = { ...plan([]), meta: { ...plan([]).meta, studyTime: evenings } }
    expect(parseRebalanceRequest(rest, own).windows).toEqual(evenings)
    expect(parseRebalanceRequest({ ...rest, days: [1, 6] }, own).windows).toEqual([
      { day: 1, from: '19:00', to: '22:00' },
      { day: 6, from: '10:00', to: '18:00' },
    ])
    expect(parseRebalanceRequest({ ...rest, hours: { from: '08:00', to: '09:00' } }, own).windows).toEqual(
      windowsOn([1, 3], { from: '08:00', to: '09:00' }),
    )
    expect(() => parseRebalanceRequest({ ...rest, days: [7] }, own)).toThrow(/days must list weekdays/)
  })

  test("sessions go into the study hours when the hours are the person's: the plan's own, or named for this once", () => {
    const { windows, ...rest } = valid
    const guessed = plan([])
    const own = { ...guessed, meta: { ...guessed.meta, studyTime: windows } }
    expect(parseRebalanceRequest(rest, guessed).intoHours).toBeUndefined()
    expect(parseRebalanceRequest(valid, guessed).intoHours).toBeUndefined()
    expect(parseRebalanceRequest(rest, own).intoHours).toBe(true)
    expect(parseRebalanceRequest({ ...rest, days: [1, 2] }, guessed).intoHours).toBe(true)
    expect(parseRebalanceRequest({ ...rest, hours: { from: '15:00', to: '18:00' } }, guessed).intoHours).toBe(true)
    expect(parseRebalanceRequest({ ...valid, intoHours: true }, guessed).intoHours).toBe(true)
    expect(parseRebalanceRequest({ ...rest, intoHours: false }, own).intoHours).toBeUndefined()
  })
})

describe('several courses', () => {
  const both = plan([event('o', '2027-01-20T00:00', '2027-01-20T00:00', { kind: 'milestone', allDay: true })])

  test('takes the courses after the first in order of priority, each with its own target and deadline', () => {
    const request = parseRebalanceRequest({ ...valid, also: [{ calendar: 'o', target: { mode: 'deadline' } }] }, both)
    expect(coursesOf(request)).toEqual([
      { calendar: 'c', target: { mode: 'rhythm', perDay: 1 }, deadline: undefined },
      { calendar: 'o', target: { mode: 'deadline' }, deadline: undefined },
    ])
    const typed = parseRebalanceRequest(
      { ...valid, also: [{ calendar: 'o', target: { mode: 'rhythm', perDay: 0.5 }, deadline: '2027-02-01' }] },
      both,
    )
    expect(typed.also).toEqual([{ calendar: 'o', target: { mode: 'rhythm', perDay: 0.5 }, deadline: '2027-02-01' }])
  })

  test('one course is the request alone', () => {
    expect(coursesOf(parseRebalanceRequest(valid, both))).toEqual([
      { calendar: 'c', target: { mode: 'rhythm', perDay: 1 }, deadline: undefined },
    ])
    expect(parseRebalanceRequest({ ...valid, also: [] }, both).also).toBeUndefined()
  })

  test('refuses a course named twice, an unknown one, or one aiming at a deadline it does not have', () => {
    expect(refuse({ also: [{ calendar: 'c', target: { mode: 'deadline' } }] }, withMilestone)).toThrow(
      'Each course can be named once',
    )
    expect(refuse({ also: [{ calendar: 'nope', target: { mode: 'rhythm', perDay: 1 } }] })).toThrow(
      'Unknown calendar "nope"',
    )
    expect(refuse({ also: [{ calendar: 'o', target: { mode: 'deadline' } }] })).toThrow('The deadline mode needs')
    expect(
      refuse({ also: [{ calendar: 'o', target: { mode: 'rhythm', perDay: 1 }, deadline: '2026-12-01' }] }),
    ).toThrow('The deadline must come after the first day')
    expect(refuse({ also: 'o' })).toThrow('also must list courses')
  })
})

describe('movingSessions', () => {
  test('are the open sessions of the calendar from the first day on, by start', () => {
    const later = event('c', '2026-12-09T11:00', '2026-12-09T12:00')
    const first = event('c', '2026-12-07T11:00', '2026-12-07T12:00')
    const events = [
      later,
      first,
      event('c', '2026-12-04T11:00', '2026-12-04T12:00'),
      event('c', '2026-12-08T11:00', '2026-12-08T12:00', { done: true }),
      event('c', '2026-12-08T13:00', '2026-12-08T13:30', { kind: 'review' }),
      event('o', '2026-12-08T11:00', '2026-12-08T12:00'),
    ]
    const moving = movingSessions(plan(events), parseRebalanceRequest(valid, plan(events)))
    expect(moving.map((e) => e.uid)).toEqual([first.uid, later.uid])
  })
})

/** A session of `c` of 45 minutes */
const at = (day: string, hour: string, extra: Partial<PlanEvent> = {}) =>
  event('c', `${day}T${hour}`, `${day}T${hour.slice(0, 2)}:45`, extra)

describe('currentRhythm', () => {
  // Monday 7 to Friday 11 December, the Wednesday a holiday: six open sessions on four study days.
  const week = [
    at('2026-12-07', '11:00'),
    at('2026-12-07', '12:00'),
    at('2026-12-08', '11:00'),
    at('2026-12-10', '11:00'),
    at('2026-12-10', '12:00'),
    at('2026-12-11', '11:00'),
  ]

  test('the open sessions per study day from the first to the last; holidays and weekends it does not use are not', () => {
    expect(currentRhythm(plan([...week, at('2026-12-04', '11:00')], ['2026-12-09']), 'c', '2026-12-07')).toBe(1.5)
  })

  test('done sessions and reviews do not count, and nothing is known of fewer than two sessions', () => {
    const done = week.map((e, i) => (i > 0 ? { ...e, done: true } : e))
    expect(currentRhythm(plan(done), 'c', '2026-12-07')).toBeNull()
    expect(currentRhythm(plan([...week, at('2026-12-11', '13:00', { kind: 'review' })]), 'c', '2026-12-07')).toBe(1.2)
  })

  test('the rhythm the dialog offers that comes nearest, by ratio', () => {
    expect(nearestRhythm(1.36)).toBe(1.5)
    expect(nearestRhythm(0.7)).toBe(0.5)
    expect(nearestRhythm(0.75)).toBe(1)
    expect(nearestRhythm(9)).toBe(3)
  })
})
