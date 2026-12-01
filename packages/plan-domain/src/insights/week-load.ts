import type { Plan } from '../core/types'
import { weeklyHours } from '../core/weekly-hours'

export interface WeekLoad {
  /** Monday, `YYYY-MM-DD` */
  week: string
  /** Study hours, as the budget counts them */
  hours: number
  /** The hours before the draft, when the draft changes them */
  was: number | null
}

// Sums of session lengths: the same sessions added in another order may differ by less than this.
const NOISE = 1e-6

/** Every week that has study hours in the plan or in its draft, oldest first, with the draft's hours when there is one. */
export function weekLoads(plan: Plan, drafted: Plan | null = null): WeekLoad[] {
  const before = weeklyHours(plan)
  const after = drafted ? weeklyHours(drafted) : before
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].toSorted().map((week) => {
    const hours = after[week] ?? 0
    const was = before[week] ?? 0
    return { week, hours, was: Math.abs(hours - was) < NOISE ? null : was }
  })
}
