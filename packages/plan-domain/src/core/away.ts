import { DAY_KIND_TITLES } from './away-events'
import { addDays, DAY, parseLocal, ymd } from './dates'
import { dayEntries, entryDays, switchesOf, type AwayDefaults, type AwayKind, type AwaySwitches } from './days'
import { isSystemCalendar } from './kinds'
import { daysOf, occurrences } from './occurrences'
import type { Plan, PlanEvent } from './types'

/** One item of time away on one day. */
export interface AwayDay {
  /** `YYYY-MM-DD` */
  day: string
  /** The entry's id or the event's uid */
  id: string
  kind: AwayKind
  /** The entry's name or the event's title; an entry without a name has none, and a screen names it by its kind */
  name?: string
  /** It keeps study off the day */
  blocks: boolean
  /** It counts as a day off */
  dayOff: boolean
}

const NO_CALENDARS: ReadonlySet<string> = new Set()
/** How far past the last event a repeat without an end still counts */
const AHEAD = 366 * DAY

const flags = (switches: AwaySwitches) => ({ blocks: !switches.study, dayOff: switches.dayOff })

/**
 * An all-day event that is time away: one of «Личное», or a busy one of any calendar, which blocks its days. A free
 * all-day event of a course, as a deadline, is not, and one drawn from an entry is counted with its entry.
 */
const isAwayEvent = (e: PlanEvent) =>
  e.allDay === true && e.away === undefined && (isSystemCalendar(e.calendar) || e.availability === 'busy')

/** The kind of time away an event is: its entry's, `busy`, or `note` for a free whole day of «Личное»; null when none. */
export const awayKindOf = (e: PlanEvent): AwayKind | null =>
  e.away ?? (isAwayEvent(e) ? (e.availability === 'busy' ? 'busy' : 'note') : null)

/** The switches of an event that is time away, over its kind's as the plan's Settings have them; null for any other. */
export function eventSwitches(plan: Plan, e: PlanEvent): AwaySwitches | null {
  const kind = awayKindOf(e)
  return kind === null ? null : switchesOf({ kind, dayOff: e.dayOff, study: e.study }, plan.meta.away)
}

/**
 * The days away from `from` to `to` (`YYYY-MM-DD`, both included), whatever calendars are shown: the days set apart
 * for every calendar and the all-day events of time away, each time a repeat comes. A pause of one course is the
 * course's own and is not here.
 */
export function awayDays(plan: Plan, from: string, to: string): Map<string, AwayDay[]> {
  const items: AwayDay[] = []
  for (const entry of dayEntries(plan)) {
    if (entry.calendars) continue
    for (const day of entryDays(entry)) {
      if (day < from || day > to) continue
      items.push({
        day,
        id: entry.id,
        kind: entry.kind,
        ...(entry.name === undefined ? {} : { name: entry.name }),
        ...flags(switchesOf(entry, plan.meta.away)),
      })
    }
  }
  const events = plan.events.filter(isAwayEvent)
  if (events.length) {
    const range = { s: parseLocal(`${from}T00:00`), e: parseLocal(`${addDays(to, 1)}T00:00`) }
    for (const o of occurrences({ ...plan, events }, range.s, range.e, NO_CALENDARS)) {
      const kind = o.availability === 'busy' ? 'busy' : 'note'
      const switches = flags(switchesOf({ kind, dayOff: o.dayOff, study: o.study }, plan.meta.away))
      for (const d of daysOf(o)) {
        if (d < range.s || d >= range.e) continue
        items.push({ day: ymd(d), id: o.uid, kind, name: o.title, ...switches })
      }
    }
  }
  const byDay = new Map<string, AwayDay[]>()
  for (const item of items.toSorted((a, b) => a.day.localeCompare(b.day))) {
    byDay.set(item.day, [...(byDay.get(item.day) ?? []), item])
  }
  return byDay
}

/**
 * Time away kept in a course's calendar: its busy all-day events and its personal events, the ones that do not repeat.
 * Each is offered a move to «Личное», where nothing is study and nothing is lost with a course; none is moved unasked.
 */
export function awayElsewhere(plan: Plan): PlanEvent[] {
  return plan.events
    .filter(
      (e) =>
        !isSystemCalendar(e.calendar) &&
        !e.rrule &&
        e.kind !== 'milestone' &&
        (e.kind === 'personal' || (e.allDay === true && e.availability === 'busy')),
    )
    .toSorted((a, b) => a.start.localeCompare(b.start))
}

/**
 * The days that count as a day off, `YYYY-MM-DD`: of the days set apart for every calendar and the events of time
 * away, the ones whose switch says so. What a week's budget is lowered by.
 */
export function budgetDaysOff(plan: Plan): ReadonlySet<string> {
  const entries = dayEntries(plan).filter((entry) => !entry.calendars && switchesOf(entry, plan.meta.away).dayOff)
  const days = new Set(entries.flatMap(entryDays))
  const events = plan.events.filter((e) => e.away === undefined && eventSwitches(plan, e)?.dayOff === true)
  if (!events.length) return days
  const from = Math.min(...events.map((e) => parseLocal(e.start)))
  const to = Math.max(...plan.events.map((e) => parseLocal(e.end))) + AHEAD
  for (const o of occurrences({ ...plan, events }, from, to, NO_CALENDARS)) {
    for (const d of daysOf(o)) days.add(ymd(d))
  }
  return days
}

/** The category time away goes out under in a calendar app, by kind: the one field every app shows beside busy or free */
export const AWAY_CATEGORIES: Readonly<Record<AwayKind, string>> = { ...DAY_KIND_TITLES, busy: 'Занято' }

/** What an event of time away tells a calendar app: its kind as a category, and the planner's switches, privately */
export interface AwayMark extends AwaySwitches {
  kind: AwayKind
  category: string
}

/** The mark of an event that is time away, with its kind's switches as `defaults` have them; null for any other. */
export function awayMarkOf(event: PlanEvent, defaults?: AwayDefaults): AwayMark | null {
  const kind = awayKindOf(event)
  if (kind === null) return null
  return {
    kind,
    category: AWAY_CATEGORIES[kind],
    ...switchesOf({ kind, dayOff: event.dayOff, study: event.study }, defaults),
  }
}

const flag = (text: string | undefined) => (text === 'true' ? true : text === 'false' ? false : null)

/** Switches written as `true`/`false` text, read back; null unless both are there. */
export function parseSwitchText(dayOff: string | undefined, study: string | undefined): AwaySwitches | null {
  const off = flag(dayOff)
  const open = flag(study)
  return off === null || open === null ? null : { dayOff: off, study: open }
}
