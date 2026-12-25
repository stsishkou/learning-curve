import {
  DAY,
  HISTORY_LIMIT,
  feedAddress,
  isCalendarProvider,
  isConnectionId,
  isPlan,
  parseChange,
  parseLocal,
  TIDY_RECIPES,
  ymd,
  type CalendarProvider,
  type Plan,
  type PlanChange,
  type TidyRecipe,
} from '@lc/plan-domain'
import { isShareLevel } from '@lc/plan-domain/ics'
import { parseLevers, type WhatIfLever } from '@lc/plan-domain/insights'
import type { FreeTimeQuery, HistoryQuery } from '@lc/plan-domain/protocol'
import { defaultStudyHours, parseRebalanceRequest, type RebalanceRequest } from '@lc/plan-domain/rebalance'
import type { CalendarChoice } from '@lc/plan-domain/sync'

import type { PlanFileSave } from './services/library'
import type { PushInput } from './services/push'
import type { ShareInput } from './services/shares'

/** The longest stretch of busy time read at once: a month grid is six weeks */
const MAX_WINDOW = 62 * DAY
/** The longest OAuth client id or secret kept */
const MAX_CLIENT = 300
/** The most plan calendars one choice names */
const MAX_CHOSEN = 200
/** The longest calendar id an app hands out, with room: Graph's run to about two hundred characters */
const MAX_ID = 512

const record = (value: unknown): Record<string, unknown> => {
  if (typeof value !== 'object' || value === null) throw new Error('An object is required')
  return { ...value }
}

const text = (value: unknown, name: string): string => {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${name} is required`)
  return value.trim()
}

const optional = (value: unknown) => (typeof value === 'string' && value ? value : undefined)

/** The revision of the plan a call was worked out on, when it names one */
const revision = (value: unknown) => (value === undefined ? undefined : text(value, 'The revision'))

/** The fields of an object, or none for anything else: a missing field is then reported by its own message. */
const fields = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null ? { ...value } : {}

/** The changes of an update to store: a list of at least one, each read by `parseChange`. */
export function parseChanges(input: unknown): PlanChange[] {
  if (!Array.isArray(input) || !input.length) throw new Error('Changes are required')
  return input.map(parseChange)
}

/** The changes of a preview with the revision of the plan they were worked out on. */
export function parseChangesOver(input: unknown): { changes: PlanChange[]; over: string } {
  const { changes, over } = fields(input)
  return { changes: parseChanges(changes), over: text(over, 'The revision') }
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

/** An undo or a redo: the revision the history was read at, and how many steps, one when not given. */
export function parseHistoryStep(input: unknown): { over: string; steps: number } {
  const { revision: over, steps } = fields(input)
  return { over: text(over, 'The revision'), steps: stepCount(steps, 'steps') ?? 1 }
}

/** A move along the history over HTTP: the step to go to, and the revision the history was read at. */
export function parseHistoryTravel(input: unknown): { to: number; over: string } {
  const { to, revision: over } = fields(input)
  return { to: parseCursor(to), over: text(over, 'The revision') }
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

/**
 * A step of the history to move to or fold up to, with the revision of the plan it was picked or previewed on when it
 * names one.
 */
export function parseCursorOver(input: unknown): { cursor: number; over: string | undefined } {
  const { cursor, over } = fields(input)
  return { cursor: parseCursor(cursor), over: revision(over) }
}

/** What a tidy of the history takes, a list of its recipes, with the revision of the plan it was picked on. */
export function parseTidyRecipes(input: unknown): { recipes: TidyRecipe[]; over: string | undefined } {
  const { recipes, over } = fields(input)
  if (!Array.isArray(recipes)) throw new Error('Recipes are required')
  return {
    recipes: recipes.map((item: unknown) => {
      const recipe = TIDY_RECIPES.find((known) => known === item)
      if (!recipe) throw new Error('Unknown recipe')
      return recipe
    }),
    over: revision(over),
  }
}

/**
 * A step of the history and the name to give it, with the revision of the plan it was named on: an empty name takes
 * the name off.
 */
export function parseStepName(input: unknown): { index: number; name: string; over: string | undefined } {
  const { index, name, over } = fields(input)
  if (typeof name !== 'string') throw new Error('A name is required')
  return { index: parseCursor(index), name, over: revision(over) }
}

/** The levers of a what-if to work out. */
export function parseWhatIf(input: unknown): WhatIfLever[] {
  return parseLevers(fields(input).levers)
}

/** The levers of a what-if to keep, the name of the step they make and the revision they were worked out on. */
export function parseWhatIfKeep(input: unknown): { levers: WhatIfLever[]; name: string; over: string | undefined } {
  const { levers, name, over } = fields(input)
  return { levers: parseLevers(levers), name: text(name, 'A name'), over: revision(over) }
}

/** A road not taken, by its id. */
export function parseRoadId(input: unknown): string {
  return text(input, 'The road')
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

/** A course address to read: any string; whether it is a web address is the read's to say. */
export function parseIntakeAddress(input: unknown): string {
  // The service refuses what is no address as an answer the person reads in their language, so nothing throws here.
  return typeof input === 'string' ? input : ''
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

/** A further course of `also` in the request's own words; anything else is left for the request to refuse. */
const courseFromTool = (course: unknown): unknown => {
  if (typeof course !== 'object' || course === null) return course
  const field = (name: string): unknown => (name in course ? Reflect.get(course, name) : undefined)
  return {
    calendar: field('calendar'),
    deadline: field('deadline'),
    target: { mode: field('mode'), perDay: field('perDay') },
  }
}

/**
 * A re-balance asked for by a tool or a route, checked against the plan as the dialog's request is: `calendar` and
 * `from`; `mode` with `perDay` or `deadline`; `overBudget`; the room as `hoursFrom`, `hoursTo` (the plan's usual hours
 * fill the one left out) and `days`. Named hours or days take the sessions outside them in, unless `keepOutside`.
 */
export function parseRebalanceArgs(input: unknown, plan: Plan): RebalanceRequest {
  const { calendar, from, mode, perDay, deadline, overBudget, hoursFrom, hoursTo, days, keepOutside, also, freeze } =
    fields(input)
  const { repair } = fields(input)
  const usual = defaultStudyHours(plan)
  const hours =
    hoursFrom === undefined && hoursTo === undefined
      ? undefined
      : { from: hoursFrom ?? usual.from, to: hoursTo ?? usual.to }
  // Left out, the plan decides: its own study time, or hours and days named here, take the sessions in.
  const intoHours = keepOutside === true ? false : undefined
  return parseRebalanceRequest(
    {
      calendar,
      from,
      deadline,
      overBudget,
      target: { mode, perDay },
      hours,
      days,
      intoHours,
      freeze,
      repair,
      also: Array.isArray(also) ? also.map(courseFromTool) : also,
    },
    plan,
  )
}

/** A calendar app the plan can be kept in, named in a route or a request. */
export function parseProvider(input: unknown): CalendarProvider {
  if (!isCalendarProvider(input)) throw new Error('Unknown calendar app')
  return input
}

/** A calendar connection by its id (`isConnectionId`): an app's name, alone or with a suffix. */
export function parseConnection(input: unknown): string {
  if (!isConnectionId(input)) throw new Error('Unknown calendar connection')
  return input
}

/** The held edits of a calendar connection to decide on: the connection, and the inbox ids of at least one edit. */
export function parseProposalIds(input: unknown): { connection: string; ids: string[] } {
  const { connection, ids } = fields(input)
  if (!Array.isArray(ids) || !ids.length || !ids.every((id) => typeof id === 'string')) {
    throw new Error('Proposal ids are required')
  }
  return {
    connection: parseConnection(connection),
    ids: ids.filter((id): id is string => typeof id === 'string'),
  }
}

const CHOICES: readonly CalendarChoice[] = ['two-way', 'one-way', 'off']

/**
 * What a calendar connection receives: a choice for each plan calendar named, at most 200, and whether new plan
 * calendars are sent. A calendar the plan does not have is kept, harmless, for when it comes back.
 */
export function parseCalendarChoices(input: unknown): {
  connection: string
  calendars: Record<string, CalendarChoice>
  sendNew: boolean
  shown: string[]
} {
  const { connection, calendars, sendNew, shown } = fields(input)
  if (typeof sendNew !== 'boolean' || typeof calendars !== 'object' || calendars === null) {
    throw new Error('Calendar choices are required')
  }
  const entries = Object.entries(calendars)
  if (entries.length > MAX_CHOSEN) throw new Error('Too many calendars chosen')
  const chosen: Record<string, CalendarChoice> = {}
  for (const [id, choice] of entries) {
    const known = CHOICES.find((c) => c === choice)
    if (!known || !id) throw new Error('Calendar choices are required')
    chosen[id] = known
  }
  if (!Array.isArray(shown) || shown.length > MAX_CHOSEN) throw new Error('The shown calendars are required')
  const ids = shown.filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= MAX_ID)
  if (ids.length !== shown.length) throw new Error('The shown calendars are required')
  return { connection: parseConnection(connection), calendars: chosen, sendNew, shown: ids }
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

/** The longest name of a shared calendar kept */
const MAX_SHARE_NAME = 80

/** A shared address as its owner sets it. A level that is not one is refused: a guess could show too much. */
export function parseShareInput(input: unknown): ShareInput {
  const { id, name, study, personal, locale } = record(input)
  if (!isShareLevel(study) || !isShareLevel(personal)) throw new Error('A level of sharing is required')
  return {
    ...(id === undefined ? {} : { id: text(id, 'id') }),
    name: text(name, 'The name').slice(0, MAX_SHARE_NAME),
    study,
    personal,
    locale: text(locale, 'The language'),
  }
}

export const parseShareId = (input: unknown): string => text(input, 'id')

/** The longest key or address a push subscription holds; a real one is a few hundred characters */
const MAX_PUSH_FIELD = 1024

/** A device's push address: https only, since the server calls it. */
export function parsePushEndpoint(input: unknown): string {
  const endpoint = text(input, 'The endpoint')
  if (endpoint.length > MAX_PUSH_FIELD || new URL(endpoint).protocol !== 'https:')
    throw new Error('The endpoint must be an https address')
  return endpoint
}

/** A browser's push subscription with the language and the lead its reminders come in. */
export function parsePushInput(input: unknown): PushInput {
  const { endpoint, p256dh, auth, locale, lead } = record(input)
  if (typeof lead !== 'number' || !Number.isInteger(lead) || lead < 0 || lead > 24 * 60)
    throw new Error('The lead is minutes')
  return {
    endpoint: parsePushEndpoint(endpoint),
    p256dh: text(p256dh, 'The key').slice(0, MAX_PUSH_FIELD),
    auth: text(auth, 'The secret').slice(0, MAX_PUSH_FIELD),
    locale: text(locale, 'The language').slice(0, 16),
    lead,
  }
}

/** The key of a conflict's pair, as an offer names it. */
export const parseConflictKey = (input: unknown): string => text(input, 'The conflict').slice(0, 256)

/** The one-time id of an offer held for a notification's Accept: `{ offer }`. */
export function parseOfferId(input: unknown): string {
  const { offer } = record(input)
  const id = text(offer, 'The offer')
  if (id.length > 64) throw new Error('The offer is not one')
  return id
}
