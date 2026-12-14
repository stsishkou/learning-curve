import { describe, expect, test } from 'vitest'

import { fixtureBase } from '../fixtures'
import { AWAY_CATEGORIES } from './away'
import { awayOffers, keptAway, offerChange, parseAwayIcs } from './away-import'
import type { BusyBlock } from './busy'
import { parseLocal } from './dates'
import { PERSONAL_CALENDAR } from './kinds'
import type { Plan, PlanEvent } from './types'

const block = (title: string, from: string, after: string, allDay = true): BusyBlock => ({
  title,
  s: parseLocal(`${from}T00:00`),
  e: parseLocal(`${after}T00:00`),
  ...(allDay ? { allDay } : {}),
})
const plan: Plan = { ...fixtureBase, meta: { ...fixtureBase.meta, days: [], holidays: [] }, events: [] }

describe('awayOffers: whole busy days of a connected calendar, offered as time away', () => {
  test('a whole-day block is offered as a busy whole day; a timed one is not', () => {
    const offers = awayOffers(plan, [
      block('Дача', '2026-12-19', '2026-12-21'),
      block('Врач', '2026-12-18', '2026-12-18', false),
    ])
    expect(offers).toEqual([
      { key: 'Дача|2026-12-19|2026-12-20', title: 'Дача', from: '2026-12-19', to: '2026-12-20', kind: 'busy' },
    ])
  })

  test('keeping one adds a busy whole day to «Личное», after which it is no longer offered', () => {
    const [offer] = awayOffers(plan, [block('Дача', '2026-12-19', '2026-12-21')])
    if (!offer) throw new Error('no offer')
    const change = offerChange(offer)
    expect(change).toMatchObject({
      type: 'event.add',
      event: {
        calendar: PERSONAL_CALENDAR,
        title: 'Дача',
        start: '2026-12-19T00:00',
        end: '2026-12-21T00:00',
        allDay: true,
        availability: 'busy',
      },
    })
    if (change.type !== 'event.add') throw new Error('not an add')
    const { calendar, title, start, end } = change.event
    const added: PlanEvent = {
      uid: 'k',
      calendar,
      title,
      start,
      end,
      description: '',
      kind: 'personal',
      availability: 'busy',
      allDay: true,
    }
    const kept = { ...plan, events: [added] }
    expect(keptAway(kept, block('Дача', '2026-12-19', '2026-12-21'))).toBe(true)
    expect(awayOffers(kept, [block('Дача', '2026-12-19', '2026-12-21')])).toEqual([])
  })
})

describe('a whole day kept without its name', () => {
  test('is kept under its kind’s name, as other time away is, and is then no longer offered', () => {
    const [offer] = awayOffers(plan, [block('', '2026-12-19', '2026-12-21')])
    if (!offer) throw new Error('no offer')
    const change = offerChange(offer)
    if (change.type !== 'event.add') throw new Error('not an add')
    expect(change.event.title).toBe(AWAY_CATEGORIES.busy)
    const { calendar, title, start, end } = change.event
    const added: PlanEvent = {
      uid: 'k',
      calendar,
      title,
      start,
      end,
      description: '',
      kind: 'personal',
      availability: 'busy',
      allDay: true,
    }
    const kept = { ...plan, events: [added] }
    expect(keptAway(kept, block('', '2026-12-19', '2026-12-21'))).toBe(true)
    expect(awayOffers(kept, [block('', '2026-12-19', '2026-12-21')])).toEqual([])
  })
})

describe('parseAwayIcs: the whole days of a calendar file, as time away to store', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    'DTSTART;VALUE=DATE:20261228',
    'DTEND;VALUE=DATE:20261231',
    'SUMMARY:Горы\\, снова',
    'X-LC-AWAY:vacation',
    'X-LC-STUDY:TRUE',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'DTSTART;VALUE=DATE:20270108',
    'DTEND;VALUE=DATE:20270109',
    'SUMMARY:Больничный',
    'CATEGORIES:Больничный',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'DTSTART;VALUE=DATE:20270115',
    'DTEND;VALUE=DATE:20270116',
    'SUMMARY:Отгул от ',
    ' работы',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'DTSTART;TZID=Europe/Minsk:20270120T100000',
    'DTEND;TZID=Europe/Minsk:20270120T110000',
    'SUMMARY:Встреча',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')

  test('kind from the planner’s own property, else its category, else a day off; folded lines unfolded; timed left out', () => {
    expect(parseAwayIcs(ics)).toEqual([
      {
        key: 'Горы, снова|2026-12-28|2026-12-30',
        title: 'Горы, снова',
        from: '2026-12-28',
        to: '2026-12-30',
        kind: 'vacation',
        study: true,
      },
      {
        key: 'Больничный|2027-01-08|2027-01-08',
        title: 'Больничный',
        from: '2027-01-08',
        to: '2027-01-08',
        kind: 'sick',
      },
      {
        key: 'Отгул от работы|2027-01-15|2027-01-15',
        title: 'Отгул от работы',
        from: '2027-01-15',
        to: '2027-01-15',
        kind: 'off',
      },
    ])
  })

  test('a day kind is stored as a day set apart, with its name and its own switches', () => {
    const [mountains] = parseAwayIcs(ics)
    if (!mountains) throw new Error('nothing read')
    expect(offerChange(mountains)).toEqual({
      type: 'day.save',
      entry: { kind: 'vacation', from: '2026-12-28', to: '2026-12-30', name: 'Горы, снова', study: true },
    })
  })
})
