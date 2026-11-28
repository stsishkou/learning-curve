import {
  parseLocal,
  referenceClass,
  restMinutes,
  toLocalString,
  type Plan,
  type PlanEvent,
  type SessionGroup,
} from '@lc/plan-domain'

const MINUTE = 60_000
// No event of a plan has an empty uid, so the rest a chip carries is never taken for a booked sitting.
const REST = ''

/** What sessions like the group's took against their plan; 1 while none like them is logged. */
export function ratioOf(plan: Plan, group: SessionGroup): number {
  const latest = group.sittings.at(-1)
  const like = latest ? referenceClass(plan, latest) : null
  return like?.typical.ratio ?? 1
}

/**
 * What a chip carries to the grid when nothing is booked: the rest of the session as an event that is not in the
 * plan, `restMinutes` long, named by the group in `from`.
 */
export function restCarry(plan: Plan, group: SessionGroup): PlanEvent | null {
  const latest = group.sittings.at(-1)
  if (!latest) return null
  const { calendar, title, description, availability, kind, start } = latest
  const end = toLocalString(parseLocal(start) + restMinutes(group, ratioOf(plan, group)) * MINUTE)
  return { uid: REST, calendar, title, description, availability, kind, start, end, from: group.key }
}

/** The group and the minutes of the rest `carried` stands for; null when it is an event of the plan. */
export function carriedRest(carried: PlanEvent): { key: string; minutes: number } | null {
  if (carried.uid !== REST || carried.from === undefined) return null
  return { key: carried.from, minutes: (parseLocal(carried.end) - parseLocal(carried.start)) / MINUTE }
}
