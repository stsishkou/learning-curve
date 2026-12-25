import { toMinsk, ymd, type HistoryView, type Plan, type PlanChange } from '@lc/plan-domain'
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

/** Whether a stored change re-balanced the course `calendar` */
const rebalances = (change: PlanChange, calendar: string) =>
  change.type === 'events.move' &&
  change.reason === 'rebalance' &&
  (change.calendar === calendar || change.calendars?.includes(calendar) === true)

/**
 * The offer to re-balance a course after one of its sessions was taken ahead: for the latest take ahead stored today
 * (Minsk) and not undone, until a re-balance of its course follows it, while that re-balance from today has sessions
 * to take. Later steps elsewhere, or on the session taken ahead (finished, done, noted), leave it standing. `now` is
 * Minsk wall-clock ms.
 */
export function pullOffer(plan: Plan, history: HistoryView, now: number): PullOffer | null {
  const done = history.steps.slice(0, history.cursor)
  const at = done.findLastIndex((step) => step.change.type === 'session.pull')
  const step = done[at]
  if (step?.change.type !== 'session.pull') return null
  if (ymd(toMinsk(Date.parse(step.at))) !== ymd(now)) return null
  const { uid } = step.change
  const session = plan.events.find((e) => e.uid === uid)
  if (!session) return null
  if (done.slice(at + 1).some((later) => rebalances(later.change, session.calendar))) return null
  const count = movingSessions(plan, { calendar: session.calendar, from: ymd(now) }, now).filter(
    (e) => e.uid !== uid,
  ).length
  return count ? { key: step.at, title: session.title, calendar: session.calendar, count } : null
}
