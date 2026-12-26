import { DAY, mondayOf, parseLocal, startOfDay, startOfMonth } from '../core/dates'
import { isDone, isSession, plannedHours, spentHours } from '../core/progress'
import type { Plan, PlanCalendar, PlanEvent } from '../core/types'

/** What a total of the hours spent covers. Four weeks are this week and the three before it. */
export const SPENT_PERIODS = ['week', 'weeks4', 'month', 'year', 'all'] as const

export type SpentPeriod = (typeof SPENT_PERIODS)[number]

/** From the start of a day up to the start of another, Minsk wall-clock ms. */
export interface DaySpan {
  from: number
  to: number
}

/** The hours of the done sessions of a span. */
export interface SpentTotal {
  /** Hours they took: the time logged, or the planned length of a session with none */
  spent: number
  /** Hours the same sessions were planned for */
  planned: number
  sessions: number
  /** Sessions with no time logged, and the planned hours they stand for in `spent` */
  unlogged: number
  unloggedHours: number
}

export interface SpentReport extends SpentTotal, DaySpan {
  /** Every course with a done session in the span, the one that took most first */
  courses: (SpentTotal & { calendar: PlanCalendar })[]
  /**
   * The span before, cut to as many days as this one has had when it is still running. Null for the whole plan, and
   * where the plan began after that span did: part of a period is no measure of a whole one.
   */
  before: (DaySpan & { spent: number }) | null
  /** A done session lies before the span */
  earlier: boolean
}

const WEEK = 7 * DAY

/** The span `back` periods before the one `now` is in. */
function spanOf(period: Exclude<SpentPeriod, 'all'>, now: number, back: number): DaySpan {
  if (period === 'month') return { from: startOfMonth(now, -back), to: startOfMonth(now, 1 - back) }
  if (period === 'year') {
    const january = startOfMonth(now, -new Date(now).getUTCMonth())
    return { from: startOfMonth(january, -12 * back), to: startOfMonth(january, 12 - 12 * back) }
  }
  const weeks = period === 'week' ? 1 : 4
  const to = mondayOf(now) + WEEK - back * weeks * WEEK
  return { from: to - weeks * WEEK, to }
}

function totalOf(sessions: readonly PlanEvent[]): SpentTotal {
  const total: SpentTotal = { spent: 0, planned: 0, sessions: sessions.length, unlogged: 0, unloggedHours: 0 }
  for (const event of sessions) {
    const planned = plannedHours(event)
    total.spent += spentHours(event)
    total.planned += planned
    if (event.actual === undefined) {
      total.unlogged += 1
      total.unloggedHours += planned
    }
  }
  return total
}

/** What the study of a period really took, in all and by course, against the period before (`docs/specs/progress.md`). */
export function spentReport(plan: Plan, now: number, period: SpentPeriod, back = 0): SpentReport {
  const sessions = plan.events.filter(isSession)
  const done = sessions.filter(isDone)
  const within = ({ from, to }: DaySpan) =>
    done.filter((e) => {
      const start = parseLocal(e.start)
      return start >= from && start < to
    })
  const starts = sessions.map((e) => startOfDay(parseLocal(e.start)))
  const tomorrow = startOfDay(now) + DAY
  const first = starts.length ? Math.min(...starts) : tomorrow - DAY
  const span =
    period === 'all'
      ? { from: first, to: Math.max(tomorrow, ...done.map((e) => startOfDay(parseLocal(e.start)) + DAY)) }
      : spanOf(period, now, back)
  const inside = within(span)

  let before: SpentReport['before'] = null
  if (period !== 'all') {
    const whole = spanOf(period, now, back + 1)
    const to = tomorrow < span.to ? Math.min(whole.to, whole.from + (tomorrow - span.from)) : whole.to
    if (first <= whole.from) before = { from: whole.from, to, spent: totalOf(within({ from: whole.from, to })).spent }
  }

  return {
    ...span,
    ...totalOf(inside),
    courses: plan.calendars
      .map((calendar) => ({ calendar, ...totalOf(inside.filter((e) => e.calendar === calendar.id)) }))
      .filter((course) => course.sessions > 0)
      .toSorted((a, b) => b.spent - a.spent),
    before,
    earlier: done.some((e) => parseLocal(e.start) < span.from),
  }
}
