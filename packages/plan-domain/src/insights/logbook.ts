import { sessionBrief } from '../core/brief'
import { courseSessions } from '../core/course-life'
import { parseLocal } from '../core/dates'
import { isDone } from '../core/progress'
import type { Plan } from '../core/types'
import { courseFinishes } from './finishes'

/** One line of the logbook: a finished course, what it took against what was thought (LIFE-logbook). */
export interface LogbookEntry {
  calendar: string
  /** The day of its first session and of its last done one, Minsk wall-clock ms */
  first: number
  last: number
  sessions: number
  skipped: number
  /** The hours the done sessions were first planned with */
  estimate: number
  /** The hours they really took, when every one of them has its time; otherwise null */
  spent: number | null
  /** The course's own page, from its sessions' notes; null when none names it */
  url: string | null
}

/** The finished courses, the latest finish first: no ranking, no score. */
export function courseLogbook(plan: Plan): LogbookEntry[] {
  return courseFinishes(plan)
    .map((finish): LogbookEntry => {
      const done = courseSessions(plan, finish.calendar).filter(isDone)
      const minutes = done.reduce(
        (sum, e) => sum + (e.estimate ?? (parseLocal(e.end) - parseLocal(e.start)) / 60_000),
        0,
      )
      const url = courseSessions(plan, finish.calendar).reduce<string | null>(
        (found, e) => found ?? sessionBrief(e).courseUrl,
        null,
      )
      return {
        calendar: finish.calendar,
        first: finish.first,
        last: finish.last,
        sessions: finish.sessions,
        skipped: finish.skipped,
        estimate: minutes / 60,
        spent: finish.logged,
        url,
      }
    })
    .toSorted((a, b) => b.last - a.last)
}
