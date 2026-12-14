import { isSession, type Plan, type PlanEvent } from '@lc/plan-domain'

/** The sessions holding a goal an agent drafted, in the order they come. */
export const draftedSessions = (plan: Plan): PlanEvent[] =>
  plan.events
    .filter((e) => isSession(e) && e.goalDraft !== undefined)
    .toSorted((a, b) => a.start.localeCompare(b.start))
