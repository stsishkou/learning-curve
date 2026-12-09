import { describe, expect, test } from 'vitest'

import { fixtureBase } from '../fixtures'
import { awayDays, awayElsewhere } from './away'
import type { DayEntry } from './days'
import { PERSONAL_CALENDAR } from './kinds'
import type { Plan, PlanEvent } from './types'

const event = (fields: Partial<PlanEvent> & Pick<PlanEvent, 'uid' | 'start' | 'end'>): PlanEvent => ({
  calendar: PERSONAL_CALENDAR,
  title: 'Дача',
  description: '',
  kind: 'personal',
  availability: 'busy',
  allDay: true,
  ...fields,
})
const planWith = (days: DayEntry[], events: PlanEvent[] = []): Plan => ({
  ...fixtureBase,
  meta: { ...fixtureBase.meta, days, holidays: [] },
  events,
})
const on = (plan: Plan, from: string, to: string) =>
  Object.fromEntries([...awayDays(plan, from, to)].map(([day, items]) => [day, items.map((i) => i.kind)]))

describe('awayDays: the days away of a plan, whatever is shown', () => {
  test('an entry over three days is away on each of them, by its name', () => {
    const plan = planWith([{ id: 'trip', kind: 'vacation', from: '2026-12-14', to: '2026-12-16', name: 'Горы' }])
    const days = awayDays(plan, '2026-12-13', '2026-12-17')
    expect([...days.keys()]).toEqual(['2026-12-14', '2026-12-15', '2026-12-16'])
    expect(days.get('2026-12-15')).toEqual([
      { day: '2026-12-15', id: 'trip', kind: 'vacation', name: 'Горы', blocks: true },
    ])
  })

  test('an entry without a name has none: the screen names it by its kind', () => {
    const plan = planWith([{ id: 'x', kind: 'sick', from: '2026-12-14' }])
    expect(awayDays(plan, '2026-12-14', '2026-12-14').get('2026-12-14')?.[0]).not.toHaveProperty('name')
  })

  test('an entry that repeats is away each time it comes, and only inside the range', () => {
    const plan = planWith([{ id: 'fri', kind: 'off', from: '2026-12-04', repeat: { weeks: 2, until: '2027-01-29' } }])
    expect(on(plan, '2026-12-01', '2026-12-31')).toEqual({
      '2026-12-04': ['off'],
      '2026-12-18': ['off'],
    })
  })

  test('a label is a day away that blocks nothing', () => {
    const plan = planWith([{ id: 'n', kind: 'note', from: '2026-12-14', name: 'Переезд' }])
    expect(awayDays(plan, '2026-12-14', '2026-12-14').get('2026-12-14')).toEqual([
      { day: '2026-12-14', id: 'n', kind: 'note', name: 'Переезд', blocks: false },
    ])
  })

  test('a pause of one course is the course’s, not time away', () => {
    const plan = planWith([{ id: 'p', kind: 'off', from: '2026-12-14', calendars: ['certs'] }])
    expect(awayDays(plan, '2026-12-14', '2026-12-14').size).toBe(0)
  })

  test('a busy all-day event of «Личное» is a busy day away, named by its title, on every day it covers', () => {
    const plan = planWith([], [event({ uid: 'dacha', start: '2026-12-19T00:00', end: '2026-12-21T00:00' })])
    expect(on(plan, '2026-12-01', '2026-12-31')).toEqual({ '2026-12-19': ['busy'], '2026-12-20': ['busy'] })
    expect(awayDays(plan, '2026-12-19', '2026-12-19').get('2026-12-19')).toEqual([
      { day: '2026-12-19', id: 'dacha', kind: 'busy', name: 'Дача', blocks: true },
    ])
  })

  test('a free all-day event of «Личное» is a label; a free one of a course, as a deadline, is not away', () => {
    const plan = planWith(
      [],
      [
        event({
          uid: 'b',
          title: 'День рождения',
          availability: 'free',
          start: '2026-12-19T00:00',
          end: '2026-12-20T00:00',
        }),
        event({
          uid: 'd',
          calendar: 'certs',
          kind: 'milestone',
          availability: 'free',
          start: '2026-12-19T00:00',
          end: '2026-12-19T00:00',
        }),
      ],
    )
    expect(awayDays(plan, '2026-12-19', '2026-12-19').get('2026-12-19')).toEqual([
      { day: '2026-12-19', id: 'b', kind: 'note', name: 'День рождения', blocks: false },
    ])
  })

  test('a busy all-day event of a course blocks its days, so it is away too', () => {
    const plan = planWith(
      [],
      [event({ uid: 'c', calendar: 'certs', kind: 'study', start: '2026-12-19T00:00', end: '2026-12-20T00:00' })],
    )
    expect(on(plan, '2026-12-19', '2026-12-19')).toEqual({ '2026-12-19': ['busy'] })
  })

  test('a busy all-day event that repeats is away each time, a skipped day not', () => {
    const plan = planWith(
      [],
      [
        event({
          uid: 'r',
          start: '2026-12-05T00:00',
          end: '2026-12-06T00:00',
          rrule: 'FREQ=WEEKLY;BYDAY=SA',
          skip: ['2026-12-12'],
        }),
      ],
    )
    expect(on(plan, '2026-12-01', '2026-12-20')).toEqual({ '2026-12-05': ['busy'], '2026-12-19': ['busy'] })
  })

  test('timed busy time is not a day away', () => {
    const plan = planWith([], [event({ uid: 't', allDay: false, start: '2026-12-19T09:00', end: '2026-12-19T18:00' })])
    expect(awayDays(plan, '2026-12-19', '2026-12-19').size).toBe(0)
  })
})

describe('awayElsewhere: time away kept in another calendar, offered a move to «Личное»', () => {
  test('a busy all-day event or a personal event of a course is offered; a repeat, a deadline and «Личное» are not', () => {
    const plan = planWith(
      [],
      [
        event({ uid: 'trip', calendar: 'certs', kind: 'study', start: '2026-12-19T00:00', end: '2026-12-20T00:00' }),
        event({ uid: 'doc', calendar: 'journey', allDay: false, start: '2026-12-18T09:00', end: '2026-12-18T10:00' }),
        event({
          uid: 'weekly',
          calendar: 'journey',
          allDay: false,
          start: '2026-12-18T19:00',
          end: '2026-12-18T20:00',
          rrule: 'FREQ=WEEKLY;BYDAY=FR',
        }),
        event({
          uid: 'due',
          calendar: 'certs',
          kind: 'milestone',
          availability: 'free',
          start: '2026-12-30T00:00',
          end: '2026-12-30T00:00',
        }),
        event({ uid: 'home', start: '2026-12-21T00:00', end: '2026-12-22T00:00' }),
      ],
    )
    expect(awayElsewhere(plan).map((e) => e.uid)).toEqual(['doc', 'trip'])
  })
})
