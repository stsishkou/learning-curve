import { addDays, parseLocal, ymd } from './dates'
import { blocksStudy, dayEntries, entryDays, type DayKind } from './days'
import { isSystemCalendar } from './kinds'
import { daysOf, occurrences } from './occurrences'
import type { Plan, PlanEvent } from './types'

/** Why a day is away: the kind of a day set apart, or `busy` for a busy all-day event. */
export type AwayKind = DayKind | 'busy'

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
}

const NO_CALENDARS: ReadonlySet<string> = new Set()

/**
 * An all-day event that is time away: one of «Личное», or a busy one of any calendar, which blocks its days. A free
 * all-day event of a course, as a deadline, is not, and one drawn from an entry is counted with its entry.
 */
const isAwayEvent = (e: PlanEvent) =>
  e.allDay === true && e.away === undefined && (isSystemCalendar(e.calendar) || e.availability === 'busy')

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
        blocks: blocksStudy(entry),
      })
    }
  }
  const events = plan.events.filter(isAwayEvent)
  if (events.length) {
    const range = { s: parseLocal(`${from}T00:00`), e: parseLocal(`${addDays(to, 1)}T00:00`) }
    for (const o of occurrences({ ...plan, events }, range.s, range.e, NO_CALENDARS)) {
      const busy = o.availability === 'busy'
      for (const d of daysOf(o)) {
        if (d < range.s || d >= range.e) continue
        items.push({ day: ymd(d), id: o.uid, kind: busy ? 'busy' : 'note', name: o.title, blocks: busy })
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
