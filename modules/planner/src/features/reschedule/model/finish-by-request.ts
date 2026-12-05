import { addDays, type Plan, type StudyWindow } from '@lc/plan-domain'
import { studyTimeOf, type RebalanceRequest } from '@lc/plan-domain/rebalance'

interface FinishBy {
  calendar: string
  /** First day that may change, `YYYY-MM-DD` */
  from: string
  /** The last day a session may take, `YYYY-MM-DD` */
  finishBy: string
  overBudget?: boolean | undefined
  /** The study days and hours of this one re-balance; the plan's own when left out */
  windows?: StudyWindow[] | undefined
  /** Sessions outside the study hours move into them */
  intoHours?: boolean | undefined
}

/**
 * A re-balance that spreads the calendar's open sessions up to a day. It aims at the day after, as at a deadline,
 * so the calendar's stored deadline changes only when it is changed on its own.
 */
export function finishByRequest(
  plan: Plan,
  { calendar, from, finishBy, overBudget = false, windows = studyTimeOf(plan), intoHours = false }: FinishBy,
): RebalanceRequest {
  return {
    calendar,
    from,
    deadline: addDays(finishBy, 1),
    target: { mode: 'deadline' },
    overBudget,
    windows,
    ...(intoHours ? { intoHours } : {}),
  }
}
