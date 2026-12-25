import type { BusyBlock } from '../core/busy'
import type { PlanChange } from '../core/changes'
import { HOUR, mondayOf, parseLocal, startOfDay, toLocalString, weekday, ymd } from '../core/dates'
import { daySlots } from '../core/free-slot'
import { ONWARD_DAYS } from '../core/place-onward'
import { isSession } from '../core/progress'
import { insideStudyTime, studyDayOf, windowsByDay } from '../core/study-window'
import type { Plan, PlanEvent, SessionMove } from '../core/types'
import { weeklyHours } from '../core/weekly-hours'

/** What brings the open sessions into the study hours (PL-hours-into) */
export interface IntoHours {
  /** The one change to show and store; none when no session found room */
  changes: PlanChange[]
  /** Sessions the study hours of the next weeks had no room for: they stay where they are */
  left: PlanEvent[]
}

/**
 * The open sessions still to start that stand outside the study hours of their own day (PL-hours-who), in date order.
 * None in a plan that keeps no study hours.
 */
export function outsideHours(plan: Plan, now: number): PlanEvent[] {
  const { studyTime } = plan.meta
  if (!studyTime?.length) return []
  const byDay = windowsByDay(studyTime)
  return plan.events
    .filter((e) => {
      if (!isSession(e) || e.done || e.rrule || e.allDay) return false
      const start = parseLocal(e.start)
      return (
        start > now &&
        byDay.has(weekday(studyDayOf(start, byDay))) &&
        !insideStudyTime(studyTime, start, parseLocal(e.end))
      )
    })
    .toSorted((a, b) => a.start.localeCompare(b.start))
}

/**
 * Brings those sessions into the study hours, each to the free slot of its own day nearest to its hour, else to the
 * first day after with room, never before the session of its course that comes first nor past the one that comes next.
 */
export function intoHours(plan: Plan, now: number, busy: BusyBlock[] = []): IntoHours {
  const outside = outsideHours(plan, now)
  const byDay = windowsByDay(plan.meta.studyTime ?? [])
  const hoursOf = weeklyHours(plan)
  const waiting = new Set(outside.map((e) => e.uid))
  let standing: Plan = { ...plan, events: plan.events.filter((e) => !waiting.has(e.uid)) }
  const moves: SessionMove[] = []
  const left: PlanEvent[] = []
  for (const event of outside) {
    const s = parseLocal(event.start)
    const length = parseLocal(event.end) - s
    const course = standing.events.filter((e) => e.calendar === event.calendar && isSession(e) && !e.done && !e.rrule)
    const moved = new Set(moves.map((move) => move.uid))
    // One already moved may stand later than this one did: it still comes first.
    const before = course.filter((e) => e.start < event.start || moved.has(e.uid)).map((e) => parseLocal(e.end))
    const after = course.filter((e) => e.start > event.start && !moved.has(e.uid)).map((e) => parseLocal(e.start))
    const from = Math.max(now, studyDayOf(s, byDay), ...before)
    const ceiling = Math.min(Infinity, ...after)
    let slot: { s: number; e: number } | null = null
    for (const found of daySlots(standing, {
      from,
      length,
      busy,
      days: ONWARD_DAYS,
      calendar: event.calendar,
      preferHour: (s - startOfDay(s)) / HOUR,
    })) {
      if (found.e > ceiling) break
      // A week that held these hours already may go on holding them, over its budget or not.
      if (!found.fits && found.weekHours > (hoursOf[ymd(mondayOf(found.s))] ?? 0)) continue
      slot = found
      break
    }
    if (!slot) {
      left.push(event)
      standing = { ...standing, events: [...standing.events, event] }
      continue
    }
    const move = { uid: event.uid, start: toLocalString(slot.s), end: toLocalString(slot.e) }
    moves.push(move)
    standing = { ...standing, events: [...standing.events, { ...event, start: move.start, end: move.end }] }
  }
  return { changes: moves.length ? [{ type: 'events.move', moves }] : [], left }
}
