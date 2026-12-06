import {
  DAY,
  HISTORY_LIMIT,
  feedAddress,
  isCalendarProvider,
  isPlan,
  parseChange,
  parseLocal,
  ymd,
  type CalendarProvider,
  type Plan,
  type PlanChange,
} from '@lc/plan-domain'
import type { FreeTimeQuery, HistoryQuery } from '@lc/plan-domain/protocol'
import { defaultStudyHours, parseRebalanceRequest, type RebalanceRequest } from '@lc/plan-domain/rebalance'

import type { PlanFileSave } from './services/library'

/** The longest stretch of busy time read at once: a month grid is six weeks */
const MAX_WINDOW = 62 * DAY
/** The longest OAuth client id or secret kept */
const MAX_CLIENT = 300

const record = (value: unknown): Record<string, unknown> => {
  if (typeof value !== 'object' || value === null) throw new Error('An object is required')
  return { ...value }
}

const text = (value: unknown, name: string): string => {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${name} is required`)
  return value.trim()
}

const optional = (value: unknown) => (typeof value === 'string' && value ? value : undefined)

/** The fields of an object, or none for anything else: a missing field is then reported by its own message. */
const fields = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null ? { ...value } : {}

/** The changes of an update to store: a list of at least one, each read by `parseChange`. */
export function parseChanges(input: unknown): PlanChange[] {
  if (!Array.isArray(input) || !input.length) throw new Error('Changes are required')
  return input.map(parseChange)
}

/** A step of the history to move to: a whole number from 0. */
export function parseCursor(input: unknown): number {
  if (typeof input !== 'number' || !Number.isInteger(input) || input < 0) throw new Error('A step is required')
  return input
}

/** A whole number from `min` to `max`, given as a number or as the text of a query parameter; none when left out */
function whole(value: unknown, name: string, min: number, max: number): number | undefined {
  if (value === undefined || value === '') return undefined
  const n = typeof value === 'string' ? Number(value) : value
  if (typeof n !== 'number' || !Number.isInteger(n) || n < min || n > max) {
    throw new Error(`${name} must be a whole number from ${min} to ${max}`)
  }
  return n
}

/** A count from 1 to the history's length */
const stepCount = (value: unknown, name: string) => whole(value, name, 1, HISTORY_LIMIT)

/** A day, YYYY-MM-DD, that the calendar has; none when left out */
function calendarDay(value: unknown, name: string): string | undefined {
  if (value === undefined || value === '') return undefined
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || ymd(parseLocal(`${value}T00:00`)) !== value) {
    throw new Error(`${name} must be a day, YYYY-MM-DD`)
  }
  return value
}

/** What a history report lists, from a tool's arguments or a route's query: after `since`, the newest `last`. */
export function parseHistoryQuery(input: unknown): HistoryQuery {
  const { since, last, changes } = fields(input)
  if (since !== undefined && typeof since !== 'string') throw new Error('since must be an ISO date and time')
  return {
    since: optional(since),
    last: stepCount(last, 'last'),
    changes: changes === true || changes === '1' || changes === 'true',
  }
}

/** An undo or a redo: the cursor the history was read at, and how many steps, one when not given. */
export function parseHistoryStep(input: unknown): { cursor: number; steps: number } {
  const { cursor, steps } = fields(input)
  return { cursor: parseCursor(cursor), steps: stepCount(steps, 'steps') ?? 1 }
}

/** A move along the history over HTTP: the step to go to, and the cursor the history was read at. */
export function parseHistoryTravel(input: unknown): { to: number; cursor: number } {
  const { to, cursor } = fields(input)
  return { to: parseCursor(to), cursor: parseCursor(cursor) }
}

/**
 * What free time to look for, from a tool's arguments or a route's query: a length of 5 minutes to 12 hours, or an
 * event to find a new time for, over 1 to 90 days, at most 10 offers.
 */
export function parseFreeTimeQuery(input: unknown): FreeTimeQuery {
  const { minutes, uid, from, days, count, hour } = fields(input)
  if (uid !== undefined && typeof uid !== 'string') throw new Error('uid must be the uid of an event')
  const query: FreeTimeQuery = {
    minutes: whole(minutes, 'minutes', 5, 720),
    uid: optional(uid),
    from: calendarDay(from, 'from'),
    days: whole(days, 'days', 1, 90),
    count: whole(count, 'count', 1, 10),
    hour: whole(hour, 'hour', 0, 23),
  }
  if (query.minutes === undefined && query.uid === undefined) throw new Error('minutes or uid is required')
  return query
}

/** The longest line a quick add reads */
const QUICK_MAX = 500

/**
 * The line of a quick add and the calendar it may name, from a request body: JSON `{ "text", "calendar" }` when its
 * type says so, else the whole body as the line.
 */
export function parseQuickLine(body: string, type: string | null): { text: string; calendar: string | undefined } {
  const json = type?.includes('json') === true
  const value: unknown = json ? JSON.parse(body) : { text: body }
  const { text: line, calendar } = fields(value)
  if (typeof line !== 'string' || !line.trim()) throw new Error('text is required: a title and a time')
  if (line.length > QUICK_MAX) throw new Error(`text must be at most ${QUICK_MAX} characters`)
  if (calendar !== undefined && typeof calendar !== 'string') throw new Error('calendar must be the id of a calendar')
  return { text: line.trim(), calendar: optional(calendar) }
}

/** The stretch of busy time to read, between two Minsk wall-clock moments at most 62 days apart. */
export function parseBusyWindow(input: unknown): { from: number; to: number } {
  if (typeof input !== 'object' || input === null || !('from' in input) || !('to' in input)) {
    throw new Error('A window is required')
  }
  const { from, to } = input
  if (typeof from !== 'number' || typeof to !== 'number' || !(to > from) || to - from > MAX_WINDOW) {
    throw new Error('A window of at most two months is required')
  }
  return { from, to }
}

/** A busy-calendar address as it is fetched (`webcal:` read as https), or null to forget the one set. */
export function parseBusyAddress(input: unknown): string | null {
  if (input === null) return null
  const valid = typeof input === 'string' ? feedAddress(input) : null
  if (!valid) throw new Error('An https or webcal address of an iCal file is required')
  return valid
}

/** A file of the library and, optionally, one of its versions. */
export function parseFileRef(input: unknown): { id: string; version: string | undefined } {
  const { id, version } = record(input)
  return { id: text(id, 'id'), version: optional(version) }
}

/** A plan to keep in the library, with its name and, optionally, the file it adds a version to and a note. */
export function parseFileSave(input: unknown): PlanFileSave {
  const { id, name, plan, note } = record(input)
  if (!isPlan(plan)) throw new Error('A plan is required')
  return { id: optional(id), name: text(name, 'name'), plan, note: optional(note) }
}

/** A file of the library and its new name. */
export function parseFileRename(input: unknown): { id: string; name: string } {
  const { id, name } = record(input)
  return { id: text(id, 'id'), name: text(name, 'name') }
}

/**
 * The plan in view and a re-balance request for one of its calendars, checked against that plan; `options`: the ways
 * to get more from it are wanted too.
 */
export function parseRebalanceInput(input: unknown): { plan: Plan; request: RebalanceRequest; options: boolean } {
  if (typeof input !== 'object' || input === null || !('plan' in input) || !isPlan(input.plan)) {
    throw new Error('A plan is required')
  }
  const request = 'request' in input ? input.request : undefined
  const options = 'options' in input && input.options === true
  return { plan: input.plan, request: parseRebalanceRequest(request, input.plan), options }
}

/**
 * A re-balance asked for by a tool or a route, checked against the plan as the dialog's request is: `calendar` and
 * `from`; `mode` with `perDay` or `deadline`; `overBudget`; the room as `hoursFrom`, `hoursTo` (the plan's usual hours
 * fill the one left out) and `days`. Named hours or days take the sessions outside them in, unless `keepOutside`.
 */
export function parseRebalanceArgs(input: unknown, plan: Plan): RebalanceRequest {
  const { calendar, from, mode, perDay, deadline, overBudget, hoursFrom, hoursTo, days, keepOutside } = fields(input)
  const usual = defaultStudyHours(plan)
  const hours =
    hoursFrom === undefined && hoursTo === undefined
      ? undefined
      : { from: hoursFrom ?? usual.from, to: hoursTo ?? usual.to }
  // Left out, the plan decides: its own study time, or hours and days named here, take the sessions in.
  const intoHours = keepOutside === true ? false : undefined
  return parseRebalanceRequest(
    { calendar, from, deadline, overBudget, target: { mode, perDay }, hours, days, intoHours },
    plan,
  )
}

/** A calendar app the plan can be kept in, named in a route or a request. */
export function parseProvider(input: unknown): CalendarProvider {
  if (!isCalendarProvider(input)) throw new Error('Unknown calendar app')
  return input
}

/** The held edits of a calendar app to decide on: the app, and the inbox ids of at least one edit. */
export function parseProposalIds(input: unknown): { provider: CalendarProvider; ids: string[] } {
  const { provider, ids } = fields(input)
  if (!Array.isArray(ids) || !ids.length || !ids.every((id) => typeof id === 'string')) {
    throw new Error('Proposal ids are required')
  }
  return {
    provider: parseProvider(provider),
    ids: ids.filter((id): id is string => typeof id === 'string'),
  }
}

/**
 * A person's own OAuth client for a calendar app, as given: the sign-in keeps it trimmed. The id and the secret are
 * at most 300 characters each.
 */
export function parseCalendarClient(input: unknown): { provider: CalendarProvider; id: string; secret: string } {
  const { provider, id, secret } = fields(input)
  if (typeof id !== 'string' || typeof secret !== 'string' || !id.trim() || !secret.trim()) {
    throw new Error('A client id and secret are required')
  }
  if (id.length > MAX_CLIENT || secret.length > MAX_CLIENT) throw new Error('The client id or secret is too long')
  return { provider: parseProvider(provider), id, secret }
}
