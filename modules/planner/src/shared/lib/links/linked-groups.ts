import { sittingGroups, type Plan, type SessionGroup } from '@lc/plan-domain'

/** The groups of a plan shown as linked, by key: only these get a strip, a part mark and a thread. */
export const linkedGroups = (plan: Plan): Map<string, SessionGroup> =>
  new Map(sittingGroups(plan).flatMap((g): [string, SessionGroup][] => (g.linked ? [[g.key, g]] : [])))
