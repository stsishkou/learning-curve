import { DAY, mondayOf, parseLocal, startOfDay } from '../core/dates'
import { isDone, isSession, plannedHours } from '../core/progress'
import type { Plan } from '../core/types'
import { weekBar } from './streak'

/** Worked weeks a forecast needs before it takes the hours they gave in place of the budget (SC-forecast-worked-hours) */
export const MIN_WEEKS = 4

const WEEK = 7 * DAY

/** The first Monday on or after `day`. */
const mondayFrom = (day: number) => mondayOf(day) + (mondayOf(day) < startOfDay(day) ? WEEK : 0)

/** A full week since the first logged session that asked hours of the person. */
export interface WorkedWeek {
  /** Minsk wall-clock ms */
  monday: number
  /** The smaller of the week's plan, as the week streak counts it, and its budget */
  asked: number
  /** The logged time of its done sessions, and the planned hours of those done without one */
  worked: number
  /** `worked` ÷ `asked`, at most 1 */
  share: number
}

/**
 * The worked weeks of the last `horizon` ms: full weeks from the first Monday on or after the session day of the first
 * logged session, each with hours asked of it. A week with nothing asked, a week off or an empty plan, is no sample of
 * how much a person studies.
 */
export function workedWeeks(plan: Plan, now: number, horizon: number): WorkedWeek[] {
  const sessions = plan.events.filter(isSession)
  const logged = sessions.filter((e) => isDone(e) && e.actual !== undefined).map((e) => parseLocal(e.start))
  if (!logged.length) return []
  const from = Math.max(mondayFrom(Math.min(...logged)), mondayFrom(now - horizon))
  const worked = new Map<number, number>()
  for (const e of sessions) {
    if (!isDone(e)) continue
    const monday = mondayOf(parseLocal(e.start))
    worked.set(monday, (worked.get(monday) ?? 0) + (e.actual === undefined ? plannedHours(e) : e.actual / 60))
  }
  const weeks: WorkedWeek[] = []
  for (let monday = from; monday + WEEK <= startOfDay(now); monday += WEEK) {
    const bar = weekBar(plan, monday)
    const asked = Math.min(bar.plan, bar.budget)
    if (asked <= 0) continue
    const hours = worked.get(monday) ?? 0
    weeks.push({ monday, asked, worked: hours, share: Math.min(1, hours / asked) })
  }
  return weeks
}

/** The hours a forecast gives each week ahead, and where they come from. */
export interface WeekHours {
  /** `worked`: from `MIN_WEEKS` worked weeks, a week share of each week's budget; `budget`: each week's budget */
  basis: 'budget' | 'worked'
  /** Worked weeks counted so far */
  weeks: number
  /** The week share the date takes, the mean of the worked weeks'; 1 at the budget */
  share: number
  /** The plan's weekly budget times `share` */
  hours: number
}

/**
 * The forecast week (SC-forecast-worked-hours): from `MIN_WEEKS` worked weeks, the mean of their shares of the budget;
 * the budget before then, and while the forecast is the plan's (`byPlan`, SC-forecast-worked-plan).
 */
export function forecastWeek(weeks: readonly WorkedWeek[], budget: number, byPlan: boolean): WeekHours {
  if (byPlan || weeks.length < MIN_WEEKS) return { basis: 'budget', weeks: weeks.length, share: 1, hours: budget }
  const share = weeks.reduce((sum, week) => sum + week.share, 0) / weeks.length
  return { basis: 'worked', weeks: weeks.length, share, hours: budget * share }
}
