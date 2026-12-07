import type { Plan } from '@lc/plan-domain'

/**
 * The plan with the session `uid` done in `minutes`, as Finish stored it: the host may not have read the plan again
 * yet, and what the session's group offers next depends on it being done.
 */
export const finishedIn = (plan: Plan, uid: string, minutes: number): Plan => ({
  ...plan,
  events: plan.events.map((e) => (e.uid === uid ? { ...e, done: true, actual: minutes } : e)),
})
