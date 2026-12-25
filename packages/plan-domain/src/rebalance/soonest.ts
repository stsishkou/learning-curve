import type { PlanEvent } from '../core/types'
import { roomFor, type Room } from './room'
import { hoursOf, ledger } from './slide'

/**
 * Each session, in the order given, on the first day it fits after the one before it in its course; null where none is
 * left. No search: for one course no placement ends sooner.
 *
 * Several courses take turns, the next session being of the course with the smallest share of its hours placed, so each
 * gets room in proportion to the hours it has left and none waits for another to end (RB-soonest-share).
 */
export function soonestDays(room: Room, sessions: PlanEvent[], overBudget: boolean): (string | null)[] {
  const { fits, take } = ledger(room, overBudget)
  const out = new Map<string, string>()
  const courses = [...new Set(sessions.map((e) => e.calendar))].map((calendar) => {
    const mine = sessions.filter((e) => e.calendar === calendar)
    return {
      days: roomFor(room, calendar).days,
      left: mine,
      total: mine.reduce((sum, e) => sum + hoursOf(e), 0),
      placed: 0,
      from: 0,
    }
  })
  const next = () =>
    courses.filter((c) => c.left.length > 0).toSorted((a, b) => a.placed / a.total - b.placed / b.total)[0]
  for (let course = next(); course; course = next()) {
    const [session] = course.left
    if (!session) break
    course.left = course.left.slice(1)
    course.placed += hoursOf(session)
    const index = course.days.findIndex((d, i) => i >= course.from && fits(d, session))
    const day = course.days[index]
    // Without a day for it, the sessions after it have none either: the order of the course is kept.
    course.from = day ? index : course.days.length
    if (!day) continue
    take(day, session)
    out.set(session.uid, day.day)
  }
  return sessions.map((e) => out.get(e.uid) ?? null)
}
