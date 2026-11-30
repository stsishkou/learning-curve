import { deadlineChange, deadlineOf, isSession, type Plan, type PlanChange } from '@lc/plan-domain'

/** What the draft does to one course. A move and a finish-by day exclude each other: they are Reschedule's two modes. */
export interface CourseEdit {
  /** Days the sessions that are not done move by; whole weeks */
  move?: number | undefined
  /** The day the course is re-balanced to finish by, `YYYY-MM-DD` */
  finishBy?: string | undefined
  /** The course's new deadline, `YYYY-MM-DD`; null removes it */
  deadline?: string | null | undefined
  /** The deadline does not move with the course */
  deadlineStays?: true | undefined
}

/**
 * A patch over an edit: a key present in it replaces the old value, `undefined` clears it. Null when nothing is left
 * to ask of the course.
 */
export function mergeEdit(old: CourseEdit = {}, patch: CourseEdit): CourseEdit | null {
  let move = 'move' in patch ? patch.move : old.move
  let finishBy = 'finishBy' in patch ? patch.finishBy : old.finishBy
  const deadline = 'deadline' in patch ? patch.deadline : old.deadline
  const stays = 'deadlineStays' in patch ? patch.deadlineStays : old.deadlineStays
  if ('move' in patch && move) finishBy = undefined
  if ('finishBy' in patch && finishBy) move = undefined
  const next: CourseEdit = {
    ...(move ? { move } : {}),
    ...(finishBy ? { finishBy } : {}),
    ...(deadline !== undefined ? { deadline } : {}),
    // Only a move takes a deadline along, so only beside one can it be told to stay.
    ...(move && stays ? { deadlineStays: true } : {}),
  }
  return Object.keys(next).length ? next : null
}

/**
 * The deadline step and the shift of one course, in that order; a finish-by day is a re-balance, worked out by the
 * host. The shift starts at the course's first session that is not done, so the missed ones go along, and takes the
 * deadline with it unless the edit keeps it or sets it.
 */
export function courseSteps(plan: Plan, calendar: string, edit: CourseEdit, today: string): PlanChange[] {
  const steps: PlanChange[] = []
  const step = edit.deadline === undefined ? null : deadlineChange(plan, calendar, edit.deadline)
  if (step) steps.push(step)
  if (edit.move) {
    const resume = plan.events
      .filter((e) => e.calendar === calendar && isSession(e) && !e.done)
      .reduce((first, e) => (e.start.slice(0, 10) < first ? e.start.slice(0, 10) : first), today)
    const follows = edit.deadline === undefined && !edit.deadlineStays && deadlineOf(plan, calendar) !== null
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

/** The courses of a draft whose deadline does not follow their move: it stays, or the draft sets or removes it. */
export function fixedDeadlines(courses: ReadonlyMap<string, CourseEdit>): Set<string> {
  return new Set([...courses].filter(([, edit]) => edit.deadlineStays || edit.deadline !== undefined).map(([id]) => id))
}

/**
 * The patch that makes `day` the course's deadline in the draft. The day the plan already has asks nothing, unless
 * the course moves: then it is how the deadline is told to stay.
 */
export function deadlineEdit(stored: string | null, edit: CourseEdit | undefined, day: string): CourseEdit {
  return { deadline: day === stored && !edit?.move ? undefined : day }
}
