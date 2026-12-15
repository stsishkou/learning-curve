import type { PlanChange } from '../core/changes'
import { DAY, parseLocal, startOfDay } from '../core/dates'
import { isDone, isSession, plannedHours } from '../core/progress'
import type { Plan, PlanEvent } from '../core/types'
import { courseTarget, type Target } from './schedule'

/** On load, a finish older than this many days shows no card (REW-finish-arrived) */
export const FINISH_RECENT_DAYS = 7

/** A finished course, with what its card says (`docs/specs/rewards.md`). Days are Minsk wall-clock ms. */
export interface CourseFinish {
  calendar: string
  /** The calendar and the uid of its last session: a card closed under this key stays closed */
  key: string
  /** The day of its first session, and of its last done session */
  first: number
  last: number
  /** Done and not skipped, and skipped */
  sessions: number
  skipped: number
  /** As planned, of the done sessions */
  hours: number
  /** Hours really spent on the done sessions, when every one of them has its time; otherwise null */
  logged: number | null
  target: Target | null
  /**
   * Calendar days from the last day to the target's own day: above 0 before it, 0 on it, below 0 after it. Not the
   * schedule's gap (`gapTo`), which counts to the day before a deadline: the card names the days as a calendar does.
   */
  toTarget: number | null
}

/**
 * The sessions a change answers: those it marks done, or done and skipped. A page that sent it knows the finish it
 * makes is its own, and only that one bursts (REW-finish-burst).
 */
export function answeredBy(change: PlanChange): string[] {
  if (change.type === 'event.patch') return change.patch?.done === true ? [change.uid] : []
  if (change.type === 'events.done') return change.done ? change.uids : []
  return change.type === 'session.finish' ? [change.uid] : []
}

/**
 * Every finished course: a calendar with a session that is not a review, each such session done or skipped, and one
 * at least done. Reviews still ahead do not keep a course open; they are the course's after-care.
 */
export function courseFinishes(plan: Plan): CourseFinish[] {
  const byCalendar = new Map<string, PlanEvent[]>()
  for (const e of plan.events) {
    if (isSession(e) && e.kind !== 'review') byCalendar.set(e.calendar, [...(byCalendar.get(e.calendar) ?? []), e])
  }
  return [...byCalendar].flatMap(([calendar, events]) => {
    if (events.some((e) => e.done !== true)) return []
    const sorted = events.toSorted((a, b) => a.start.localeCompare(b.start))
    const done = sorted.filter(isDone)
    const [first] = sorted
    const lastSession = sorted.at(-1)
    const lastDone = done.at(-1)
    if (!first || !lastSession || !lastDone) return []
    const last = startOfDay(parseLocal(lastDone.start))
    const target = courseTarget(plan, calendar)
    const logged = done.every((e) => e.actual !== undefined)
      ? done.reduce((sum, e) => sum + (e.actual ?? 0) / 60, 0)
      : null
    return [
      {
        calendar,
        key: `${calendar}:${lastSession.uid}`,
        first: startOfDay(parseLocal(first.start)),
        last,
        sessions: done.length,
        skipped: sorted.length - done.length,
        hours: done.reduce((sum, e) => sum + plannedHours(e), 0),
        logged,
        target,
        toTarget: target === null ? null : Math.round((parseLocal(`${target.day}T00:00`) - last) / DAY),
      },
    ]
  })
}
