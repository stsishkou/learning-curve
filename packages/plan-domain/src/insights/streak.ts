import { DAY, mondayOf, parseLocal, startOfDay, ymd } from '../core/dates'
import { planStart } from '../core/occurrences'
import { isDone, isSession, plannedHours } from '../core/progress'
import type { Plan, PlanEvent } from '../core/types'
import { weekBudget } from '../core/weekly-hours'

export interface StudyDay {
  /** Start of the day, Minsk wall-clock ms */
  day: number
  /** Hours of sessions planned for the day, and how many of them are marked done */
  planned: number
  done: number
}

export interface StudyStreak {
  /** Study days in a row with something done, up to today */
  current: number
  best: number
  /** Every day from the Monday of the plan's first week to the Sunday of its last */
  days: StudyDay[]
}

/**
 * The habit behind the plan: on how many study days in a row something was done. A day with no session planned
 * does not break the run, and neither does today while its sessions are still open.
 */
export function studyStreak(plan: Plan, now: number): StudyStreak {
  const first = mondayOf(planStart(plan))
  const last = mondayOf(parseLocal(plan.meta.planEnd)) + 7 * DAY
  const byDay = new Map<number, StudyDay>()
  for (let day = first; day < last; day += DAY) byDay.set(day, { day, planned: 0, done: 0 })
  for (const event of plan.events) {
    const entry = isSession(event) ? byDay.get(startOfDay(parseLocal(event.start))) : undefined
    if (!entry) continue
    entry.planned += plannedHours(event)
    if (isDone(event)) entry.done += plannedHours(event)
  }
  const days = [...byDay.values()]
  const today = startOfDay(now)
  let current = 0
  let best = 0
  for (const { day, planned, done } of days) {
    if (day > today || planned === 0 || (day === today && done === 0)) continue
    current = done > 0 ? current + 1 : 0
    best = Math.max(best, current)
  }
  return { current, best, days }
}

/** Weeks in which one week, at most, may be a spare week (the owner, 14 Dec, D10: "one spare week per 8") */
export const SPARE_EVERY = 8

const WEEK = 7 * DAY

/** Whether the person shows the run of weeks: off, nothing says a week counts, and nothing of the run is lost (REW-streak-off). */
export const streakShown = (plan: Plan): boolean => plan.meta.streak?.off !== true

/** Whether the week of `monday` is rested by the person (REW-streak-pause). */
export const weekPaused = (plan: Plan, monday: number): boolean =>
  plan.meta.streak?.paused?.includes(ymd(monday)) === true

/** One week against its bar (`docs/specs/rewards.md`). Hours. */
export interface WeekBar {
  /** The hours the week planned at its Monday 00:00 when kept, else those its review kept, else its sessions' */
  plan: number
  budget: number
  /** Half of the smaller of the plan and the budget */
  bar: number
  /** As planned, of the done sessions; a reviewed week's never fewer than its review kept */
  done: number
  met: boolean
}

/**
 * How the week of `monday` stands against its bar (REW-week-bar, REW-week-kept, REW-week-frozen). A session for which `notDone` says
 * so counts as planned but not done: the close of the day asks how the week stood before today's work.
 */
export function weekBar(plan: Plan, monday: number, notDone: (e: PlanEvent) => boolean = () => false): WeekBar {
  let planned = 0
  let done = 0
  for (const event of plan.events) {
    if (!isSession(event)) continue
    const start = parseLocal(event.start)
    if (start < monday || start >= monday + WEEK) continue
    planned += plannedHours(event)
    if (!isDone(event) || notDone(event)) continue
    done += plannedHours(event)
  }
  const review = plan.weekNotes?.find((note) => note.week === ymd(monday))
  const kept = plan.weekPlans?.[ymd(monday)]
  const shown = new Set(plan.calendars.map((c) => c.id))
  // A week no change has altered since its Monday, or one before such weeks were kept, has the plan its sessions have.
  const frozen = kept && Object.entries(kept).reduce((sum, [id, hours]) => (shown.has(id) ? sum + hours : sum), 0)
  const weekPlan = frozen ?? review?.planned ?? planned
  const weekDone = Math.max(done, review?.done ?? 0)
  const budget = weekBudget(plan, monday)
  const bar = Math.min(weekPlan, budget) / 2
  return {
    plan: weekPlan,
    budget,
    bar,
    done: weekDone,
    // Done hours past a bar above 0 are a done session's, or a review's that counted one.
    met: bar > 0 && weekDone >= bar,
  }
}

/** This week as it stands now: its bar, what is done, and what its sessions still to come could add (PRG-answer). */
export interface WeekOutlook extends WeekBar {
  /** Planned hours of the week's sessions that are open and not over yet */
  left: number
  /** The week is met, or what is left could still meet it */
  onTrack: boolean
}

export function weekOutlook(plan: Plan, now: number): WeekOutlook {
  const monday = mondayOf(now)
  const week = weekBar(plan, monday)
  const left = plan.events
    .filter((e) => {
      if (!isSession(e) || e.done === true || e.skipped === true) return false
      const start = parseLocal(e.start)
      return start >= monday && start < monday + WEEK && parseLocal(e.end) > now
    })
    .reduce((sum, e) => sum + plannedHours(e), 0)
  return { ...week, left, onTrack: week.met || (week.bar > 0 && week.done + left >= week.bar) }
}

/**
 * What became of a week in the run: met; kept by the spare week; short, which ends the run; open, the current week
 * not met yet; empty, nothing asked of it; paused, rested by the person (REW-streak-pause).
 */
export type StreakState = 'met' | 'spare' | 'short' | 'open' | 'empty' | 'paused'

export interface StreakWeek extends WeekBar {
  /** Minsk wall-clock ms */
  monday: number
  state: StreakState
}

export interface WeekStreak {
  /** Weeks met in a row, the current week once it is met; a spare week keeps the run without adding */
  current: number
  best: number
  /** From the week of the first session to the current one */
  weeks: StreakWeek[]
  thisWeek: StreakWeek | null
  /** Whether a short week would be kept now; the Monday of the last spare week, and when the spare is back */
  spare: { ready: boolean; used: number | null; back: number | null }
}

/**
 * The run of weeks that met their bar, with one spare week in every `SPARE_EVERY` (`docs/specs/rewards.md`). It is
 * counted whether or not the person shows it, so turning the display back on loses nothing.
 */
export function weekStreak(plan: Plan, now: number): WeekStreak {
  const thisMonday = mondayOf(now)
  const starts = plan.events.filter(isSession).map((e) => parseLocal(e.start))
  const weeks: StreakWeek[] = []
  let current = 0
  let best = 0
  let used: number | null = null
  const ready = (monday: number) => used === null || monday - used >= SPARE_EVERY * WEEK
  const first = starts.length ? mondayOf(Math.min(...starts)) : thisMonday + WEEK
  for (let monday = first; monday <= thisMonday; monday += WEEK) {
    const week = weekBar(plan, monday)
    let state: StreakState
    if (weekPaused(plan, monday)) state = 'paused'
    else if (week.met) {
      state = 'met'
      current += 1
    } else if (week.bar === 0) state = 'empty'
    else if (monday === thisMonday) state = 'open'
    else if (current > 0 && ready(monday)) {
      state = 'spare'
      used = monday
    } else {
      state = 'short'
      current = 0
    }
    best = Math.max(best, current)
    weeks.push({ ...week, monday, state })
  }
  const last = weeks.at(-1)
  const usedAt = used
  return {
    current,
    best,
    weeks,
    thisWeek: last?.monday === thisMonday ? last : null,
    spare: {
      ready: ready(thisMonday),
      used: usedAt,
      back: usedAt === null || ready(thisMonday) ? null : usedAt + SPARE_EVERY * WEEK,
    },
  }
}
