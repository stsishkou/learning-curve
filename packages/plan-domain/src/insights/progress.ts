import { MIN_LOGGED } from '../core/accuracy'
import { DAY, mondayOf, parseLocal, startOfDay, ymd } from '../core/dates'
import { hiddenCalendarIds, shownPlan } from '../core/edits'
import { isDone, isSession, plannedHours, spentHours } from '../core/progress'
import type { Plan, ProgressDay, StudyProgress } from '../core/types'
import { weekBudget } from '../core/weekly-hours'
import { paceForecast } from './forecast'
import { studyStreak, weekStreak } from './streak'

/** How many days back the progress looks, today among them */
export const PROGRESS_DAYS = 14

const MINUTES = 60

/** The progress of `plan` at `now`, Minsk wall-clock ms. Calendars hidden from the list are left out, as Progress shows it. */
export function studyProgress(plan: Plan, now: number): StudyProgress {
  const today = startOfDay(now)
  const first = today - (PROGRESS_DAYS - 1) * DAY
  const monday = mondayOf(now)
  const days = new Map<number, ProgressDay>()
  for (let day = first; day <= today; day += DAY) days.set(day, { day: ymd(day), planned: 0, done: 0, pulled: 0 })
  const week = { planned: 0, done: 0, budget: weekBudget(plan, monday) * MINUTES }
  let spent = 0
  const parked = hiddenCalendarIds(plan)
  for (const event of plan.events) {
    if (!isSession(event) || parked.has(event.calendar)) continue
    const day = startOfDay(parseLocal(event.start))
    const minutes = plannedHours(event) * MINUTES
    if (day >= monday && day < monday + 7 * DAY) {
      week.planned += minutes
      if (isDone(event)) week.done += minutes
    }
    const entry = days.get(day)
    if (!entry) continue
    entry.planned += minutes
    if (!isDone(event)) continue
    entry.done += minutes
    if (event.pulled) entry.pulled += minutes
    if (day === today) spent += spentHours(event) * MINUTES
  }
  const forecast = paceForecast(plan, now)
  const { planned = 0, done = 0, pulled = 0 } = days.get(today) ?? {}
  return {
    today: { planned, done, spent: Math.round(spent), pulled },
    week,
    dayLimit: plan.meta.dayLimit === undefined ? null : plan.meta.dayLimit * MINUTES,
    pace: forecast.logged >= MIN_LOGGED ? forecast.pace : null,
    streak: studyStreak(plan, now).current,
    weeks: weekStreak(shownPlan(plan), now).current,
    planned: forecast.planned === null ? null : ymd(forecast.planned),
    finish: forecast.finish === null ? null : ymd(forecast.finish),
    days: [...days.values()],
  }
}
