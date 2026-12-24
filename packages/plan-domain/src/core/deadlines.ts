import type { PlanChange } from './changes'
import { overCourseIds } from './course-life'
import { addDays, ymd } from './dates'
import { queueRank } from './queue'
import type { Plan, PlanEvent } from './types'

/**
 * A calendar's deadline is its milestone event: one source that the grid, the exports, the calendar apps and the
 * rule check already know. Sessions of the calendar must end before the deadline day starts.
 */
const milestones = (plan: Plan): PlanEvent[] =>
  plan.events.filter((e) => e.kind === 'milestone').toSorted((a, b) => a.start.localeCompare(b.start))

/** The deadlines still to be met: a finished course's and a set-aside course's are no longer ahead (LIFE-counts). */
const ahead = (plan: Plan): PlanEvent[] => {
  const over = overCourseIds(plan)
  return milestones(plan).filter((e) => !over.has(e.calendar))
}

/** The milestone that is the calendar's deadline: its earliest one; null when it has none. */
export function deadlineEvent(plan: Plan, calendar: string): PlanEvent | null {
  return milestones(plan).find((e) => e.calendar === calendar) ?? null
}

/** The day of the calendar's deadline, `YYYY-MM-DD`; null when it has none. */
export function deadlineOf(plan: Plan, calendar: string): string | null {
  return deadlineEvent(plan, calendar)?.start.slice(0, 10) ?? null
}

/** The nearest deadline from today on, across calendars; on a tie, the course higher in the queue (SC-queue-reads). */
export function nextDeadline(plan: Plan, now: number): { calendar: string; day: string } | null {
  const today = ymd(now)
  const rank = queueRank(plan)
  const [first] = ahead(plan)
    .filter((e) => e.start.slice(0, 10) >= today)
    .toSorted((a, b) => a.start.slice(0, 10).localeCompare(b.start.slice(0, 10)) || rank(a.calendar) - rank(b.calendar))
  return first ? { calendar: first.calendar, day: first.start.slice(0, 10) } : null
}

/** Each calendar's deadline from today on, nearest first; on a tie, the course higher in the queue (SC-queue-reads). */
export function deadlinesAhead(plan: Plan, now: number): { calendar: string; day: string }[] {
  const today = ymd(now)
  const rank = queueRank(plan)
  const first = new Map<string, string>()
  for (const e of ahead(plan)) if (!first.has(e.calendar)) first.set(e.calendar, e.start.slice(0, 10))
  return plan.calendars
    .flatMap((c) => {
      const day = first.get(c.id)
      return day !== undefined && day >= today ? [{ calendar: c.id, day }] : []
    })
    .toSorted((a, b) => a.day.localeCompare(b.day) || rank(a.calendar) - rank(b.calendar))
}

/** The deadline a countdown counts to. `chosen`: the plan names the calendar; `day` is null while it has none. */
export interface Countdown {
  calendar: string
  day: string | null
  chosen: boolean
  /** The exam the day belongs to, with the day its material must end before; absent for a plain deadline */
  exam?: Exam
}

/** The two dates of a course whose deadline is an exam. */
export interface Exam {
  /** The exam's day, `YYYY-MM-DD`: the deadline's own */
  day: string
  /** The days before it that are kept for recall */
  margin: number
  /** The day the material must end before, as a deadline's day is: `day` less `margin` */
  materialBy: string
}

/** The exam of a calendar; null when it has no deadline or its deadline is not an exam. */
export function examOf(plan: Plan, calendar: string): Exam | null {
  const margin = plan.calendars.find((c) => c.id === calendar)?.exam?.margin
  const day = deadlineOf(plan, calendar)
  return margin === undefined || day === null ? null : { day, margin, materialBy: addDays(day, -margin) }
}

const examPart = (plan: Plan, calendar: string): { exam?: Exam } => {
  const exam = examOf(plan, calendar)
  return exam ? { exam } : {}
}

/**
 * The deadline the countdown follows: of the calendar the plan names, even before it has one or after it is over;
 * the nearest one from today on when the plan names none or its calendar is gone. Null when there is nothing to count to.
 */
export function countdown(plan: Plan, now: number): Countdown | null {
  const named = plan.meta.countdown
  if (named && plan.calendars.some((c) => c.id === named)) {
    return { calendar: named, day: deadlineOf(plan, named), chosen: true, ...examPart(plan, named) }
  }
  const next = nextDeadline(plan, now)
  return next && { ...next, chosen: false, ...examPart(plan, next.calendar) }
}

/**
 * The change that makes `day` (`YYYY-MM-DD`) the calendar's deadline: its milestone is added, moved, or removed to
 * the trash when `day` is null. null when the deadline stays as it is.
 */
export function deadlineChange(plan: Plan, calendar: string, day: string | null): PlanChange | null {
  const current = deadlineEvent(plan, calendar)
  if (day === null) return current ? { type: 'event.remove', uid: current.uid } : null
  const midnight = `${day}T00:00`
  if (!current) {
    const name = plan.calendars.find((c) => c.id === calendar)?.name ?? calendar
    return {
      type: 'event.add',
      event: {
        calendar,
        title: `Дедлайн: ${name}`,
        start: midnight,
        end: midnight,
        description: '',
        availability: 'free',
        kind: 'milestone',
      },
    }
  }
  if (current.start.slice(0, 10) === day) return null
  return { type: 'event.patch', uid: current.uid, patch: { start: midnight, end: midnight } }
}
