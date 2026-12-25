import { finishedCourseIds } from './course-life'
import { isSystemCalendar } from './kinds'
import type { Plan, PlanCalendar } from './types'

/**
 * The courses that count, in order of priority (SC-queue-default, LIFE-counts): the ones the stored queue order names, as
 * it names them, then every other in the order of the Calendars list. «Личное», a finished course and a course set
 * aside are never in it: every reader that plans, forecasts or lists what is still to do goes through here.
 */
export function queueOrder(plan: Plan): PlanCalendar[] {
  const finished = finishedCourseIds(plan)
  const courses = plan.calendars.filter((c) => !isSystemCalendar(c.id) && c.aside === undefined && !finished.has(c.id))
  const rank = new Map((plan.meta.queue ?? []).map((id, at) => [id, at]))
  return courses.toSorted((a, b) => (rank.get(a.id) ?? rank.size) - (rank.get(b.id) ?? rank.size))
}

/** Each calendar's place in the queue order, for sorting; «Личное» and an unknown id come after every course. */
export function queueRank(plan: Plan): (calendar: string) => number {
  const queue = queueOrder(plan)
  const place = new Map(queue.map((c, at) => [c.id, at]))
  return (calendar) => place.get(calendar) ?? queue.length
}
