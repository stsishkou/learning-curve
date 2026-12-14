import { DAY, mondayOf, parseLocal, startOfDay } from '../core/dates'
import { isDone, isSession, plannedHours } from '../core/progress'
import type { Plan, PlanEvent } from '../core/types'
import { weekBar } from './streak'

/** A session ahead, as the close names it */
export interface SessionAhead {
  /** Minsk wall-clock ms */
  start: number
  title: string
  calendar: string
}

/** Tomorrow's open sessions: how many, their hours, and the first */
export interface DayAhead {
  sessions: number
  hours: number
  first: SessionAhead
}

/** The day's close (`docs/specs/rewards.md`): what today held and what comes next. Hours as planned. */
export interface DayClose {
  /** Start of today, Minsk wall-clock ms */
  day: number
  sessions: number
  /** Done and not skipped */
  done: number
  skipped: number
  /** Neither done nor skipped */
  open: number
  /** As planned, of the done */
  hours: number
  /** Tomorrow's open sessions; null when tomorrow has none */
  tomorrow: DayAhead | null
  /** The first open session after tomorrow, when tomorrow has none; null when nothing is ahead */
  next: SessionAhead | null
  /** Today's work made the current week meet its bar */
  weekMet: boolean
}

const ahead = (e: PlanEvent): SessionAhead => ({ start: parseLocal(e.start), title: e.title, calendar: e.calendar })

/**
 * The close of today, once its session that ends last is answered (done or skipped): never by the clock alone, since
 * a person may study the day's sessions hours after their planned end (REW-close-when). Null before that, and on a day
 * without sessions.
 */
export function dayClose(plan: Plan, now: number): DayClose | null {
  const day = startOfDay(now)
  const sessions = plan.events.filter(isSession)
  const isToday = (e: PlanEvent) => startOfDay(parseLocal(e.start)) === day
  const today = sessions.filter(isToday)
  const last = today.reduce<PlanEvent | null>((late, e) => (late === null || e.end > late.end ? e : late), null)
  if (last?.done !== true) return null
  const open = sessions
    .filter((e) => e.done !== true && parseLocal(e.start) >= day + DAY)
    .toSorted((a, b) => a.start.localeCompare(b.start))
  const tomorrow = open.filter((e) => parseLocal(e.start) < day + 2 * DAY)
  const [first] = tomorrow
  const monday = mondayOf(now)
  return {
    day,
    sessions: today.length,
    done: today.filter(isDone).length,
    skipped: today.filter((e) => e.skipped === true).length,
    open: today.filter((e) => e.done !== true).length,
    hours: today.filter(isDone).reduce((sum, e) => sum + plannedHours(e), 0),
    tomorrow: first
      ? { sessions: tomorrow.length, hours: tomorrow.reduce((sum, e) => sum + plannedHours(e), 0), first: ahead(first) }
      : null,
    next: first || !open[0] ? null : ahead(open[0]),
    weekMet: weekBar(plan, monday).met && !weekBar(plan, monday, isToday).met,
  }
}
