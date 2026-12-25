import type { Plan } from '@lc/plan-domain'
import { defaultStudyHours, parseRebalanceRequest, type RebalanceRequest } from '@lc/plan-domain/rebalance'

/** A further course of the tool's `also` in the request's own words; anything else is left for the request to refuse. */
const courseFromTool = (course: unknown): unknown => {
  if (typeof course !== 'object' || course === null) return course
  const field = (name: string): unknown => (name in course ? Reflect.get(course, name) : undefined)
  return {
    calendar: field('calendar'),
    deadline: field('deadline'),
    target: { mode: field('mode'), perDay: field('perDay') },
  }
}

/** The arguments of the MCP tool `rebalance_calendar` as a request, checked against the plan like the dialog's. */
export function requestFromTool(args: Record<string, unknown>, plan: Plan): RebalanceRequest {
  const { calendar, from, mode, perDay, deadline, overBudget, hoursFrom, hoursTo, days, keepOutside, also, freeze } =
    args
  const { repair } = args
  const usual = defaultStudyHours(plan)
  const hours =
    hoursFrom === undefined && hoursTo === undefined
      ? undefined
      : { from: hoursFrom ?? usual.from, to: hoursTo ?? usual.to }
  // Left out, the plan decides: its own study time, or hours and days named here, take the sessions in.
  const intoHours = keepOutside === true ? false : undefined
  return parseRebalanceRequest(
    {
      calendar,
      from,
      deadline,
      overBudget,
      target: { mode, perDay },
      hours,
      days,
      intoHours,
      freeze,
      repair,
      also: Array.isArray(also) ? also.map(courseFromTool) : also,
    },
    plan,
  )
}
