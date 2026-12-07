import { parseLocal, weekday } from './dates'
import { isSession } from './progress'
import { clockMinutes, clockOf, endClock, spanOf } from './study-window'
import type { Plan, StudyWindow } from './types'

const SHARE = 0.9
const DAY_MINUTES = 24 * 60
const MINUTE = 60_000
const FALLBACK_HOURS = { from: '10:00', to: '18:00' }
/** Monday to Friday: the study days of a plan that names none */
export const WORK_DAYS: readonly number[] = [1, 2, 3, 4, 5]

/**
 * The smallest window of the day that holds the start and the end of at least nine in ten open weekday sessions:
 * the hours the person keeps for study, not stretched by the odd session put in the evening by hand. Its edges are
 * on the half-hour grid, and it runs past midnight when the sessions do. A day limit set in the plan caps its length:
 * the window starts where it would and ends once it holds that many hours.
 */
export function defaultStudyHours(plan: Plan): { from: string; to: string } {
  const window = usualHours(plan)
  const limit = plan.meta.dayLimit
  if (!limit) return window
  const { open, close } = spanOf(window)
  return { from: window.from, to: endClock(Math.min(close, open + Math.ceil(limit * 2) * 30)) }
}

function usualHours(plan: Plan): { from: string; to: string } {
  const spans = plan.events
    .filter((e) => isSession(e) && !e.done && weekday(parseLocal(e.start)) % 6 !== 0)
    .map((e) => {
      const s = clockMinutes(e.start.slice(11))
      return { s, e: s + (parseLocal(e.end) - parseLocal(e.start)) / MINUTE }
    })
  if (!spans.length) return FALLBACK_HOURS
  const needed = Math.ceil(SHARE * spans.length)
  let best: { s: number; e: number } | null = null
  for (const s of new Set(spans.map((x) => x.s))) {
    for (const e of new Set(spans.map((x) => x.e))) {
      if (e <= s || (best && (e - s > best.e - best.s || (e - s === best.e - best.s && s >= best.s)))) continue
      if (spans.filter((x) => x.s >= s && x.e <= e).length >= needed) best = { s, e }
    }
  }
  if (!best) return FALLBACK_HOURS
  const from = Math.floor(best.s / 30) * 30
  return { from: clockOf(from), to: endClock(Math.min(from + DAY_MINUTES - 30, Math.ceil(best.e / 30) * 30)) }
}

/** The same hours on each of `days` (weekdays, 0 = Sunday). */
export const windowsOn = (days: readonly number[], hours: { from: string; to: string }): StudyWindow[] =>
  days.map((day) => ({ day, from: hours.from, to: hours.to }))

/**
 * When the person studies: the windows set in the plan, or, for a plan that sets none, Monday to Friday at the hours
 * its sessions keep (`defaultStudyHours`). A weekday without a window is not a study day: nothing that looks for a
 * slot puts a session there.
 */
export function studyTimeOf(plan: Plan): StudyWindow[] {
  if (plan.meta.studyTime?.length) return plan.meta.studyTime
  const hours = defaultStudyHours(plan)
  return WORK_DAYS.map((day) => ({ day, ...hours }))
}
