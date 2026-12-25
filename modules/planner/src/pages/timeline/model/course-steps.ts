import { m } from '@lc/i18n/messages'
import { deadlineChange, deadlineOf, examOf, isSession, type Plan, type PlanChange } from '@lc/plan-domain'
import { previewUpdate } from '@lc/plan-domain/protocol'
import { rebalanceChange } from '@lc/plan-domain/rebalance'

import { finishByRequest, type Rebalance } from '../../../features/reschedule'

/** What the draft does to one course: with a move and a finish-by day, the course starts where the move puts it and ends by that day. */
export interface CourseEdit {
  /** Days the sessions that are not done move by: whole weeks, or any number beside a finish-by day */
  move?: number | undefined
  /** The day the course is re-balanced to finish by, `YYYY-MM-DD` */
  finishBy?: string | undefined
  /** The course's new deadline, `YYYY-MM-DD`; null removes it */
  deadline?: string | null | undefined
  /** The deadline becomes an exam (`{}`: the default margin) or a plain "finish by" again (`null`); left out, it stays */
  exam?: { margin?: number | undefined } | null | undefined
  /** The deadline does not move with the course */
  deadlineStays?: true | undefined
  /** The course's new planned finish, `YYYY-MM-DD`; null clears it. No move takes it along */
  plannedFinish?: string | null | undefined
}

/**
 * A patch over an edit: a key present in it replaces the old value, `undefined` clears it. Null when nothing is left
 * to ask of the course.
 */
export function mergeEdit(old: CourseEdit = {}, patch: CourseEdit): CourseEdit | null {
  const finishBy = 'finishBy' in patch ? patch.finishBy : old.finishBy
  const asked = 'move' in patch ? patch.move : old.move
  // Only a course that is laid out again may move by odd days: without a finish-by day each session keeps its weekday.
  const move = asked && !finishBy ? Math.ceil(asked / 7) * 7 : asked
  const deadline = 'deadline' in patch ? patch.deadline : old.deadline
  const exam = 'exam' in patch ? patch.exam : old.exam
  const stays = 'deadlineStays' in patch ? patch.deadlineStays : old.deadlineStays
  const plannedFinish = 'plannedFinish' in patch ? patch.plannedFinish : old.plannedFinish
  const next: CourseEdit = {
    ...(move ? { move } : {}),
    ...(finishBy ? { finishBy } : {}),
    ...(deadline !== undefined ? { deadline } : {}),
    ...(exam !== undefined ? { exam } : {}),
    // Only a move takes a deadline along, so only beside one can it be told to stay.
    ...(move && stays ? { deadlineStays: true } : {}),
    ...(plannedFinish !== undefined ? { plannedFinish } : {}),
  }
  return Object.keys(next).length ? next : null
}

/** The day of the calendar's first session that is not done; null when none is left. */
export function resumeDay(plan: Plan, calendar: string): string | null {
  const days = plan.events
    .filter((e) => e.calendar === calendar && isSession(e) && !e.done)
    .map((e) => e.start.slice(0, 10))
  return days.reduce<string | null>((first, day) => (first === null || day < first ? day : first), null)
}

/**
 * The deadline step, the planned finish and the shift of one course, in that order; a finish-by day is a re-balance, worked out by the
 * host. The shift starts at the course's first session that is not done, so the missed ones go along, and takes the
 * deadline with it unless the edit keeps it or sets it.
 */
export function courseSteps(plan: Plan, calendar: string, edit: CourseEdit, today: string): PlanChange[] {
  const steps: PlanChange[] = []
  const step = edit.deadline === undefined ? null : deadlineChange(plan, calendar, edit.deadline)
  if (step) steps.push(step)
  const dueAfter = edit.deadline === undefined ? deadlineOf(plan, calendar) : edit.deadline
  if (edit.exam !== undefined && dueAfter !== null && (edit.exam !== null || examOf(plan, calendar) !== null)) {
    steps.push({ type: 'calendar.exam', id: calendar, exam: edit.exam })
  }
  if (edit.plannedFinish !== undefined) steps.push({ type: 'calendar.finish', id: calendar, day: edit.plannedFinish })
  if (edit.move) {
    const first = resumeDay(plan, calendar)
    const resume = first !== null && first < today ? first : today
    // A finish-by day fixes the end of the course: only a move that carries the end takes the deadline along.
    const follows =
      edit.deadline === undefined && !edit.deadlineStays && !edit.finishBy && deadlineOf(plan, calendar) !== null
    steps.push({
      type: 'events.shift',
      calendars: [calendar],
      from: resume,
      days: edit.move,
      ...(follows ? { deadlines: true } : {}),
    })
  }
  return steps
}

/**
 * The courses of a draft whose deadline does not follow their move: it stays, the draft sets or removes it, or the
 * course is given a finish, which the deadline has no part in.
 */
export function fixedDeadlines(courses: ReadonlyMap<string, CourseEdit>): Set<string> {
  return new Set(
    [...courses]
      .filter(([, edit]) => edit.deadlineStays || edit.finishBy || edit.deadline !== undefined)
      .map(([id]) => id),
  )
}

/**
 * The patch that makes `day` the course's deadline in the draft. The day the plan already has asks nothing, unless
 * the course moves: then it is how the deadline is told to stay.
 */
export function deadlineEdit(stored: string | null, edit: CourseEdit | undefined, day: string): CourseEdit {
  return { deadline: day === stored && !edit?.move ? undefined : day }
}

/**
 * Every change of one course, worked out on `plan`: its deadline step and its shift, then the re-balance that
 * finishes it by its day, from the day the shift leaves it resuming on, or from today when it does not move. Throws
 * with the reason when the finish is before that day or the re-balance leaves sessions without room.
 */
export async function courseChanges(
  plan: Plan,
  calendar: string,
  edit: CourseEdit,
  today: string,
  rebalance: Rebalance | undefined,
): Promise<PlanChange[]> {
  const own = courseSteps(plan, calendar, edit, today)
  if (!edit.finishBy || !rebalance) return own
  const base = own.length ? previewUpdate(plan, own).after : plan
  const resume = edit.move ? resumeDay(base, calendar) : null
  const from = resume !== null && resume > today ? resume : today
  if (edit.finishBy < from) throw new Error(m.timeline_finish_before_start())
  const result = await rebalance(base, finishByRequest(base, { calendar, from, finishBy: edit.finishBy }))
  const { unplaced } = result.report
  if (unplaced > 0) throw new Error(m.reschedule_unplaced({ count: unplaced }))
  const moves = rebalanceChange(result, calendar)
  return moves ? [...own, moves] : own
}
