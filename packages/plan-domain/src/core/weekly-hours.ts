import { DAY, parseLocal, weekday } from './dates'
import { studyDayOf, windowsByDay } from './study-window'
import type { Plan } from './types'

/**
 * Busy study hours per week (Monday key), for checks against the budget. An event counts toward the week of the study
 * day it starts in: after midnight inside a window that opened on Sunday evening, that is the week before.
 */
export function weeklyHours(plan: Plan): Record<string, number> {
  const weeks: Record<string, number> = {}
  const byDay = windowsByDay(plan.meta.studyTime ?? [])
  for (const e of plan.events) {
    if (e.allDay || e.rrule || e.availability === 'free') continue
    const t = parseLocal(e.start)
    const day = studyDayOf(t, byDay)
    const monday = day - ((weekday(day) + 6) % 7) * DAY
    const key = new Date(monday).toISOString().slice(0, 10)
    weeks[key] = (weeks[key] ?? 0) + (parseLocal(e.end) - t) / 3_600_000
  }
  return weeks
}
