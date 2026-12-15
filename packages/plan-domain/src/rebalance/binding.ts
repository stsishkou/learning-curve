import { mondayOf, parseLocal, ymd } from '../core/dates'
import type { RebalanceReport } from './types'

/** What used a week's room up: the budget left, a day at the day limit, days off, or the free hours of the windows */
export type WeekBinding = 'budget' | 'day-limit' | 'days-off' | 'hours'

/** What bound one day of a re-balance: the day limit, with its hours, or a day off it stepped over */
export type DayBinding = { kind: 'day-limit'; hours: number } | { kind: 'day-off' }

/** Less than a half-hour slot is left: nothing more fits */
const FULL = 0.5 - 1e-9
const weekOf = (day: string) => ymd(mondayOf(parseLocal(`${day}T00:00`)))

/**
 * The binding of each week whose room the re-balance used up, by Monday: the budget when the budget left is the
 * smaller room, else the day limit when a day of the week met it, else days off when some fell in it, else the study
 * hours. Over several reports (courses re-balanced one after another) the later report's word wins.
 */
export function weekBindings(reports: readonly RebalanceReport[]): Map<string, WeekBinding> {
  const out = new Map<string, WeekBinding>()
  for (const report of reports) {
    const weeksOf = (kind: 'day-limit' | 'days-off') =>
      new Set(report.reasons.flatMap((r) => (r.kind === kind ? r.days.map(weekOf) : [])))
    const limited = weeksOf('day-limit')
    const off = weeksOf('days-off')
    for (const { week, left, free, used } of report.weeks ?? []) {
      const budget = left - used
      const hours = free - used
      if (Math.min(budget, hours) >= FULL) continue
      out.set(week, budget <= hours ? 'budget' : limited.has(week) ? 'day-limit' : off.has(week) ? 'days-off' : 'hours')
    }
  }
  return new Map([...out].toSorted(([a], [b]) => a.localeCompare(b)))
}

/** The days the day limit bound and the days off a re-balance stepped over, by day, `YYYY-MM-DD` */
export function dayBindings(reports: readonly RebalanceReport[]): Map<string, DayBinding> {
  const out = new Map<string, DayBinding>()
  for (const reason of reports.flatMap((r) => r.reasons)) {
    if (reason.kind === 'day-limit')
      for (const day of reason.days) out.set(day, { kind: 'day-limit', hours: reason.hours })
    if (reason.kind === 'days-off') for (const day of reason.days) if (!out.has(day)) out.set(day, { kind: 'day-off' })
  }
  return new Map([...out].toSorted(([a], [b]) => a.localeCompare(b)))
}
