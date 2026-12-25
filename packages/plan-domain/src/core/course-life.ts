import { parseLocal } from './dates'
import { isSystemCalendar } from './kinds'
import { isSession } from './progress'
import type { Plan, PlanCalendar, PlanEvent } from './types'

/** Where a course stands in its life (`docs/specs/course-life.md`). */
export type CourseState = 'active' | 'upcoming' | 'done' | 'aside'

/** The states in the order a list shows them: what is under way first, what is over last. */
export const COURSE_STATES: readonly CourseState[] = ['active', 'upcoming', 'done', 'aside']

/** The sessions that make a course: study, labs and checkpoints, not the reviews that follow a finish. */
export const courseSessions = (plan: Plan, calendar: string): PlanEvent[] =>
  plan.events.filter((e) => e.calendar === calendar && isSession(e) && e.kind !== 'review')

/**
 * The courses finished (LIFE-state): each session that is not a review done or skipped, and one at least done. The card
 * of a finish and the logbook read the same rule.
 */
export function finishedCourseIds(plan: Plan): ReadonlySet<string> {
  const byCalendar = new Map<string, PlanEvent[]>()
  for (const e of plan.events) {
    if (isSession(e) && e.kind !== 'review') byCalendar.set(e.calendar, [...(byCalendar.get(e.calendar) ?? []), e])
  }
  return new Set(
    [...byCalendar].flatMap(([calendar, events]) =>
      events.every((e) => e.done === true) && events.some((e) => !e.skipped) ? [calendar] : [],
    ),
  )
}

/** The courses that are over, finished or set aside: the ones no list, forecast or budget counts (LIFE-counts). */
export const overCourseIds = (plan: Plan): ReadonlySet<string> =>
  new Set([...finishedCourseIds(plan), ...plan.calendars.filter((c) => c.aside !== undefined).map((c) => c.id)])

/** A course's state at `now` (Minsk wall-clock ms): set aside if the person said so, else read from its sessions. */
export function courseState(
  plan: Plan,
  calendar: PlanCalendar,
  now: number,
  finished = finishedCourseIds(plan),
): CourseState {
  if (calendar.aside !== undefined) return 'aside'
  if (finished.has(calendar.id)) return 'done'
  const sessions = courseSessions(plan, calendar.id)
  if (sessions.some((e) => e.done === true)) return 'active'
  const first = sessions.map((e) => e.start).toSorted()[0]
  return first === undefined || parseLocal(first) >= now ? 'upcoming' : 'active'
}

export interface CourseInState {
  calendar: PlanCalendar
  state: CourseState
}

/** Every course, not «Личное», in the order of the list it is in, with its state. */
export function courseStates(plan: Plan, now: number): CourseInState[] {
  const finished = finishedCourseIds(plan)
  return plan.calendars
    .filter((c) => !isSystemCalendar(c.id))
    .map((calendar) => ({ calendar, state: courseState(plan, calendar, now, finished) }))
}
