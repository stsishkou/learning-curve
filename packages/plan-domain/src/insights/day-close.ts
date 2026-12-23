import { DAY, mondayOf, parseLocal, startOfDay } from '../core/dates'
import { isDone, isSession, plannedHours } from '../core/progress'
import { studyDayOf, windowsByDay } from '../core/study-window'
import type { Plan, PlanEvent } from '../core/types'
import { streakShown, weekBar, weekPaused } from './streak'
import { NIGHT_ENDS } from './study-hours'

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
  /** Start of the study day closed, Minsk wall-clock ms: the evening before, a little after midnight */
  day: number
  sessions: number
  /** Done and not skipped */
  done: number
  skipped: number
  /** Over and neither done nor skipped */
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
 * The study day a moment is of, as the day limit counts it (`studyDayOf`): the evening before after midnight inside a
 * window that crosses it; and, for the close, the evening before until NIGHT_ENDS, since the owner studies past
 * midnight without a window that says so.
 */
function studyDays(plan: Plan): (t: number) => number {
  const byDay = windowsByDay(plan.meta.studyTime ?? [])
  return (t) => {
    const day = studyDayOf(t, byDay)
    return day === startOfDay(t) && t - day < NIGHT_ENDS * 60_000 ? day - DAY : day
  }
}

/**
 * The close of the study day `now` is in, once its session that ends last is answered (done or skipped) and no session
 * of the day without an answer is still to come: never by the clock alone, since a person may study the day's sessions
 * hours after their planned end (REW-close-when). Null before that, and on a day without sessions.
 */
export function dayClose(plan: Plan, now: number): DayClose | null {
  const dayOf = studyDays(plan)
  const day = dayOf(now)
  const sessions = plan.events.filter(isSession)
  const isToday = (e: PlanEvent) => dayOf(parseLocal(e.start)) === day
  const today = sessions.filter(isToday)
  const last = today.reduce<PlanEvent | null>((late, e) => (late === null || e.end > late.end ? e : late), null)
  if (last?.done !== true) return null
  const unanswered = today.filter((e) => e.done !== true)
  if (unanswered.some((e) => parseLocal(e.end) > now)) return null
  const open = sessions
    .filter((e) => e.done !== true && dayOf(parseLocal(e.start)) > day)
    .toSorted((a, b) => a.start.localeCompare(b.start))
  const tomorrow = open.filter((e) => dayOf(parseLocal(e.start)) === day + DAY)
  const [first] = tomorrow
  const monday = mondayOf(day)
  return {
    day,
    sessions: today.length,
    done: today.filter(isDone).length,
    skipped: today.filter((e) => e.skipped === true).length,
    open: unanswered.length,
    hours: today.filter(isDone).reduce((sum, e) => sum + plannedHours(e), 0),
    tomorrow: first
      ? { sessions: tomorrow.length, hours: tomorrow.reduce((sum, e) => sum + plannedHours(e), 0), first: ahead(first) }
      : null,
    next: first || !open[0] ? null : ahead(open[0]),
    weekMet:
      streakShown(plan) &&
      !weekPaused(plan, monday) &&
      weekBar(plan, monday).met &&
      !weekBar(plan, monday, isToday).met,
  }
}
