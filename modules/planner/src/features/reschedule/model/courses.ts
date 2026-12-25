import { addDays, aimDayOf, deadlineOf, queueOrder, queueRank, type Plan, type StudyWindow } from '@lc/plan-domain'
import { currentRhythm, movingSessions, type RebalanceCourse, type RebalanceRequest } from '@lc/plan-domain/rebalance'

/** The courses picked, the nearest deadline first, then in the queue order (SC-queue-reads). */
export function defaultOrder(plan: Plan, picked: readonly string[]): string[] {
  const rank = queueRank(plan)
  const order = (a: string, b: string) => {
    const [x, y] = [deadlineOf(plan, a), deadlineOf(plan, b)]
    if (x !== y) return x === null ? 1 : y === null ? -1 : x.localeCompare(y)
    return rank(a) - rank(b)
  }
  return [...picked].toSorted(order)
}

/**
 * The order of the courses once the picked ones change. Until the person moves a row (`arranged`), it is the default
 * order; after that it stays, and a course picked later goes last.
 */
export function arrange(plan: Plan, order: readonly string[], picked: readonly string[], arranged: boolean): string[] {
  if (!arranged) return defaultOrder(plan, picked)
  const kept = order.filter((id) => picked.includes(id))
  return [
    ...kept,
    ...defaultOrder(
      plan,
      picked.filter((id) => !kept.includes(id)),
    ),
  ]
}

/** The order with `id` one place up (`-1`) or down (`1`); unchanged at the ends. */
export function moveCourse(order: readonly string[], id: string, step: -1 | 1): string[] {
  const at = order.indexOf(id)
  const to = at + step
  const other = order[to]
  if (at < 0 || other === undefined) return [...order]
  const next = [...order]
  next[to] = id
  next[at] = other
  return next
}

/**
 * The queue order with the courses of a request in the request's order, in the places of the queue they held: the
 * other courses keep theirs (SC-queue-from-reschedule).
 */
export function queueWith(plan: Plan, order: readonly string[]): string[] {
  const picked = new Set(order)
  let next = 0
  return queueOrder(plan).map(({ id }) => (picked.has(id) ? (order[next++] ?? id) : id))
}

/** The day of the last open session of a course from `from` on: when it ends now; '' when nothing is open */
export const finishOf = (plan: Plan, calendar: string, from: string): string =>
  movingSessions(plan, { calendar, from }).at(-1)?.start.slice(0, 10) ?? ''

/**
 * Whether a later finish of a course without a deadline is the room it leaves to the courses above: it aims at its
 * finish of now (`perDay` undefined), or at a rhythm no slower than its pace now, within a tenth. A slower rhythm
 * ends it later by that alone.
 */
export function keepsUp(plan: Plan, calendar: string, from: string, perDay: number | undefined): boolean {
  const now = currentRhythm(plan, calendar, from)
  return perDay === undefined || now === null || perDay >= now * 0.9
}

interface SeveralInput {
  /** The courses in order of priority */
  order: readonly string[]
  /** Deadlines typed in the dialog by calendar, '' for none; a course not listed has its calendar's own */
  deadlines: Readonly<Record<string, string>>
  /** Rhythms picked for courses without a deadline, by calendar; a course not listed aims at its finish of now */
  paces: Readonly<Record<string, number>>
  from: string
  overBudget: boolean
  windows: StudyWindow[]
  intoHours: boolean
}

/**
 * The request of a re-balance of several courses: the first leads and the rest follow in `also`. A course with a
 * deadline after the first day goes evenly towards it. One without goes at the rhythm picked for it, or else evenly
 * towards the day after its last open session, as Finish by does: its own pace, ending no later than now, never an
 * offered rhythm rounded slower. Null without a course.
 */
export function severalRequest(plan: Plan, input: SeveralInput): RebalanceRequest | null {
  const { order, deadlines, paces, from, overBudget, windows, intoHours } = input
  const courses = order.map((calendar): RebalanceCourse => {
    const typed = aimDayOf(plan, calendar, deadlines[calendar] ?? deadlineOf(plan, calendar) ?? '', from)
    if (typed > from) return { calendar, target: { mode: 'deadline' }, deadline: typed }
    const perDay = paces[calendar]
    const finish = finishOf(plan, calendar, from)
    if (perDay === undefined && finish) return { calendar, target: { mode: 'deadline' }, deadline: addDays(finish, 1) }
    return { calendar, target: { mode: 'rhythm', perDay: perDay ?? 1 } }
  })
  const [first, ...also] = courses
  if (!first) return null
  return {
    ...first,
    from,
    overBudget,
    windows,
    ...(intoHours ? { intoHours } : {}),
    ...(also.length ? { also } : {}),
  }
}
