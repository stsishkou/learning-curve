import { DAY, HOUR, parseLocal, startOfDay } from './dates'
import { isCountedRoutine, isStudy } from './kinds'
import { repeatDays } from './recurrence'
import type { Plan, PlanEvent } from './types'

export interface Occurrence extends PlanEvent {
  /** wall-clock ms */
  s: number
  e: number
}

/**
 * The days an all-day event covers, as wall-clock ms: from 00:00 of its first day to 00:00 after its last. A deadline
 * stored with its end equal to its start is that one day.
 */
export function allDaySpan(event: { start: string; end: string }): { s: number; e: number } {
  const s = startOfDay(parseLocal(event.start))
  return { s, e: Math.max(startOfDay(parseLocal(event.end)), s + DAY) }
}

/** 00:00 of every day a span touches. */
export function daysOf(span: { s: number; e: number }): number[] {
  const days: number[] = []
  for (let d = startOfDay(span.s); d < Math.max(span.e, span.s + 1); d += DAY) days.push(d)
  return days
}

/** Events (including the repeats of a weekly rule and all-day items) that overlap [from, to). */
export function occurrences(plan: Plan, from: number, to: number, hidden: ReadonlySet<string>): Occurrence[] {
  const out: Occurrence[] = []
  for (const ev of plan.events) {
    if (hidden.has(ev.calendar)) continue
    const { s, e } = ev.allDay ? allDaySpan(ev) : { s: parseLocal(ev.start), e: parseLocal(ev.end) }
    if (ev.rrule) {
      const duration = e - s
      const timeOfDay = s - startOfDay(s)
      // A repeat that began before the range may still reach into it.
      const first = startOfDay(from) - Math.floor((timeOfDay + duration - 1) / DAY) * DAY
      for (const d of repeatDays(ev, first, to)) {
        if (d + timeOfDay + duration > from) out.push({ ...ev, s: d + timeOfDay, e: d + timeOfDay + duration })
      }
    } else if (ev.allDay) {
      if (s < to && e > startOfDay(from)) out.push({ ...ev, s, e })
    } else if (s < to && e > from) {
      out.push({ ...ev, s, e })
    }
  }
  return out.toSorted((a, b) => a.s - b.s)
}

const NO_CALENDARS: ReadonlySet<string> = new Set()

/**
 * The busy events that share time with a slot (wall-clock ms), in every calendar: timed ones, and all-day ones on
 * the days they cover. `exceptUid` leaves the event itself out when the slot is its own. Free time blocks nothing,
 * and a day set apart is not an overlap: the day itself is away, which the rule of days off says.
 */
export const overlapping = (plan: Plan, slot: { s: number; e: number }, exceptUid?: string): Occurrence[] =>
  occurrences(plan, slot.s, slot.e, NO_CALENDARS).filter(
    (o) => o.uid !== exceptUid && o.availability !== 'free' && o.away === undefined && o.s < slot.e && slot.s < o.e,
  )

export const durationHours = (o: Occurrence) => (o.e - o.s) / HOUR

/**
 * What counts toward the weekly budget and the day limit: study (`isStudy`, which no repeat is) and a routine with
 * "counts toward my weekly hours" on (`isCountedRoutine`). The one rule every sum of planned hours follows.
 */
export const countsToBudget = (o: Occurrence) => isStudy(o) || isCountedRoutine(o)

export const planStart = (plan: Plan) =>
  parseLocal(plan.events.reduce((min, e) => (e.start < min ? e.start : min), '9999-12-31'))

export interface Lane {
  /** 0-based column inside a group of overlapping events */
  lane: number
  /** number of columns that group needs */
  lanes: number
}

/** Side-by-side columns for the timed events of one day, so overlapping events stay visible. */
export function layoutLanes(items: Occurrence[]): Map<Occurrence, Lane> {
  const result = new Map<Occurrence, Lane>()
  let group: Occurrence[] = []
  let groupEnd = -Infinity
  let laneEnds: number[] = []
  const flush = () => {
    for (const o of group) {
      const lane = result.get(o)
      if (lane) lane.lanes = laneEnds.length
    }
  }
  for (const o of items.toSorted((a, b) => a.s - b.s || b.e - a.e)) {
    if (o.s >= groupEnd) {
      flush()
      group = []
      laneEnds = []
      groupEnd = -Infinity
    }
    let lane = laneEnds.findIndex((end) => end <= o.s)
    if (lane === -1) lane = laneEnds.length
    laneEnds[lane] = o.e
    groupEnd = Math.max(groupEnd, o.e)
    group.push(o)
    result.set(o, { lane, lanes: 1 })
  }
  flush()
  return result
}
