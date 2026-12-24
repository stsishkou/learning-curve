import { addDays, DAY, parseLocal, ymd } from '../core/dates'
import { deadlineOf } from '../core/deadlines'
import { examOf } from '../core/exam'
import { isDone, isSession, plannedHours } from '../core/progress'
import type { Plan, PlanEvent } from '../core/types'

/** What a course is measured against: its deadline when it has one, else its planned finish. Days are `YYYY-MM-DD`. */
export interface Target {
  kind: 'deadline' | 'planned'
  day: string
  /** An exam's own day, when `day` is the one its material must end before */
  exam?: string
}

/**
 * How far a course or the whole plan is from where it should be, in the vocabulary every screen shares
 * (`docs/specs/schedule.md`). A gap is whole days: above 0 to spare, below 0 late.
 */
export interface ScheduleStatus {
  /** Сделано к плану in hours: earned hours less the hours due */
  hours: number
  /** Сделано к плану in days of the plan's own schedule */
  days: number
  /** The day of the last session that is not skipped; null without one */
  finish: string | null
  target: Target | null
  /** План к цели; null without a target or a finish */
  planGap: number | null
}

// Hours are sums of half-hour lengths: a remainder this small is the float, not a session.
const EPS = 1e-9

const daysFrom = (from: string, to: string) => Math.round((parseLocal(to) - parseLocal(from)) / DAY)

/** The day of the last session that is not skipped, of sessions in order; null without one. */
export const finishOf = (sessions: readonly PlanEvent[]): string | null =>
  sessions.findLast((e) => !e.skipped && e.kind !== 'review')?.start.slice(0, 10) ?? null

/**
 * The course's deadline, else its planned finish; null when it has neither. For an exam the day is the one the
 * material must end before, and `exam` is the exam's own.
 */
export function courseTarget(plan: Plan, calendar: string): Target | null {
  const exam = examOf(plan, calendar)
  if (exam) return { kind: 'deadline', day: exam.materialBy, exam: exam.day }
  const deadline = deadlineOf(plan, calendar)
  if (deadline !== null) return { kind: 'deadline', day: deadline }
  const finish = plan.calendars.find((c) => c.id === calendar)?.finish
  return finish === undefined ? null : { kind: 'planned', day: finish }
}

/** Days from `day` to the target's last allowed day: a deadline's own day is already too late, a planned finish is not. */
export function gapTo(target: Target, day: string): number {
  return daysFrom(day, target.kind === 'deadline' ? addDays(target.day, -1) : target.day)
}

/**
 * Сделано к плану and План к цели for one course, or for every course when `calendar` is left out. Сделано к плану in days is
 * Earned Schedule: the earned hours are laid along the plan's sessions in order, and the day they reach is compared
 * with today.
 */
export function scheduleStatus(plan: Plan, now: number, calendar?: string): ScheduleStatus {
  const sessions = plan.events
    .filter((e) => isSession(e) && (calendar === undefined || e.calendar === calendar))
    .toSorted((a, b) => a.start.localeCompare(b.start))
  const earned = sessions.filter(isDone).reduce((sum, e) => sum + plannedHours(e), 0)
  const due = sessions.filter((e) => parseLocal(e.end) <= now).reduce((sum, e) => sum + plannedHours(e), 0)
  const finish = finishOf(sessions)
  const target = calendar === undefined ? null : courseTarget(plan, calendar)
  return {
    hours: earned - due,
    days: earnedDays(sessions, earned, due, ymd(now)),
    finish,
    target,
    planGap: target && finish !== null ? gapTo(target, finish) : null,
  }
}

function earnedDays(sessions: readonly PlanEvent[], earned: number, due: number, today: string): number {
  if (Math.abs(earned - due) < EPS) return 0
  let sum = 0
  let covered: string | null = null
  for (const e of sessions) {
    sum += plannedHours(e)
    if (sum > earned + EPS) {
      // Behind, the work stands where the first session it does not cover begins.
      if (earned < due) return daysFrom(today, e.start.slice(0, 10))
      break
    }
    covered = e.start.slice(0, 10)
  }
  return covered === null ? 0 : Math.max(0, daysFrom(today, covered))
}

/** Прогноз к цели for a forecast finish on `day`: against the target, else against the plan's finish; null with neither. */
export function forecastGap(status: ScheduleStatus, day: string): number | null {
  if (status.target) return gapTo(status.target, day)
  return status.finish === null ? null : daysFrom(day, status.finish)
}
