import { parseLocal, sittingGroups, type Plan, type PlanEvent, type SessionGroup } from '@lc/plan-domain'

/** The groups of a plan shown as linked, by key: only these get a strip, a part mark and a thread. */
export const linkedGroups = (plan: Plan): Map<string, SessionGroup> =>
  new Map(sittingGroups(plan).flatMap((g): [string, SessionGroup][] => (g.linked ? [[g.key, g]] : [])))

/** Where a group's thread runs in the shown days. */
export interface ThreadPoints {
  /** Its sittings that start in the shown days, in start order */
  inside: PlanEvent[]
  /** How many start before the first shown day, and from the end of the last one on */
  before: number
  after: number
}

/** The sittings of `group` that start in `shown`, wall-clock ms from inclusive to exclusive, and how many lie around them. */
export function threadPoints(group: SessionGroup, shown: { from: number; to: number }): ThreadPoints {
  const points: ThreadPoints = { inside: [], before: 0, after: 0 }
  for (const sitting of group.sittings) {
    const start = parseLocal(sitting.start)
    if (start < shown.from) points.before += 1
    else if (start >= shown.to) points.after += 1
    else points.inside.push(sitting)
  }
  return points
}
