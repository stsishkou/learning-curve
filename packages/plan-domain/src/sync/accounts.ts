// What showing a connection's own calendars in the planner means, whichever app they are in (From the app): which
// calendars are offered, what an event read from one is, what is kept of a read, and what placement gets of it. The
// events are shown and take time; they never become plan events, so nothing counts them as study.
import type { BusyBlock } from '../core/busy'
import { DAY, mondayOf, parseLocal } from '../core/dates'
import type { CalendarProvider } from '../core/provider'
import type { SyncState } from './calendar-sync'
import { wallOf, type GoogleEvent } from './google-sync'
import { outlookWall, type GraphEvent } from './outlook-sync'

/** A calendar an account has of its own, as its app lists it. */
export interface AccountCalendar {
  /** The app's id of the calendar */
  id: string
  name: string
  /** The colour the app gives it, `#rrggbb`; null when it gives none */
  color: string | null
  /** The account's default calendar */
  main: boolean
}

/** One event of an account calendar, on the plan's clock. */
export interface AccountEvent {
  /** Empty when the app gives no title, and in what placement is handed on the server */
  title: string
  /** Minsk wall-clock ms, like every time of the plan */
  s: number
  e: number
  /** Takes whole days: `s` and `e` are the starts of the first day and of the day after the last */
  allDay?: boolean | undefined
  /** The app marks it free: it is shown and takes no time */
  free?: boolean | undefined
}

/** What the last read of one connection's account found, kept between reads (`account-calendars.json`). */
export interface AccountRead {
  /** The account's calendars as last listed, the planner's copies among them */
  calendars: AccountCalendar[]
  /** The events of each shown calendar, by its id, as last read */
  events: Record<string, AccountEvent[]>
  /** The read window of the events, Minsk wall-clock ms */
  from?: number | undefined
  to?: number | undefined
  /** When the last read ended, UTC epoch ms; absent before the first */
  readAt?: number | undefined
  /** What stopped the last read: a `CalendarProblem`, or the app's words */
  error?: string | undefined
  /** Shown calendars the last read could not read; each keeps the events read before */
  failed: string[]
  /** Shown calendars the last read found gone from the account; each keeps the events read before */
  gone: string[]
}

/** A read that found nothing yet. */
export const EMPTY_READ: AccountRead = { calendars: [], events: {}, failed: [], gone: [] }

/** An account calendar as the planner draws it among the other calendars. */
export interface OtherCalendar {
  /** `<connection>/<calendar id>`: unique on the host (`otherKey`) */
  key: string
  connection: string
  provider: CalendarProvider
  /** The connection's account address; null until the app told it */
  account: string | null
  name: string
  color: string | null
}

/** One event of an other calendar, with the key of its calendar. */
export interface OtherEvent extends AccountEvent {
  calendar: string
}

export const otherKey = (connection: string, calendar: string) => `${connection}/${calendar}`

/** How far a read reaches: from the Monday five weeks before `now` (Minsk wall-clock ms) to 53 weeks after it. */
export function readWindow(now: number): { from: number; to: number } {
  return { from: mondayOf(now) - 35 * DAY, to: mondayOf(now) + 53 * 7 * DAY }
}

/**
 * The calendars a connection offers to show: the account's own, the default first, without any copy the planner made
 * there. A copy of the plan shown as an outside calendar would block the time of the very sessions it holds.
 */
export function ownCalendars(
  listing: readonly AccountCalendar[],
  sync: Pick<SyncState, 'calendars'>,
): AccountCalendar[] {
  const copies = new Set(Object.values(sync.calendars).map((row) => row.id))
  return listing.filter((c) => !copies.has(c.id)).toSorted((a, b) => Number(b.main) - Number(a.main))
}

/** The events of `read` that touch the stretch from `from` to `to`, for the shown calendars `ids` of `connection`. */
export function eventsIn(
  read: AccountRead,
  connection: string,
  ids: readonly string[],
  from: number,
  to: number,
): OtherEvent[] {
  return ids.flatMap((id) =>
    (read.events[id] ?? [])
      .filter((event) => event.s < to && event.e > from)
      .map((event) => ({ ...event, calendar: otherKey(connection, id) })),
  )
}

/**
 * The busy time of other calendars, as placement reads it: free events take none. Without `titled` every block is
 * untitled, which is what the server hands placement, so no agent's answer can carry a title.
 */
export function blocksOf(events: readonly AccountEvent[], titled: boolean): BusyBlock[] {
  return events
    .filter((event) => !event.free)
    .map((event) => ({
      title: titled ? event.title : '',
      s: event.s,
      e: event.e,
      ...(event.allDay ? { allDay: true } : {}),
    }))
    .toSorted((a, b) => a.s - b.s)
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const text = (value: unknown) => (typeof value === 'string' ? value : '')
const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : undefined)
const HEX = /^#[0-9a-f]{6}$/i
const ids = (value: unknown): string[] => (Array.isArray(value) ? value.filter((id) => typeof id === 'string') : [])
const colorOf = (value: unknown) => (typeof value === 'string' && HEX.test(value) ? value.toLowerCase() : null)

function parseCalendar(value: unknown): AccountCalendar[] {
  if (!isRecord(value) || !text(value.id)) return []
  return [{ id: text(value.id), name: text(value.name), color: colorOf(value.color), main: value.main === true }]
}

function parseEvent(value: unknown): AccountEvent[] {
  if (!isRecord(value)) return []
  const s = num(value.s)
  const e = num(value.e)
  if (s === undefined || e === undefined || e <= s) return []
  return [
    {
      title: text(value.title),
      s,
      e,
      ...(value.allDay === true ? { allDay: true } : {}),
      ...(value.free === true ? { free: true } : {}),
    },
  ]
}

/** One connection's read from a file; what is not part of one is left out, and a missing part reads as no read. */
export function parseAccountRead(value: unknown): AccountRead {
  if (!isRecord(value)) return { calendars: [], events: {}, failed: [], gone: [] }
  const events = isRecord(value.events)
    ? Object.fromEntries(
        Object.entries(value.events).map(([id, list]) => [id, Array.isArray(list) ? list.flatMap(parseEvent) : []]),
      )
    : {}
  return {
    calendars: Array.isArray(value.calendars) ? value.calendars.flatMap(parseCalendar) : [],
    events,
    from: num(value.from),
    to: num(value.to),
    readAt: num(value.readAt),
    error: typeof value.error === 'string' ? value.error : undefined,
    failed: ids(value.failed),
    gone: ids(value.gone),
  }
}

/** An entry of Google's calendar list, as the fields the reader asks for. */
export interface GoogleListEntry {
  id?: string | undefined
  summary?: string | undefined
  /** The name the person gave it in their list, over the calendar's own */
  summaryOverride?: string | undefined
  backgroundColor?: string | undefined
  /** `owner` for a calendar of the account's own; others were shared with it */
  accessRole?: string | undefined
  primary?: boolean | undefined
  deleted?: boolean | undefined
}

/** A calendar of Google's list as an account calendar; null for one the account does not own. */
export function accountCalendarOfGoogle(entry: GoogleListEntry): AccountCalendar | null {
  if (!entry.id || entry.deleted === true || entry.accessRole !== 'owner') return null
  return {
    id: entry.id,
    name: entry.summaryOverride || entry.summary || entry.id,
    color: colorOf(entry.backgroundColor),
    main: entry.primary === true,
  }
}

/** A wall-clock string, or a bare day, as ms; a day is its midnight. */
const msOf = (wall: string) => parseLocal(wall.length === 10 ? `${wall}T00:00` : wall)

function eventOf(title: string, start: string | null, end: string | null, allDay: boolean, free: boolean) {
  if (!start || !end) return null
  const s = msOf(allDay ? start.slice(0, 10) : start)
  const e = msOf(allDay ? end.slice(0, 10) : end)
  if (!(e > s)) return null
  const event: AccountEvent = { title, s, e }
  if (allDay) event.allDay = true
  if (free) event.free = true
  return event
}

/**
 * A Google event, one repeat of a series included, as an account event; null for a cancelled one and for an invitation
 * the owner declined, which Google keeps in the calendar.
 */
export function accountEventOfGoogle(item: GoogleEvent): AccountEvent | null {
  if (item.status === 'cancelled') return null
  if (item.attendees?.some((a) => a.self === true && a.responseStatus === 'declined')) return null
  const allDay = Boolean(item.start?.date)
  return eventOf(item.summary ?? '', wallOf(item.start), wallOf(item.end), allDay, item.transparency === 'transparent')
}

/** A calendar as Graph lists it, as the fields the reader asks for. */
export interface GraphCalendar {
  id?: string | undefined
  name?: string | undefined
  hexColor?: string | undefined
  isDefaultCalendar?: boolean | undefined
  owner?: { address?: string | undefined } | null | undefined
}

/**
 * A calendar of Graph's list as an account calendar; null for one whose owner is not `owner`, the account's address,
 * as a calendar another person shared is.
 */
export function accountCalendarOfOutlook(calendar: GraphCalendar, owner: string | null): AccountCalendar | null {
  if (!calendar.id) return null
  const address = calendar.owner?.address ?? null
  if (owner !== null && address !== null && address.toLowerCase() !== owner.toLowerCase()) return null
  return {
    id: calendar.id,
    name: calendar.name || calendar.id,
    color: colorOf(calendar.hexColor),
    main: calendar.isDefaultCalendar === true,
  }
}

/**
 * An event of Graph's calendar view, read on the plan's clock, as an account event; null for a cancelled one and for an
 * invitation the owner declined but kept in the calendar.
 */
export function accountEventOfOutlook(item: GraphEvent): AccountEvent | null {
  if (item.isCancelled === true || item.responseStatus?.response === 'declined') return null
  const allDay = item.isAllDay === true
  return eventOf(
    item.subject ?? '',
    outlookWall(item.start, allDay),
    outlookWall(item.end, allDay),
    allDay,
    item.showAs === 'free',
  )
}
