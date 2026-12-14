import { deadlineOf, type Plan, type StudyWindow } from '@lc/plan-domain'
import { currentRhythm, nearestRhythm, type RebalanceCourse, type RebalanceRequest } from '@lc/plan-domain/rebalance'

/** The courses picked, the nearest deadline first, then the ones without a deadline in the order of the Calendars list. */
export function defaultOrder(plan: Plan, picked: readonly string[]): string[] {
  const place = new Map(plan.calendars.map((c, i) => [c.id, i]))
  const order = (a: string, b: string) => {
    const [x, y] = [deadlineOf(plan, a), deadlineOf(plan, b)]
    if (x !== y) return x === null ? 1 : y === null ? -1 : x.localeCompare(y)
    return (place.get(a) ?? 0) - (place.get(b) ?? 0)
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

/** The pace a course without a deadline keeps in a re-balance of several: the offered rhythm nearest to today's */
export const paceOf = (plan: Plan, calendar: string, from: string) =>
  nearestRhythm(currentRhythm(plan, calendar, from) ?? 1)

/**
 * Whether `paceOf` is the pace the course has now, within a tenth. A course moved to the nearer offered rhythm ends
 * later or sooner by that alone, so a later finish says nothing about the courses above it.
 */
export function keepsItsPace(plan: Plan, calendar: string, from: string): boolean {
  const now = currentRhythm(plan, calendar, from)
  return now !== null && Math.abs(paceOf(plan, calendar, from) / now - 1) <= 0.1
}

interface SeveralInput {
  /** The courses in order of priority */
  order: readonly string[]
  /** Deadlines typed in the dialog by calendar, '' for none; a course not listed has its calendar's own */
  deadlines: Readonly<Record<string, string>>
  from: string
  overBudget: boolean
  windows: StudyWindow[]
  intoHours: boolean
}

/**
 * The request of a re-balance of several courses: the first leads and the rest follow in `also`. A course with a
 * deadline after the first day goes evenly towards it; one without keeps the pace it has now. Null without a course.
 */
export function severalRequest(plan: Plan, input: SeveralInput): RebalanceRequest | null {
  const { order, deadlines, from, overBudget, windows, intoHours } = input
  const courses = order.map((calendar): RebalanceCourse => {
    const typed = deadlines[calendar] ?? deadlineOf(plan, calendar) ?? ''
    return typed > from
      ? { calendar, target: { mode: 'deadline' }, deadline: typed }
      : { calendar, target: { mode: 'rhythm', perDay: paceOf(plan, calendar, from) } }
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
