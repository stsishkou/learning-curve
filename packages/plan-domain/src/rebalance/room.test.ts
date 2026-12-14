import { describe, expect, test } from 'vitest'

import type { BusyBlock } from '../core/busy'
import { parseLocal, weekday } from '../core/dates'
import { WORK_DAYS, windowsOn } from '../core/study-time'
import type { Plan, PlanEvent } from '../core/types'
import { movingSessions } from './request'
import { roomOf } from './room'
import type { RebalanceRequest } from './types'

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

const gym = event('personal', '2026-11-23T08:30', '2026-11-23T10:30', {
  kind: 'personal',
  rrule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR',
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
    { id: 'personal', name: 'Personal', color: '#888888', isNew: false },
  ],
  events: [gym, ...events],
})

const request = (overrides: Partial<RebalanceRequest> = {}): RebalanceRequest => ({
  calendar: 'c',
  from: '2026-12-07',
  target: { mode: 'rhythm', perDay: 1 },
  overBudget: false,
  windows: windowsOn(WORK_DAYS, { from: '11:00', to: '14:00' }),
  ...overrides,
})

/** The room of the calendar `c` in `on`, from Monday 2026-12-07 before the day starts */
const room = (on: Plan, overrides: Partial<RebalanceRequest> = {}, busy: BusyBlock[] = [], now = 0) => {
  const asked = request(overrides)
  return roomOf(on, asked, movingSessions(on, asked), now || parseLocal('2026-12-07T08:00'), busy)
}
const dayOf = (r: ReturnType<typeof room>, day: string) => r.days.find((d) => d.day === day)
const at = (...times: string[]) => times.map((t) => parseLocal(t))

const course = [event('c', '2026-12-07T11:00', '2026-12-07T12:00'), event('c', '2026-12-09T11:00', '2026-12-09T12:00')]
const busyTuesday = plan([...course, event('o', '2026-12-08T12:00', '2026-12-08T13:00')])

/** Tuesday 2026-12-08 of `busyTuesday` when Tuesday keeps these windows and no other day is a study day */
const tuesday = (...hours: [string, string][]) =>
  dayOf(room(busyTuesday, { windows: hours.map(([from, to]) => ({ day: 2, from, to })) }), '2026-12-08')

const weekdaysOf = (r: ReturnType<typeof room>) => new Set(r.days.map((d) => weekday(parseLocal(`${d.day}T00:00`))))

describe('roomOf', () => {
  test("starts at the course's first open session when that comes after the first day", () => {
    const later = plan([event('c', '2026-12-09T11:00', '2026-12-09T12:00')])
    expect(room(later).days[0]).toMatchObject({ day: '2026-12-09', index: 1 })
  })

  test('a day keeps the half hours other calendars leave free inside the study hours; the gym blocks none', () => {
    expect(dayOf(room(busyTuesday), '2026-12-08')).toMatchObject({
      week: '2026-12-07',
      index: 2,
      slots: at('2026-12-08T11:00', '2026-12-08T11:30', '2026-12-08T13:00', '2026-12-08T13:30'),
      cap: 2,
      lab: false,
    })
  })

  test('a day has room for a lab when two free hours follow each other', () => {
    expect(
      dayOf(room(busyTuesday, { windows: windowsOn(WORK_DAYS, { from: '11:00', to: '15:00' }) }), '2026-12-08')?.lab,
    ).toBe(true)
  })

  test("the moving sessions' own slots are free", () => {
    expect(dayOf(room(busyTuesday), '2026-12-07')).toMatchObject({ index: 1, cap: 3, lab: true })
  })

  test('the study days are the weekdays named, without holidays and days taken whole by the busy calendar', () => {
    const trip: BusyBlock = {
      title: 'Trip',
      s: parseLocal('2026-12-10T00:00'),
      e: parseLocal('2026-12-11T00:00'),
      allDay: true,
    }
    const r = room(plan(course, ['2026-12-09']), {}, [trip])
    expect(r.days.slice(0, 4).map((d) => d.day)).toEqual(['2026-12-07', '2026-12-08', '2026-12-11', '2026-12-14'])
    expect(r.daysOff).toEqual(['2026-12-09', '2026-12-10'])
  })

  test('a day a busy all-day event of the plan covers is a day off', () => {
    const leave = event('personal', '2026-12-08T00:00', '2026-12-10T00:00', { allDay: true })
    const r = room(plan([...course, leave]))
    expect(r.days.slice(0, 2).map((d) => d.day)).toEqual(['2026-12-07', '2026-12-10'])
    expect(r.daysOff).toEqual(['2026-12-08', '2026-12-09'])
  })

  const saturdays = plan([
    event('c', '2026-12-12T11:00', '2026-12-12T12:00'),
    event('c', '2026-12-19T11:00', '2026-12-19T12:00'),
  ])

  test('a weekend day is a study day only when the request names it, whatever days the sessions are on', () => {
    expect([...weekdaysOf(room(saturdays))].toSorted((a, b) => a - b)).toEqual([1, 2, 3, 4, 5])
    expect(room(saturdays).causes.get(saturdays.events.at(-1)?.uid ?? '')).toBe('not-study-day')
    const named = room(saturdays, { windows: windowsOn([6], { from: '11:00', to: '14:00' }) })
    expect([...weekdaysOf(named)]).toEqual([6])
    expect(named.causes.size).toBe(0)
  })

  test('each weekday keeps its own hours', () => {
    const r = room(busyTuesday, {
      windows: [
        { day: 1, from: '11:00', to: '12:00' },
        { day: 3, from: '19:00', to: '21:00' },
      ],
    })
    expect(r.days.slice(0, 2).map((d) => [d.day, d.cap])).toEqual([
      ['2026-12-07', 1],
      ['2026-12-09', 2],
    ])
    expect(dayOf(r, '2026-12-09')?.slots[0]).toBe(parseLocal('2026-12-09T19:00'))
  })

  test('a day of several windows has the free half hours of each, and a lab only inside one of them', () => {
    expect(tuesday(['07:00', '08:00'], ['12:00', '14:00'], ['20:00', '22:00'])).toMatchObject({
      slots: at(
        '2026-12-08T07:00',
        '2026-12-08T07:30',
        '2026-12-08T13:00',
        '2026-12-08T13:30',
        '2026-12-08T20:00',
        '2026-12-08T20:30',
        '2026-12-08T21:00',
        '2026-12-08T21:30',
      ),
      cap: 4,
      lab: true,
    })
    expect(tuesday(['07:00', '08:00'], ['13:00', '14:00'], ['20:00', '21:00'])).toMatchObject({ cap: 3, lab: false })
  })

  test("a day's windows say which of them a session of another course holds", () => {
    expect(tuesday(['07:00', '08:00'], ['12:00', '14:00'], ['20:00', '22:00'])?.windows).toEqual([
      { open: parseLocal('2026-12-08T07:00'), close: parseLocal('2026-12-08T08:00'), held: false },
      { open: parseLocal('2026-12-08T12:00'), close: parseLocal('2026-12-08T14:00'), held: true },
      { open: parseLocal('2026-12-08T20:00'), close: parseLocal('2026-12-08T22:00'), held: false },
    ])
  })

  test('a session in the gap between two windows of its day is outside the study hours; one inside either is not', () => {
    const lunch = event('c', '2026-12-08T12:30', '2026-12-08T13:30')
    const gap = event('c', '2026-12-08T15:00', '2026-12-08T16:00')
    const r = room(plan([...course, lunch, gap]), {
      windows: [
        ...windowsOn([1, 3, 4, 5], { from: '11:00', to: '14:00' }),
        { day: 2, from: '07:00', to: '08:00' },
        { day: 2, from: '12:30', to: '13:30' },
        { day: 2, from: '19:00', to: '22:00' },
      ],
    })
    expect([r.own.get(lunch.uid)?.outside, r.causes.get(lunch.uid)]).toEqual([false, undefined])
    expect([r.own.get(gap.uid)?.outside, r.causes.get(gap.uid)]).toEqual([true, undefined])
  })

  test('under a day limit a day holds what the limit leaves after the other study of that day', () => {
    const other = event('o', '2026-12-08T15:00', '2026-12-08T16:30')
    const limited = plan([...course, other])
    const r = room({ ...limited, meta: { ...limited.meta, dayLimit: 2 } })
    expect(dayOf(r, '2026-12-07')).toMatchObject({ cap: 2, limited: true, lab: true })
    expect(dayOf(r, '2026-12-08')).toMatchObject({ cap: 0.5, limited: true, lab: false })
  })

  test('says what is wrong with the slot a session has', () => {
    const sessions = [
      event('c', '2026-12-07T07:00', '2026-12-07T08:00'),
      event('c', '2026-12-08T12:00', '2026-12-08T13:00'),
      event('c', '2026-12-09T11:00', '2026-12-09T12:00'),
      event('c', '2026-12-10T20:00', '2026-12-10T21:00'),
      event('c', '2026-12-11T11:00', '2026-12-11T12:00'),
      event('c', '2026-12-13T11:00', '2026-12-13T12:00'),
    ]
    const clash = event('o', '2026-12-08T12:30', '2026-12-08T13:30')
    const r = room(plan([...sessions, clash], ['2026-12-09']), { intoHours: true })
    expect(sessions.map((e) => r.causes.get(e.uid))).toEqual([
      'past',
      'taken',
      'day-off',
      'outside-hours',
      undefined,
      'not-study-day',
    ])
  })

  test('a session outside the study hours is room for itself only', () => {
    const late = event('c', '2026-12-08T21:00', '2026-12-08T22:00')
    const r = room(plan([...course, late]))
    expect(r.own.get(late.uid)).toEqual({
      day: '2026-12-08',
      start: parseLocal('2026-12-08T21:00'),
      end: parseLocal('2026-12-08T22:00'),
      outside: true,
    })
    expect(r.own.get(course[0]?.uid ?? '')?.outside).toBe(false)
    expect(dayOf(r, '2026-12-08')?.slots.at(-1)).toBe(parseLocal('2026-12-08T13:30'))
  })

  test("when the hours are the person's, a session outside them has no room of its own and says so", () => {
    const late = event('c', '2026-12-08T21:00', '2026-12-08T22:00')
    const r = room(plan([...course, late]), { intoHours: true })
    expect(r.own.get(late.uid)?.outside).toBe(false)
    expect(r.causes.get(late.uid)).toBe('outside-hours')
  })

  test('while a session outside the hours keeps its room, being outside is not why it moves', () => {
    const late = event('c', '2026-12-08T21:00', '2026-12-08T22:00')
    expect(room(plan([...course, late])).causes.has(late.uid)).toBe(false)
  })

  test('a slot outside the study hours that has passed is no room for its session', () => {
    const early = event('c', '2026-12-07T08:00', '2026-12-07T09:00')
    const r = room(plan([early, ...course]), {}, [], parseLocal('2026-12-07T10:00'))
    expect(r.own.get(early.uid)?.outside).toBe(false)
  })

  test('slots that have passed today are not room', () => {
    const r = room(busyTuesday, {}, [], parseLocal('2026-12-07T12:10'))
    expect(dayOf(r, '2026-12-07')?.slots).toEqual(at('2026-12-07T12:30', '2026-12-07T13:00', '2026-12-07T13:30'))
  })

  test('busy time of the busy calendar is not room', () => {
    const meeting: BusyBlock = {
      title: 'Meeting',
      s: parseLocal('2026-12-08T11:00'),
      e: parseLocal('2026-12-08T12:00'),
    }
    expect(dayOf(room(busyTuesday, {}, [meeting]), '2026-12-08')?.slots).toEqual(
      at('2026-12-08T13:00', '2026-12-08T13:30'),
    )
  })

  test("a week's room is the budget less everything else that counts, never below zero", () => {
    const full = ['14', '15', '16', '17', '18', '19'].flatMap((day) => [
      event('o', `2026-12-${day}T09:00`, `2026-12-${day}T10:00`),
      event('o', `2026-12-${day}T15:00`, `2026-12-${day}T16:00`),
    ])
    const r = room(plan([...course, ...full]))
    expect(r.weeks.get('2026-12-14')).toEqual({ left: 0, fixed: 12 })
    expect(r.weeks.get('2026-12-07')).toEqual({ left: 12, fixed: 0 })
  })

  test('the room is the year from the first day, at any rhythm and towards any deadline', () => {
    // A course on a few weekend days, or a tight budget, can need many weeks: the model cuts what it does not use.
    expect(room(busyTuesday).days.at(-1)?.day).toBe('2027-12-07')
    const towards = room(busyTuesday, { target: { mode: 'deadline' }, deadline: '2027-02-01' })
    expect(towards.deadline).toBe('2027-02-01')
    expect(towards.days.at(-1)?.day).toBe('2027-12-07')
    expect(room(busyTuesday, { target: { mode: 'deadline' }, deadline: '2028-06-01' }).days.at(-1)?.day).toBe(
      '2027-12-07',
    )
  })
})

const late = (...events: PlanEvent[]) => plan([...course, ...events])

describe('a study window past midnight', () => {
  const night = [{ day: 2, from: '22:00', to: '01:00' }]

  test('is room up to its end, on the study day it opened on', () => {
    const r = room(late(), { windows: night })
    expect(dayOf(r, '2026-12-08')?.slots).toEqual(
      at(
        '2026-12-08T22:00',
        '2026-12-08T22:30',
        '2026-12-08T23:00',
        '2026-12-08T23:30',
        '2026-12-09T00:00',
        '2026-12-09T00:30',
      ),
    )
    expect(dayOf(r, '2026-12-09')).toBeUndefined()
  })

  test('busy time after midnight takes its slots', () => {
    const r = room(late(event('o', '2026-12-09T00:00', '2026-12-09T00:30')), { windows: night })
    expect(dayOf(r, '2026-12-08')?.slots).not.toContain(parseLocal('2026-12-09T00:00'))
  })

  test('a session after midnight inside it is of the evening before, and inside the study hours', () => {
    const r = room(late(event('c', '2026-12-09T00:00', '2026-12-09T01:00')), { windows: night })
    expect(r.own.get('c-2026-12-09T00:00')).toMatchObject({ day: '2026-12-08', outside: false })
    expect(r.causes.has('c-2026-12-09T00:00')).toBe(false)
  })

  test("a course's first session after midnight starts the room on the evening before", () => {
    const r = room(plan([event('c', '2026-12-09T00:00', '2026-12-09T01:00')]), { windows: night })
    expect(r.days[0]?.day).toBe('2026-12-08')
  })

  test('under a day limit, study after midnight counts toward the evening it began in', () => {
    const other = late(event('o', '2026-12-09T00:00', '2026-12-09T01:00'))
    const r = room({ ...other, meta: { ...other.meta, dayLimit: 2 } }, { windows: night })
    expect(dayOf(r, '2026-12-08')).toMatchObject({ cap: 1, limited: true })
  })
})
