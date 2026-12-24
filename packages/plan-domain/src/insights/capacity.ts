import {
  applyChange,
  applyEdits,
  DAY,
  emptyEdits,
  hiddenCalendarIds,
  HOUR,
  isSession,
  occurrences,
  placeOnward,
  weekBudget,
  weeklyHours,
  ymd,
  type BusyBlock,
  type Occurrence,
  type Plan,
  type PlanChange,
  type WeekCapacity,
} from '../core'

/** A week lowered, and what that moves out of it as it is shown before it is stored (CAP-week-moves) */
export interface EasedWeek {
  /** The week's hours that no longer fit its capacity, before anything moves */
  over: number
  /** Sessions that leave the week, in date order, with the slot each takes */
  moves: { event: Occurrence; s: number; e: number }[]
  /** Sessions no day within the span had room for: they stay, and the week stays over */
  unplaced: Occurrence[]
  /** The lowering, then the moves when there are any: one step */
  changes: PlanChange[]
}

/**
 * The week of `monday` lowered to `capacity` (null: as usual). The sessions it can no longer hold, the latest first
 * and only those still to come, go to the nearest free slots from `now` on through the free-slot placer, so every
 * week stays within its own capacity and the plan ends later (CAP-week-moves, CAP-week-hard).
 */
export function easeWeek(
  plan: Plan,
  monday: number,
  capacity: WeekCapacity | null,
  now: number,
  busy: BusyBlock[] = [],
): EasedWeek {
  const lowering: PlanChange = { type: 'week.capacity', week: ymd(monday), capacity }
  const lowered = applyEdits(plan, applyChange(plan, emptyEdits(), lowering, now)).plan
  const over = Math.max(0, (weeklyHours(lowered)[ymd(monday)] ?? 0) - weekBudget(lowered, monday))
  const coming = occurrences(lowered, Math.max(now, monday), monday + 7 * DAY, hiddenCalendarIds(lowered))
    .filter((o) => isSession(o) && !o.done && !o.skipped && !o.allDay && o.e > now)
    .toSorted((a, b) => b.s - a.s || b.uid.localeCompare(a.uid))
  let left = over
  const leaving: Occurrence[] = []
  for (const o of coming) {
    if (left <= 1e-9) break
    leaving.push(o)
    left -= (o.e - o.s) / HOUR
  }
  const { moves, unplaced, sessionMoves } = placeOnward(
    lowered,
    leaving.toSorted((a, b) => a.s - b.s),
    now,
    busy,
  )
  const changes: PlanChange[] = [
    lowering,
    ...(sessionMoves.length ? [{ type: 'events.move' as const, moves: sessionMoves }] : []),
  ]
  return { over, moves, unplaced, changes }
}
