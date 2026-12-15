import { mondayOf, parseLocal, ymd } from './dates'
import type { PlanDiff } from './diff'
import { studyDayOf, windowsByDay } from './study-window'
import type { Plan, PlanEvent } from './types'
import { weekBudget, weeklyHours } from './weekly-hours'

/** One week a change touches, `week` its Monday: its events, and its study hours against its budget */
export interface ChangeWeek {
  week: string
  /** Events that leave the week for another, or are removed from it */
  out: number
  /** Events that come from another week, or are added to it */
  in: number
  /** Events that move to another time of the same week */
  within: number
  /** Hours that count toward the budget, before and after the change */
  before: number
  after: number
  /** The hours the week may hold after the change, a holiday taken off */
  budget: number
  /** The hours it may hold before: a day off the change adds lowers only `budget` */
  budgetBefore: number
}

const round = (hours: number) => Math.round(hours * 100) / 100

/** The Monday of the week an event counts toward in `plan`: the week of its study day. */
function weekIn(plan: Plan): (e: PlanEvent) => string {
  const byDay = windowsByDay(plan.meta.studyTime ?? [])
  return (e) => ymd(mondayOf(studyDayOf(parseLocal(e.start), byDay)))
}

/**
 * The weeks a change touches, in order: every week an event of `diff` leaves, lands in or moves inside, with what
 * leaves, arrives and moves inside it, and its hours before and after against its budget. An event counts toward the
 * week of its study day, as the budget counts it.
 */
export function changeWeeks(before: Plan, after: Plan, diff: PlanDiff): ChangeWeek[] {
  const was = weekIn(before)
  const now = weekIn(after)
  const counts = new Map<string, { out: number; in: number; within: number }>()
  const count = (week: string, key: 'out' | 'in' | 'within') => {
    const entry = counts.get(week) ?? { out: 0, in: 0, within: 0 }
    entry[key] += 1
    counts.set(week, entry)
  }
  for (const e of diff.removed) count(was(e), 'out')
  for (const e of diff.added) count(now(e), 'in')
  for (const { before: from, after: to } of diff.changed) {
    if (from.start === to.start && from.end === to.end) continue
    const left = was(from)
    const came = now(to)
    if (left === came) count(left, 'within')
    else {
      count(left, 'out')
      count(came, 'in')
    }
  }
  const hoursBefore = weeklyHours(before)
  const hoursAfter = weeklyHours(after)
  return [...counts]
    .toSorted(([a], [b]) => a.localeCompare(b))
    .map(([week, moves]) => ({
      week,
      ...moves,
      before: round(hoursBefore[week] ?? 0),
      after: round(hoursAfter[week] ?? 0),
      budget: weekBudget(after, parseLocal(`${week}T00:00`)),
      budgetBefore: weekBudget(before, parseLocal(`${week}T00:00`)),
    }))
}
