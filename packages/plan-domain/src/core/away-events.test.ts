import { describe, expect, test } from 'vitest'

import { fixtureBase } from '../fixtures'
import { awayDays } from './away'
import { awayUid, entryOfUid } from './away-events'
import { applyChange, type PlanChange } from './changes'
import type { DayEntry } from './days'
import { applyEdits, emptyEdits, type PlanEdits } from './edits'
import { PERSONAL_CALENDAR } from './kinds'
import type { Plan } from './types'

const base = fixtureBase
const NOW = Date.parse('2026-12-09T09:00:00Z')
const withDays = (...entries: (DayEntry | [string, null])[]): PlanEdits => ({
  ...emptyEdits(),
  days: Object.fromEntries(entries.map((entry) => (Array.isArray(entry) ? entry : [entry.id, entry]))),
})
const apply = (edits: PlanEdits, ...changes: PlanChange[]) =>
  changes.reduce((sofar, change) => applyChange(base, sofar, change, NOW), edits)
const planOf = (edits: PlanEdits, from: Plan = base): Plan => applyEdits(from, edits).plan
const awayOf = (plan: Plan) => plan.events.filter((e) => e.away !== undefined)
const trip: DayEntry = { id: 'trip', kind: 'vacation', from: '2026-12-14', to: '2026-12-16', name: 'Горы' }

describe('a day set apart is an all-day event of «Личное»', () => {
  test('with its name, its days and busy, marked with its kind', () => {
    const event = planOf(withDays(trip)).events.find((e) => e.uid === awayUid('trip'))
    expect(event).toEqual({
      uid: 'away-trip@learning-curve',
      calendar: PERSONAL_CALENDAR,
      title: 'Горы',
      start: '2026-12-14T00:00',
      end: '2026-12-17T00:00',
      description: '',
      kind: 'personal',
      availability: 'busy',
      allDay: true,
      away: 'vacation',
    })
    expect(entryOfUid('away-trip@learning-curve')).toBe('trip')
    expect(entryOfUid('personal-001@learning-curve')).toBeNull()
  })

  test('one without a name takes its kind’s name; a label is free', () => {
    const events = awayOf(
      planOf(withDays({ id: 'x', kind: 'sick', from: '2026-12-14' }, { id: 'n', kind: 'note', from: '2026-12-15' })),
    )
    expect(events.find((e) => e.uid === awayUid('x'))).toMatchObject({ title: 'Больничный', availability: 'busy' })
    expect(events.find((e) => e.uid === awayUid('n'))).toMatchObject({ title: 'Метка', availability: 'free' })
  })

  test('one that repeats is a weekly repeat on its first weekday, every few weeks, until its last time', () => {
    const fridays: DayEntry = { id: 'fri', kind: 'off', from: '2026-12-04', repeat: { weeks: 2, until: '2027-01-29' } }
    expect(awayOf(planOf(withDays(fridays))).find((e) => e.uid === awayUid('fri'))?.rrule).toBe(
      'FREQ=WEEKLY;INTERVAL=2;BYDAY=FR;UNTIL=20270129T205959Z',
    )
  })

  test('a pause of one course is not drawn as time away', () => {
    const pause: DayEntry = { id: 'p', kind: 'off', from: '2026-12-14', calendars: ['certs'] }
    expect(awayOf(planOf(withDays(pause))).map((e) => e.uid)).not.toContain(awayUid('p'))
  })

  test('the plan’s own holidays are events too, and the edits stored before keep their days', () => {
    const old = withDays(trip, ['holiday-2026-12-25', null])
    const plan = planOf(old)
    const uids = awayOf(plan).map((e) => e.uid)
    expect(uids).toContain(awayUid('trip'))
    expect(uids).toContain(awayUid('holiday-2027-01-01'))
    expect(uids).not.toContain(awayUid('holiday-2026-12-25'))
    expect(plan.meta.holidays).not.toContain('2026-12-25')
  })

  test('applying the edits to a plan that has them already gives the same events, once each', () => {
    const edits = withDays(trip)
    const once = planOf(edits)
    const twice = planOf(edits, once)
    expect(awayOf(twice)).toEqual(awayOf(once))
    expect(twice.events.filter((e) => e.uid === awayUid('trip'))).toHaveLength(1)
  })

  test('a day is away once, though its entry is an event too', () => {
    const days = awayDays(planOf(withDays(trip)), '2026-12-15', '2026-12-15')
    expect(days.get('2026-12-15')?.map((item) => item.id)).toEqual(['trip'])
  })
})

describe('the event of a day set apart changes the entry', () => {
  test('patching its title and days saves the entry', () => {
    const edits = apply(withDays(trip), {
      type: 'event.patch',
      uid: awayUid('trip'),
      patch: { title: 'Алтай', start: '2026-12-15T00:00', end: '2026-12-19T00:00', description: '' },
    })
    expect(edits.days?.trip).toEqual({
      id: 'trip',
      kind: 'vacation',
      from: '2026-12-15',
      to: '2026-12-18',
      name: 'Алтай',
    })
  })

  test('a title back to the kind’s name drops the name, and one day drops the last day', () => {
    const edits = apply(withDays(trip), {
      type: 'event.patch',
      uid: awayUid('trip'),
      patch: { title: 'Отпуск', start: '2026-12-15T00:00', end: '2026-12-16T00:00' },
    })
    expect(edits.days?.trip).toEqual({ id: 'trip', kind: 'vacation', from: '2026-12-15' })
  })

  test('a holiday of the plan’s own content is saved as an edit of its entry', () => {
    const edits = apply(emptyEdits(), {
      type: 'event.patch',
      uid: awayUid('holiday-2027-01-07'),
      patch: { title: 'Рождество' },
    })
    expect(edits.days?.['holiday-2027-01-07']).toMatchObject({ kind: 'holiday', from: '2027-01-07', name: 'Рождество' })
  })

  test('removing the event removes the entry', () => {
    expect(apply(withDays(trip), { type: 'event.remove', uid: awayUid('trip') }).days).toBeUndefined()
    const holiday = apply(emptyEdits(), { type: 'event.remove', uid: awayUid('holiday-2026-12-31') })
    expect(holiday.days).toEqual({ 'holiday-2026-12-31': null })
  })

  test('it stays in «Личное» with its kind, and cannot be split, detached or taken from its repeats', () => {
    const edits = withDays(trip)
    const uid = awayUid('trip')
    const refused: PlanChange[] = [
      { type: 'event.patch', uid, patch: { calendar: 'certs' } },
      { type: 'event.patch', uid, patch: { kind: 'study' } },
      { type: 'event.detach', uid, day: '2026-12-15', start: '2026-12-15T00:00', end: '2026-12-16T00:00' },
      { type: 'event.split', uid, parts: [] },
      { type: 'session.continue', uid, start: '2026-12-20T10:00', end: '2026-12-20T11:00' },
    ]
    for (const change of refused) expect(() => apply(edits, change)).toThrow(/day\.save/)
  })

  test('an unknown day is an unknown event', () => {
    expect(() => apply(emptyEdits(), { type: 'event.remove', uid: awayUid('nope') })).toThrow(/Unknown event/)
  })
})
