import { blockedDays, parseLocal, queueOrder, studyTimeOf, weekday, type Plan, type PlanChange } from '@lc/plan-domain'
import { movingSessions } from '@lc/plan-domain/rebalance'

/** Days a change opened for study, which a re-balance could now use (TA-opened-offer). */
export interface OpenedOffer {
  /** When the change was stored: letting the offer go is for that step alone */
  key: string
  /** The days opened, `YYYY-MM-DD`, the soonest first */
  days: string[]
  /** The course whose next open session from today on is the soonest: the one a re-balance opens with */
  calendar: string
}

/**
 * What a change from `before` to `after` opened: the days from `today` on that `before` kept study off, `after` does
 * not, and the plan studies on by its weekday. Null when it opened none, or no course has an open session from
 * `today` on: there is nothing to bring onto the days. The course is read from `today`, not from the opened day,
 * because the sessions that want the day are mostly the ones crowded before it.
 */
export function openedOffer(before: Plan, after: Plan, today: string, key: string): OpenedOffer | null {
  const kept = blockedDays(after)
  const studied = new Set(studyTimeOf(after).map((w) => w.day))
  const days = [...blockedDays(before)]
    .filter((day) => day >= today && !kept.has(day) && studied.has(weekday(parseLocal(`${day}T00:00`))))
    .toSorted()
  if (!days.length) return null
  // The queue order settles a tie: the sort keeps it.
  const [next] = queueOrder(after)
    .flatMap((c) => {
      const [first] = movingSessions(after, { calendar: c.id, from: today })
      return first ? [{ calendar: c.id, start: first.start }] : []
    })
    .toSorted((a, b) => a.start.localeCompare(b.start))
  return next ? { key, days, calendar: next.calendar } : null
}

/** Whether the offer outlives a later step: until a re-balance is stored, or one of its days is kept off again. */
export function offerStands(offer: OpenedOffer, plan: Plan, change: PlanChange): boolean {
  if (change.type === 'events.move' && change.reason === 'rebalance') return false
  const kept = blockedDays(plan)
  return !offer.days.some((day) => kept.has(day))
}
