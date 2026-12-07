import type { Plan } from '@lc/plan-domain'
import { defaultStudyHours, parseRebalanceRequest, type RebalanceRequest } from '@lc/plan-domain/rebalance'

/** The arguments of the MCP tool `rebalance_calendar` as a request, checked against the plan like the dialog's. */
export function requestFromTool(args: Record<string, unknown>, plan: Plan): RebalanceRequest {
  const { calendar, from, mode, perDay, deadline, overBudget, hoursFrom, hoursTo, days, keepOutside } = args
  const usual = defaultStudyHours(plan)
  const hours =
    hoursFrom === undefined && hoursTo === undefined
      ? undefined
      : { from: hoursFrom ?? usual.from, to: hoursTo ?? usual.to }
  // Left out, the plan decides: its own study time, or hours and days named here, take the sessions in.
  const intoHours = keepOutside === true ? false : undefined
  return parseRebalanceRequest(
    { calendar, from, deadline, overBudget, target: { mode, perDay }, hours, days, intoHours },
    plan,
  )
}
