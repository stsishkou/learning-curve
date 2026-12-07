import { parseLocal, type PlanEvent } from '@lc/plan-domain'

/** Where a chain's thread runs in the shown days. */
export interface ThreadPoints {
  /** Its events that start in the shown days, in start order */
  inside: PlanEvent[]
  /** How many start before the first shown day, and from the end of the last one on */
  before: number
  after: number
}

/** The events of a chain, in start order, that start in `shown`, wall-clock ms from inclusive to exclusive, and how many lie around them. */
export function threadPoints(events: readonly PlanEvent[], shown: { from: number; to: number }): ThreadPoints {
  const points: ThreadPoints = { inside: [], before: 0, after: 0 }
  for (const event of events) {
    const start = parseLocal(event.start)
    if (start < shown.from) points.before += 1
    else if (start >= shown.to) points.after += 1
    else points.inside.push(event)
  }
  return points
}
