import { splitCounter } from './course-title'
import { isSession } from './progress'
import { groupKey } from './sitting-state'
import type { Plan, PlanEvent } from './types'

const byStart = (a: PlanEvent, b: PlanEvent) => a.start.localeCompare(b.start)

/** A session that belongs to a course's run of topics: a review goes back to one, it is not a part of it. */
const isPart = (e: PlanEvent) => isSession(e) && e.kind !== 'review'

/** The topic a session is a part of: its title without the counter, `ADK: tools (2/3)` → `ADK: tools`. */
export const topicOf = (e: Pick<PlanEvent, 'title'>): string => splitCounter(e.title).topic

/**
 * The key of the topic a session is one part of, shared by the parts: its calendar and its topic. Null for an event
 * that is no part: one that is not a session, a review, or a session whose title has no counter.
 */
export function topicKey(e: PlanEvent): string | null {
  if (!isPart(e)) return null
  const { topic, counter } = splitCounter(e.title)
  return counter === null ? null : `${e.calendar}\n${topic}`
}

/** A topic of a course that takes several sessions, read from their titles. */
export interface TopicGroup {
  key: string
  calendar: string
  /** The topic, without a counter */
  title: string
  /** Every sitting of every part, in start order */
  parts: PlanEvent[]
  /** The course's session just before the first part and just after the last, in start order; null at an end */
  before: PlanEvent | null
  after: PlanEvent | null
}

/**
 * The topics of the plan that take two sessions or more, each in the order its first part starts. The parts are
 * found by title, in the calendar they share: the counter says a session is a part, but its numbers are not trusted,
 * since a part can be missing or moved out of order. A session split into sittings is one part, and all its sittings
 * are in `parts`.
 */
export function topicGroups(plan: Plan): TopicGroup[] {
  const course = new Map<string, PlanEvent[]>()
  for (const e of plan.events.filter(isPart).toSorted(byStart)) {
    course.set(e.calendar, [...(course.get(e.calendar) ?? []), e])
  }
  const groups: TopicGroup[] = []
  for (const [calendar, sessions] of course) {
    const byKey = new Map<string, PlanEvent[]>()
    for (const e of sessions) {
      const key = topicKey(e)
      if (key !== null) byKey.set(key, [...(byKey.get(key) ?? []), e])
    }
    for (const [key, parts] of byKey) {
      const [first] = parts
      const last = parts.at(-1)
      if (!first || !last || new Set(parts.map(groupKey)).size < 2) continue
      groups.push({
        key,
        calendar,
        title: topicOf(first),
        parts,
        before: sessions[sessions.indexOf(first) - 1] ?? null,
        after: sessions[sessions.indexOf(last) + 1] ?? null,
      })
    }
  }
  return groups.toSorted((a, b) => (a.parts[0]?.start ?? '').localeCompare(b.parts[0]?.start ?? ''))
}
