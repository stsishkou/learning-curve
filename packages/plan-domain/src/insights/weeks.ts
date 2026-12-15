import { DAY, mondayOf, parseLocal, startOfDay } from '../core/dates'
import { isDone, isSession, plannedHours } from '../core/progress'
import type { Plan } from '../core/types'
import { weekBar } from './streak'

/** Worked weeks a forecast needs before it takes the share of their work they did in place of all of it (SC-forecast-worked-hours) */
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
  /** The planned hours of its done sessions, however long they took */
  done: number
  /** `done` ÷ `asked`, at most 1 */
  share: number
}

/**
 * The worked weeks of the last `horizon` ms: full weeks from the first Monday on or after the session day of the first
 * logged session, each with hours asked of it. A week with nothing asked, a week off or an empty plan, is no sample of
 * how much a person studies.
 *
 * A week counts the planned hours of what it got done, not the time that took: how long a session takes is the pace,
 * which the forecast takes already, so a week that did all it asked is whole at any pace.
 */
export function workedWeeks(plan: Plan, now: number, horizon: number): WorkedWeek[] {
  const sessions = plan.events.filter(isSession)
  const logged = sessions.filter((e) => isDone(e) && e.actual !== undefined).map((e) => parseLocal(e.start))
  if (!logged.length) return []
  const from = Math.max(mondayFrom(Math.min(...logged)), mondayFrom(now - horizon))
  const done = new Map<number, number>()
  for (const e of sessions) {
    if (!isDone(e)) continue
    const monday = mondayOf(parseLocal(e.start))
    done.set(monday, (done.get(monday) ?? 0) + plannedHours(e))
  }
  const weeks: WorkedWeek[] = []
  for (let monday = from; monday + WEEK <= startOfDay(now); monday += WEEK) {
    const bar = weekBar(plan, monday)
    const asked = Math.min(bar.plan, bar.budget)
    if (asked <= 0) continue
    const hours = done.get(monday) ?? 0
    weeks.push({ monday, asked, done: hours, share: Math.min(1, hours / asked) })
  }
  return weeks
}

/** The share of its work a forecast takes each week ahead to do, and where it comes from. */
export interface WeekShare {
  /** `worked`: from `MIN_WEEKS` worked weeks, the share of their work they did; `budget`: all of it */
  basis: 'budget' | 'worked'
  /** Worked weeks counted so far */
  weeks: number
  /** The mean share of the worked weeks; 1 at the budget */
  share: number
}

/**
 * The forecast share (SC-forecast-worked-hours): from `MIN_WEEKS` worked weeks, the mean of their shares; all of the
 * work before then, and while the forecast is the plan's (`byPlan`, SC-forecast-worked-plan).
 */
export function forecastShare(weeks: readonly WorkedWeek[], byPlan: boolean): WeekShare {
  if (byPlan || weeks.length < MIN_WEEKS) return { basis: 'budget', weeks: weeks.length, share: 1 }
  const share = weeks.reduce((sum, week) => sum + week.share, 0) / weeks.length
  return { basis: 'worked', weeks: weeks.length, share }
}
