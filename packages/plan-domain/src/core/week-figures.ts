import { budgetDaysOff } from './away'
import { DAY, parseLocal, ymd } from './dates'
import { isDone, isSession, plannedHours } from './progress'
import type { Plan, WeekCapacity } from './types'
import { weekBudget } from './weekly-hours'

/** Why a week holds less than the weekly budget: the weekdays set apart for every course, and the person's own lowering. */
export interface CapacityReasons {
  /** Start of each such weekday, Minsk wall-clock ms */
  daysOff: number[]
  lowered: WeekCapacity | null
}

/**
 * The three quantities a week has, which no screen may present as one (WF-three). Hours.
 */
export interface WeekFigures {
  /** Of the sessions now in the week: the planned hours of those marked done */
  done: number
  /** Planned hours of the sessions now in the week */
  planned: number
  /** What the week may hold, `weekBudget` (CAP-week-one-place) */
  capacity: number
  /** What the week held at its Monday 00:00, the plan the week streak's bar reads; null where none was kept */
  mondayPlan: number | null
  reasons: CapacityReasons
}

const WEEK = 7 * DAY

/**
 * One week as every screen reads it (WF-one-place): done, planned now, capacity, and the plan of its Monday. A
 * reviewed week keeps the done and planned numbers its review saved, because a missed session moved on later would
 * otherwise take its miss out of the week.
 */
export function weekFigures(plan: Plan, monday: number): WeekFigures {
  let planned = 0
  let done = 0
  for (const event of plan.events) {
    if (!isSession(event)) continue
    const start = parseLocal(event.start)
    if (start < monday || start >= monday + WEEK) continue
    planned += plannedHours(event)
    if (isDone(event)) done += plannedHours(event)
  }
  const key = ymd(monday)
  const review = plan.weekNotes?.find((note) => note.week === key)
  const kept = plan.weekPlans?.[key]
  const shown = new Set(plan.calendars.map((c) => c.id))
  const off = budgetDaysOff(plan)
  return {
    done: review ? review.done : done,
    planned: review ? review.planned : planned,
    capacity: weekBudget(plan, monday),
    mondayPlan: kept ? Object.entries(kept).reduce((sum, [id, hours]) => (shown.has(id) ? sum + hours : sum), 0) : null,
    reasons: {
      daysOff: [0, 1, 2, 3, 4].map((i) => monday + i * DAY).filter((day) => off.has(ymd(day))),
      lowered: plan.meta.weekCapacity?.[key] ?? null,
    },
  }
}
