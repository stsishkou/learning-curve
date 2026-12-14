import { toMinsk, ymd, type HistoryView, type Plan } from '@lc/plan-domain'
import { movingSessions } from '@lc/plan-domain/rebalance'

/** A take ahead the planner offers to follow with a re-balance of the rest of its course (PL-pull-offer). */
export interface PullOffer {
  /** When the take ahead was stored: dismissing the offer is for that step alone */
  key: string
  /** The session taken ahead */
  title: string
  /** Its course */
  calendar: string
  /** The sessions a re-balance of the course from today takes: none under way, so not the one taken ahead */
  count: number
}

/**
 * The offer to re-balance a course after one of its sessions was taken ahead: while the step at the history's
 * cursor is that take ahead, stored today (Minsk), and a re-balance of the course from today has sessions to take;
 * `now` is Minsk wall-clock ms. Null otherwise: another change, an undo or the next day ends it.
 */
export function pullOffer(plan: Plan, history: HistoryView, now: number): PullOffer | null {
  const step = history.steps[history.cursor - 1]
  if (step?.change.type !== 'session.pull') return null
  if (ymd(toMinsk(Date.parse(step.at))) !== ymd(now)) return null
  const { uid } = step.change
  const session = plan.events.find((e) => e.uid === uid)
  if (!session) return null
  const count = movingSessions(plan, { calendar: session.calendar, from: ymd(now) }, now).filter(
    (e) => e.uid !== uid,
  ).length
  return count ? { key: step.at, title: session.title, calendar: session.calendar, count } : null
}
