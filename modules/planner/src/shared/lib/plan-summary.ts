import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal, shownPlan, type Plan } from '@lc/plan-domain'

/** The one line under the plan's name: how many events, in how many calendars, and when the plan ends. */
export function planSummary(whole: Plan): string {
  // A calendar hidden from the list is not on any page, so no page counts it.
  const plan = shownPlan(whole)
  return m.plan_summary({
    events: m.events_count({ count: plan.events.length }),
    calendars: m.in_calendars({ count: plan.calendars.length }),
    date: fmtDay(parseLocal(plan.meta.planEnd)),
  })
}
