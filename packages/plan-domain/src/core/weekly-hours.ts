import { budgetDaysOff } from './away'
import { DAY, parseLocal, weekday, ymd } from './dates'
import { isStudy } from './kinds'
import { studyDayOf, windowsByDay } from './study-window'
import type { Plan } from './types'

/**
 * Study hours per week (Monday key, `isStudy`), for checks against the budget. An event counts toward the week of the
 * study day it starts in: after midnight inside a window that opened on Sunday evening, that is the week before.
 */
export function weeklyHours(plan: Plan): Record<string, number> {
  const weeks: Record<string, number> = {}
  const byDay = windowsByDay(plan.meta.studyTime ?? [])
  for (const e of plan.events) {
    if (!isStudy(e)) continue
    const t = parseLocal(e.start)
    const day = studyDayOf(t, byDay)
    const monday = day - ((weekday(day) + 6) % 7) * DAY
    const key = new Date(monday).toISOString().slice(0, 10)
    weeks[key] = (weeks[key] ?? 0) + (parseLocal(e.end) - t) / 3_600_000
  }
  return weeks
}

/**
 * Hours of study the week of `monday` may hold, its capacity (CAP-week-one-place): the weekly budget, less a fifth
 * for each of its weekdays that is a day without study for every course, down to the half hour; then, when the
 * person lowered the week, its share of that or its hours, whichever is less. A day off on a Saturday or Sunday
 * changes nothing, and neither does a label, one course's pause or a busy all-day event. Every reader of a week's
 * room, the placers, the over-budget marking and the week's bar, reads it here.
 */
export function weekBudget(plan: Plan, monday: number): number {
  const off = budgetDaysOff(plan)
  const open = [0, 1, 2, 3, 4].filter((i) => !off.has(ymd(monday + i * DAY))).length
  const usual = Math.floor(((plan.meta.weeklyBudgetHours * open) / 5) * 2) / 2
  const lowered = plan.meta.weekCapacity?.[ymd(monday)]
  if (!lowered) return usual
  return 'share' in lowered ? Math.floor(usual * lowered.share * 2) / 2 : Math.min(usual, lowered.hours)
}
