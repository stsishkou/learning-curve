import { expect, test } from 'vitest'

import { parseLocal } from '../core/dates'
import {
  accountCalendarOfGoogle,
  accountCalendarOfOutlook,
  accountEventOfGoogle,
  accountEventOfOutlook,
  blocksOf,
  eventsIn,
  ownCalendars,
  parseAccountRead,
  readWindow,
  type AccountCalendar,
  type AccountRead,
} from './accounts'

const at = (wall: string) => parseLocal(wall)
const calendar = (id: string, main = false): AccountCalendar => ({ id, name: id, color: null, main })

test('the account calendars offered leave out every copy the planner made there, the default first', () => {
  const listing = [calendar('birthdays'), calendar('copy-python'), calendar('work', true)]
  const sync = { calendars: { python: { id: 'copy-python', summary: 'Practical Python' } } }
  expect(ownCalendars(listing, sync).map((c) => c.id)).toEqual(['work', 'birthdays'])
})

test('a read reaches from the Monday five weeks back to 53 weeks ahead', () => {
  const { from, to } = readWindow(at('2026-12-16T09:30'))
  expect(from).toBe(at('2026-11-09T00:00'))
  expect(to).toBe(at('2027-12-20T00:00'))
})

const read: AccountRead = {
  calendars: [calendar('work', true)],
  events: {
    work: [
      { title: 'Стендап', s: at('2026-12-15T10:00'), e: at('2026-12-15T10:30') },
      { title: 'Обед', s: at('2026-12-15T13:00'), e: at('2026-12-15T14:00'), free: true },
      { title: 'Конференция', s: at('2026-12-17T00:00'), e: at('2026-12-18T00:00'), allDay: true },
    ],
    birthdays: [{ title: 'Аня', s: at('2026-12-15T00:00'), e: at('2026-12-16T00:00'), allDay: true }],
  },
  readAt: 1,
  failed: [],
  gone: [],
}

test('a stretch gets the events of the shown calendars that touch it, keyed by connection and calendar', () => {
  const found = eventsIn(read, 'outlook', ['work'], at('2026-12-15T00:00'), at('2026-12-16T00:00'))
  expect(found.map((e) => [e.calendar, e.title])).toEqual([
    ['outlook/work', 'Стендап'],
    ['outlook/work', 'Обед'],
  ])
})

test('placement gets the busy events only, untitled unless asked for titles', () => {
  const events = Object.values(read.events).flat()
  const blocks = blocksOf(events, false)
  expect(blocks.map((b) => b.title)).toEqual(['', '', ''])
  expect(blocks.some((b) => b.s === at('2026-12-15T13:00'))).toBe(false)
  expect(blocks.find((b) => b.allDay)).toMatchObject({ s: at('2026-12-15T00:00') })
  expect(blocksOf(events, true).map((b) => b.title)).toContain('Стендап')
})

test('a read kept in a file comes back whole, and anything else reads as no read', () => {
  expect(parseAccountRead(structuredClone(read))).toEqual(read)
  expect(parseAccountRead(null)).toEqual({ calendars: [], events: {}, failed: [], gone: [] })
  expect(
    parseAccountRead({
      calendars: [{ id: 'a', name: 'A', color: 'red' }, { name: 'no id' }],
      events: { a: [{ title: 'x', s: 2, e: 1 }, 'nothing'] },
      failed: ['a', 3],
    }),
  ).toEqual({
    calendars: [{ id: 'a', name: 'A', color: null, main: false }],
    events: { a: [] },
    from: undefined,
    to: undefined,
    readAt: undefined,
    error: undefined,
    failed: ['a'],
    gone: [],
  })
})

test('Google lists as account calendars only the ones the account owns, by the name the person sees', () => {
  expect(
    accountCalendarOfGoogle({
      id: 'me@gmail.example',
      summary: 'me@gmail.example',
      summaryOverride: 'Мой',
      backgroundColor: '#9FC6E7',
      accessRole: 'owner',
      primary: true,
    }),
  ).toEqual({ id: 'me@gmail.example', name: 'Мой', color: '#9fc6e7', main: true })
  expect(accountCalendarOfGoogle({ id: 'team@group', summary: 'Team', accessRole: 'reader' })).toBeNull()
  expect(accountCalendarOfGoogle({ id: 'gone', accessRole: 'owner', deleted: true })).toBeNull()
})

test('a Google event is read on the plan clock; a whole day by its dates, a free one marked, a cancelled one not', () => {
  expect(
    accountEventOfGoogle({
      id: 'a',
      summary: 'Встреча',
      start: { dateTime: '2026-12-15T08:00:00+01:00' },
      end: { dateTime: '2026-12-15T09:00:00+01:00' },
    }),
  ).toEqual({ title: 'Встреча', s: at('2026-12-15T10:00'), e: at('2026-12-15T11:00') })
  expect(
    accountEventOfGoogle({
      id: 'b',
      summary: 'Отпуск',
      start: { date: '2026-12-21' },
      end: { date: '2026-12-24' },
      transparency: 'transparent',
    }),
  ).toEqual({ title: 'Отпуск', s: at('2026-12-21T00:00'), e: at('2026-12-24T00:00'), allDay: true, free: true })
  expect(accountEventOfGoogle({ id: 'c', status: 'cancelled' })).toBeNull()
})

test('Outlook lists as account calendars the ones the account owns; another person’s shared calendar is left out', () => {
  const owner = 'Me@Work.example'
  expect(
    accountCalendarOfOutlook(
      {
        id: 'cal',
        name: 'Calendar',
        hexColor: '#E3008C',
        isDefaultCalendar: true,
        owner: { address: 'me@work.example' },
      },
      owner,
    ),
  ).toEqual({ id: 'cal', name: 'Calendar', color: '#e3008c', main: true })
  expect(accountCalendarOfOutlook({ id: 'b', name: 'Birthdays', hexColor: '' }, owner)).toMatchObject({ color: null })
  expect(accountCalendarOfOutlook({ id: 'x', name: 'Boss', owner: { address: 'boss@work.example' } }, owner)).toBeNull()
})

test('an Outlook event is read on the plan clock; free by showAs, a cancelled one not at all', () => {
  const zone = 'Belarus Standard Time'
  expect(
    accountEventOfOutlook({
      id: 'a',
      subject: 'Ревью',
      start: { dateTime: '2026-12-15T15:00:00.0000000', timeZone: zone },
      end: { dateTime: '2026-12-15T16:00:00.0000000', timeZone: zone },
      showAs: 'free',
    }),
  ).toEqual({ title: 'Ревью', s: at('2026-12-15T15:00'), e: at('2026-12-15T16:00'), free: true })
  expect(
    accountEventOfOutlook({
      id: 'b',
      subject: 'Командировка',
      isAllDay: true,
      start: { dateTime: '2026-12-22T00:00:00.0000000', timeZone: zone },
      end: { dateTime: '2026-12-24T00:00:00.0000000', timeZone: zone },
      showAs: 'oof',
    }),
  ).toEqual({ title: 'Командировка', s: at('2026-12-22T00:00'), e: at('2026-12-24T00:00'), allDay: true })
  expect(accountEventOfOutlook({ id: 'c', isCancelled: true })).toBeNull()
})
