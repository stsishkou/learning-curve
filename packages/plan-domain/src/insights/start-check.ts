import { courseStates } from '../core/course-life'
import { DAY, mondayOf, parseLocal, startOfDay, ymd } from '../core/dates'
import { isSession } from '../core/progress'
import type { Plan, PlanCalendar } from '../core/types'
import { weeklyHours } from '../core/weekly-hours'
import { runningOrder } from './one-by-one'
import { workedWeeks } from './weeks'
import type { WhatIfLever } from './what-if'

/** How near a course's first session is when the check is made */
const SOON = 14 * DAY
/** How many weeks from the start are read, and how many worked weeks they are read against */
const WEEKS = 4
/** Fewer worked weeks say too little about the person */
const WEEKS_LEAST = 3
/** How much more than the worked weeks held the weeks ahead must ask */
const MORE = 1.25
const HORIZON = 183 * DAY

const halves = (hours: number) => Math.round(hours * 2) / 2

/** Courses about to start, with weeks that ask for more than the last ones held (WIF-start-check) */
export interface StartCheck {
  /** Names these courses and this start: an answer to it is not an answer to the next */
  key: string
  courses: PlanCalendar[]
  /** The day of the first session, `YYYY-MM-DD` */
  from: string
  /** Hours a week the first weeks ask for */
  asks: number
  /** The least and the most hours a worked week got done, and how many weeks they are */
  least: number
  most: number
  weeks: number
  /** The ways out to look at: fewer hours from the start, and one course after another where several would run */
  levers: WhatIfLever[]
}

/**
 * The courses about to start whose weeks ask for more than the last worked weeks got done; null when none do, and in
 * quiet mode, which leaves out what holds a plan against the person (FO-quiet).
 */
export function startCheck(plan: Plan, now: number): StartCheck | null {
  if (plan.meta.quiet === true) return null
  const starts = courseStates(plan, now)
    .filter(({ state }) => state === 'upcoming')
    .flatMap(({ calendar }) => {
      const first = plan.events
        .filter((e) => e.calendar === calendar.id && isSession(e))
        .reduce((day, e) => (day && day < e.start ? day : e.start), '')
      return first && parseLocal(first) < startOfDay(now) + SOON ? [{ calendar, first: first.slice(0, 10) }] : []
    })
  const from = starts.map((s) => s.first).toSorted()[0]
  if (from === undefined) return null
  const worked = workedWeeks(plan, now, HORIZON).slice(-WEEKS)
  if (worked.length < WEEKS_LEAST) return null
  const planned = weeklyHours(plan)
  const monday = mondayOf(parseLocal(`${from}T00:00`))
  const ahead = Array.from({ length: WEEKS }, (_, i) => planned[ymd(monday + i * 7 * DAY)] ?? 0)
  const asks = ahead.reduce((sum, hours) => sum + hours, 0) / WEEKS
  const held = worked.map((week) => week.done)
  const typical = held.reduce((sum, hours) => sum + hours, 0) / held.length
  if (asks < typical * MORE || asks - typical < 1) return null
  const perWeek = Math.max(1, halves(typical))
  return {
    key: `${from} ${starts.map((s) => s.calendar.id).join(' ')}`,
    courses: starts.map((s) => s.calendar),
    from,
    asks: halves(asks),
    least: halves(Math.min(...held)),
    most: halves(Math.max(...held)),
    weeks: worked.length,
    levers: [
      ...(perWeek < plan.meta.weeklyBudgetHours ? [{ kind: 'hours' as const, perWeek, from }] : []),
      ...(runningOrder(plan, now).length > 1 ? [{ kind: 'queue' as const }] : []),
    ],
  }
}
