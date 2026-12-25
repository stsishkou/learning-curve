import { parseLocal } from '@lc/plan-domain'
import { describe, expect, test } from 'vitest'

import type { AccountReader } from '../../ports'

/** An event put in an account for the suite, on the plan's clock: `YYYY-MM-DDTHH:MM`, or a bare day for whole days. */
export interface SeededEvent {
  readonly title: string
  readonly start: string
  /** For whole days, the day after the last */
  readonly end: string
  /** The app marks it free */
  readonly free?: boolean | undefined
  /** Cancelled in the app, as a meeting called off is */
  readonly cancelled?: boolean | undefined
  /** Repeats every week on its weekday, up to and including this day */
  readonly weeklyUntil?: string | undefined
  /** An invitation from another person, with the owner's answer; none for an event the owner made */
  readonly invitation?: 'accepted' | 'tentative' | 'declined' | 'unanswered' | undefined
}

/** A calendar put in an account for the suite. */
export interface SeededCalendar {
  readonly name: string
  /** `#rrggbb`, lowercase */
  readonly color?: string | undefined
  /** The account's default calendar */
  readonly main?: boolean | undefined
  /** Another person's calendar, shared with the account */
  readonly shared?: boolean | undefined
  readonly events?: readonly SeededEvent[] | undefined
}

/** An account an `AccountReader` reads, and the means to put things in it as its owner would. */
export interface AccountWorld {
  readonly reader: AccountReader
  /** Puts the calendars and their events in the account; answers the id each got, in order */
  readonly seed: (calendars: readonly SeededCalendar[]) => Promise<readonly string[]>
  /** Deletes calendar `id` from the account */
  readonly drop: (id: string) => Promise<void>
}

const at = (wall: string) => parseLocal(wall.length === 10 ? `${wall}T00:00` : wall)

/**
 * The promises every `AccountReader` keeps, as a Vitest suite. An adapter's tests call it with a `make` that builds a
 * fresh, empty account and a reader over it; the account's clock is the plan's (Europe/Minsk).
 */
export function describeAccountReader(name: string, make: () => Promise<AccountWorld>): void {
  describe(name, () => {
    test('lists the account’s own calendars with their names and colours, and none another person shared', async () => {
      const world = await make()
      const [main, birthdays] = await world.seed([
        { name: 'Calendar', color: '#0078d4', main: true },
        { name: 'Birthdays', color: '#e3008c' },
        { name: 'Boss', color: '#107c10', shared: true },
      ])
      const listed = await world.reader.calendars()
      expect(listed).toContainEqual({ id: main, name: 'Calendar', color: '#0078d4', main: true })
      expect(listed).toContainEqual({ id: birthdays, name: 'Birthdays', color: '#e3008c', main: false })
      expect(listed.map((c) => c.name)).not.toContain('Boss')
    })

    test('reads the events that touch the stretch, on the plan’s clock, sorted by start', async () => {
      const world = await make()
      const [id = ''] = await world.seed([
        {
          name: 'Calendar',
          main: true,
          events: [
            { title: 'Late', start: '2026-12-16T15:00', end: '2026-12-16T16:00' },
            { title: 'Standup', start: '2026-12-15T10:00', end: '2026-12-15T10:30' },
            { title: 'Before', start: '2026-12-07T10:00', end: '2026-12-07T11:00' },
            { title: 'After', start: '2026-12-22T10:00', end: '2026-12-22T11:00' },
          ],
        },
      ])
      expect(await world.reader.events(id, at('2026-12-14'), at('2026-12-21'))).toEqual([
        { title: 'Standup', s: at('2026-12-15T10:00'), e: at('2026-12-15T10:30') },
        { title: 'Late', s: at('2026-12-16T15:00'), e: at('2026-12-16T16:00') },
      ])
    })

    test('a whole-day event takes whole days', async () => {
      const world = await make()
      const [id = ''] = await world.seed([
        { name: 'Calendar', main: true, events: [{ title: 'Conference', start: '2026-12-17', end: '2026-12-19' }] },
      ])
      expect(await world.reader.events(id, at('2026-12-14'), at('2026-12-21'))).toEqual([
        { title: 'Conference', s: at('2026-12-17'), e: at('2026-12-19'), allDay: true },
      ])
    })

    test('a free event comes marked free, and a cancelled one does not come', async () => {
      const world = await make()
      const [id = ''] = await world.seed([
        {
          name: 'Calendar',
          main: true,
          events: [
            { title: 'Lunch', start: '2026-12-15T13:00', end: '2026-12-15T14:00', free: true },
            { title: 'Called off', start: '2026-12-15T16:00', end: '2026-12-15T17:00', cancelled: true },
          ],
        },
      ])
      expect(await world.reader.events(id, at('2026-12-14'), at('2026-12-21'))).toEqual([
        { title: 'Lunch', s: at('2026-12-15T13:00'), e: at('2026-12-15T14:00'), free: true },
      ])
    })

    test('an invitation the owner declined does not come; one accepted, tentative or unanswered does', async () => {
      const world = await make()
      const [id = ''] = await world.seed([
        {
          name: 'Calendar',
          main: true,
          events: [
            { title: 'Review', start: '2026-12-15T10:00', end: '2026-12-15T11:00', invitation: 'accepted' },
            { title: 'Maybe', start: '2026-12-15T12:00', end: '2026-12-15T13:00', invitation: 'tentative' },
            { title: 'Declined', start: '2026-12-15T14:00', end: '2026-12-15T15:00', invitation: 'declined' },
            { title: 'Unanswered', start: '2026-12-15T16:00', end: '2026-12-15T17:00', invitation: 'unanswered' },
          ],
        },
      ])
      const read = await world.reader.events(id, at('2026-12-14'), at('2026-12-21'))
      expect(read === 'missing' ? read : read.map((e) => e.title)).toEqual(['Review', 'Maybe', 'Unanswered'])
    })

    test('a weekly series comes as each of its repeats inside the stretch', async () => {
      const world = await make()
      const [id = ''] = await world.seed([
        {
          name: 'Calendar',
          main: true,
          events: [{ title: 'Sync', start: '2026-12-01T09:00', end: '2026-12-01T10:00', weeklyUntil: '2027-01-05' }],
        },
      ])
      const read = await world.reader.events(id, at('2026-12-14'), at('2027-01-11'))
      expect(read === 'missing' ? read : read.map((e) => e.s)).toEqual(
        ['2026-12-15', '2026-12-22', '2026-12-29', '2027-01-05'].map((day) => at(`${day}T09:00`)),
      )
    })

    test('a calendar that is gone answers missing', async () => {
      const world = await make()
      const [id = ''] = await world
        .seed([{ name: 'Calendar', main: true }, { name: 'Trips' }])
        .then((ids) => ids.slice(1))
      await world.drop(id)
      expect(await world.reader.events(id, at('2026-12-14'), at('2026-12-21'))).toBe('missing')
      const listed = await world.reader.calendars()
      expect(listed.map((c) => c.id)).not.toContain(id)
    })
  })
}
