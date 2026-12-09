import { describe, expect, test } from 'vitest'

import { fixtureBase } from '../fixtures'
import { awayDays, awayElsewhere, budgetDaysOff } from './away'
import { awayUid } from './away-events'
import { blockedDays } from './blocked-days'
import { applyChange, parseChange, type PlanChange } from './changes'
import { AWAY_DEFAULTS, switchesOf, type DayEntry } from './days'
import { applyEdits, emptyEdits } from './edits'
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
      { day: '2026-12-15', id: 'trip', kind: 'vacation', name: 'Горы', blocks: true, dayOff: true },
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
      { day: '2026-12-14', id: 'n', kind: 'note', name: 'Переезд', blocks: false, dayOff: false },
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
      { day: '2026-12-19', id: 'dacha', kind: 'busy', name: 'Дача', blocks: true, dayOff: false },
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
      { day: '2026-12-19', id: 'b', kind: 'note', name: 'День рождения', blocks: false, dayOff: false },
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

describe('the switches: whether time away counts as a day off and whether study may happen there', () => {
  test('each kind has its defaults: a day set apart is a day off without study, a label and a busy day are neither', () => {
    expect(AWAY_DEFAULTS).toEqual({
      holiday: { dayOff: true, study: false },
      off: { dayOff: true, study: false },
      sick: { dayOff: true, study: false },
      vacation: { dayOff: true, study: false },
      note: { dayOff: false, study: true },
      busy: { dayOff: false, study: false },
    })
  })

  test('an item overrides its kind, and Settings change a kind for every item that does not', () => {
    expect(switchesOf({ kind: 'vacation', study: true })).toEqual({ dayOff: true, study: true })
    const away = { busy: { dayOff: true, study: false } }
    expect(switchesOf({ kind: 'busy' }, away)).toEqual({ dayOff: true, study: false })
    expect(switchesOf({ kind: 'busy', dayOff: false }, away)).toEqual({ dayOff: false, study: false })
  })

  test('a day where study may happen is not blocked, a busy whole day switched to a day off is, and both say so', () => {
    const plan = planWith(
      [{ id: 'trip', kind: 'vacation', from: '2026-12-16', study: true }],
      [event({ uid: 'dacha', start: '2026-12-19T00:00', end: '2026-12-20T00:00', dayOff: true })],
    )
    const days = awayDays(plan, '2026-12-16', '2026-12-19')
    expect(days.get('2026-12-16')?.map((i) => [i.blocks, i.dayOff])).toEqual([[false, true]])
    expect(days.get('2026-12-19')?.map((i) => [i.blocks, i.dayOff])).toEqual([[true, true]])
    expect([...blockedDays(applyEdits(plan, emptyEdits()).plan)]).toEqual(['2026-12-19'])
    expect([...budgetDaysOff(plan)]).toEqual(['2026-12-16', '2026-12-19'])
  })
})

describe('changing the switches', () => {
  const NOW = Date.parse('2026-12-09T09:00:00Z')
  test('Settings change a kind with plan.away; the defaults again are no edit', () => {
    const plan = planWith([])
    const busy = { type: 'plan.away', kind: 'busy', switches: { dayOff: true, study: false } } satisfies PlanChange
    const edits = applyChange(plan, emptyEdits(), busy, NOW)
    expect(applyEdits(plan, edits).plan.meta.away).toEqual({ busy: { dayOff: true, study: false } })
    const usual = { type: 'plan.away', kind: 'busy', switches: { dayOff: false, study: false } } satisfies PlanChange
    expect(applyChange(plan, edits, usual, NOW).away).toBeUndefined()
    expect(applyChange(plan, edits, { type: 'plan.away', kind: 'busy', switches: null }, NOW).away).toBeUndefined()
    expect(parseChange({ type: 'plan.away', kind: 'busy', switches: { dayOff: true, study: false } })).toEqual(busy)
    expect(() => parseChange({ type: 'plan.away', kind: 'gym', switches: null })).toThrow(/kind must be/)
  })

  test('the switches of a kind stay through the changes that follow', () => {
    const plan = planWith([])
    const busy = { type: 'plan.away', kind: 'busy', switches: { dayOff: true, study: false } } satisfies PlanChange
    const edits = applyChange(plan, emptyEdits(), busy, NOW)
    const renamed = applyChange(plan, edits, { type: 'plan.rename', title: 'Other' }, NOW)
    expect(renamed.away).toEqual({ busy: { dayOff: true, study: false } })
  })

  test('an item keeps its own switches, set on its event: an entry through its entry, an event as a patch', () => {
    const plan = planWith(
      [{ id: 'trip', kind: 'vacation', from: '2026-12-16' }],
      [event({ uid: 'dacha', start: '2026-12-19T00:00', end: '2026-12-20T00:00' })],
    )
    const trip = { type: 'event.patch', uid: awayUid('trip'), patch: { study: true } } satisfies PlanChange
    const dacha = { type: 'event.patch', uid: 'dacha', patch: { dayOff: true } } satisfies PlanChange
    const edits = applyChange(plan, applyChange(plan, emptyEdits(), trip, NOW), dacha, NOW)
    expect(edits.days?.trip).toMatchObject({ study: true })
    const shown = applyEdits(plan, edits).plan
    expect(shown.events.find((e) => e.uid === 'dacha')?.dayOff).toBe(true)
    expect(shown.events.find((e) => e.uid === awayUid('trip'))).toMatchObject({ study: true, availability: 'free' })
    expect([...budgetDaysOff(shown)]).toEqual(['2026-12-16', '2026-12-19'])
  })
})
