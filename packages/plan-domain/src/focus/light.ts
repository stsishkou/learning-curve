import {
  DAY,
  hiddenCalendarIds,
  isSession,
  occurrences,
  startOfDay,
  type BusyBlock,
  type Occurrence,
  type Plan,
  type PlanChange,
  placeOnward,
} from '../core'

/** How a day is eased: `light` keeps its first session still to come, `off` keeps none (CAP-light-rule) */
export type DayEase = 'light' | 'off'

export interface EasedDay {
  mode: DayEase
  /** The session the day keeps, for `light`; null when it keeps none or has none to come */
  kept: Occurrence | null
  /** What moves on, in order, with the new slot */
  moves: { event: Occurrence; s: number; e: number }[]
  /** Sessions no study day within the span had room for: they stay where they are */
  unplaced: Occurrence[]
  change: PlanChange
}

/**
 * Today eased in one press (CAP-light-rule, CAP-light-budget): its open sessions, but the first still to come for `light`, go to the
 * nearest free slots of the next study days, each into a week that holds it within its capacity and a day within the
 * day limit, so the plan ends later instead of a week going over. It is the free-slot placer that finds each place. `busy` is the person's own
 * calendar. Null when no session is open today, when `light` has only the one session to keep, or when nothing found room.
 */
export function easeDay(plan: Plan, now: number, mode: DayEase, busy: BusyBlock[] = []): EasedDay | null {
  const today = startOfDay(now)
  const hidden = hiddenCalendarIds(plan)
  const open = occurrences(plan, today, today + DAY, hidden)
    .filter((o) => isSession(o) && !o.done && !o.skipped && !o.allDay && startOfDay(o.s) === today)
    .toSorted((a, b) => a.s - b.s || a.uid.localeCompare(b.uid))
  const kept = mode === 'light' ? (open.find((o) => o.e > now) ?? null) : null
  const leaving = open.filter((o) => o !== kept)
  const { moves, unplaced, sessionMoves } = placeOnward(plan, leaving, today + DAY, busy)
  if (!moves.length) return null
  return { mode, kept, moves, unplaced, change: { type: 'events.move', moves: sessionMoves } }
}
