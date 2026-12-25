import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { nextDeadline, type Plan } from '@lc/plan-domain'
import type { PlanOutlook } from '@lc/plan-domain/insights'

/** What a change would do to the end of the plan and to the nearest deadline, said before it is shown (PL-back-cost). */
export function outlookWords(plan: Plan, { finish, deadlineMargin: margin }: PlanOutlook, now: number): string {
  if (finish === null) return ''
  const date = fmtDay(finish)
  const due = nextDeadline(plan, now)
  if (!due || margin === null) return m.way_back_ends({ date })
  const name = plan.calendars.find((c) => c.id === due.calendar)?.name ?? due.calendar
  return margin < 0 ? m.way_back_late({ date, name, count: -margin }) : m.way_back_held({ date, name })
}
