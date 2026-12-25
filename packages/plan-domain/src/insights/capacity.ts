import {
  addDays,
  applyChange,
  applyEdits,
  blocksStudy,
  coversDay,
  deadlineOf,
  DAY,
  emptyEdits,
  hiddenCalendarIds,
  HOUR,
  isSession,
  lastDayOf,
  mondayOf,
  occurrences,
  parseLocal,
  placeOnward,
  queueRank,
  startOfDay,
  weekBudget,
  weekday,
  weeklyHours,
  ymd,
  type BusyBlock,
  type DayEntry,
  type Occurrence,
  type Plan,
  type PlanChange,
  type SessionMove,
  type WeekCapacity,
} from '../core'

/** A week lowered, and what that moves out of it as it is shown before it is stored (CAP-week-moves) */
export interface EasedWeek {
  /** The hours that no longer fit the lowered weeks, before anything moves */
  over: number
  /** Sessions that leave, in the order they were taken, with the slot each takes */
  moves: { event: Occurrence; s: number; e: number }[]
  /** Sessions no day within the span had room for: they stay, and their week stays over */
  unplaced: Occurrence[]
  /** The lowerings, then the moves when there are any: one step */
  changes: PlanChange[]
}

export interface Lowering {
  /** Monday of the week, Minsk wall-clock ms */
  monday: number
  /** null: the week as usual */
  capacity: WeekCapacity | null
}

/**
 * Weeks lowered to their capacities, together. Each week's sessions it can no longer hold, from the courses that can
 * best afford it (see `fitWeeks`) and only those still to come, go to the nearest free slots from `now` on through the free-slot placer, so every week stays
 * within its own capacity, the ones lowered here included, and the plan ends later (CAP-week-moves, CAP-week-hard).
 */
export function easeWeeks(plan: Plan, lowerings: readonly Lowering[], now: number, busy: BusyBlock[] = []): EasedWeek {
  const lowerChanges = lowerings.map(({ monday, capacity }): PlanChange => ({
    type: 'week.capacity',
    week: ymd(monday),
    capacity,
  }))
  // The edits restart from the weeks already lowered, which an edit of its own would otherwise replace.
  const start = plan.meta.weekCapacity ? { ...emptyEdits(), weekCapacity: { ...plan.meta.weekCapacity } } : emptyEdits()
  const lowered = applyEdits(
    plan,
    lowerChanges.reduce((edits, change) => applyChange(plan, edits, change, now), start),
  ).plan
  const fit = fitWeeks(
    lowered,
    lowerings.map(({ monday }) => monday),
    now,
    busy,
  )
  const changes: PlanChange[] = [
    ...lowerChanges,
    ...(fit.sessionMoves.length ? [{ type: 'events.move' as const, moves: fit.sessionMoves }] : []),
  ]
  return { over: fit.over, moves: fit.moves, unplaced: fit.unplaced, changes }
}

/** The plan after the moves of sessions that are not repeats' occurrences, for placing the next ones against it. */
const moved = (plan: Plan, moves: readonly SessionMove[]): Plan => {
  const to = new Map(moves.filter((move) => move.day === undefined).map((move) => [move.uid, move]))
  return {
    ...plan,
    events: plan.events.map((e) => {
      const move = to.get(e.uid)
      return move ? { ...e, start: move.start, end: move.end } : e
    }),
  }
}

/** What `fitWeeks` moved out of weeks that held more than their capacity */
export interface Fit {
  over: number
  moves: EasedWeek['moves']
  unplaced: Occurrence[]
  sessionMoves: SessionMove[]
}

/**
 * The weeks of `mondays` held to their capacity (`weekBudget`): the sessions each can no longer hold, taken from the
 * courses that can best afford it (no deadline, then the later deadline, then the lower priority; within a course the
 * latest first) and only those still to come, go to the nearest free slots of the weeks after it, so that no week, these
 * included, ends above its capacity and the plan ends later (CAP-week-hard). Other placers that may lay work on a lowered week call
 * it after they move.
 */
export function fitWeeks(plan: Plan, mondays: readonly number[], now: number, busy: BusyBlock[] = []): Fit {
  const rank = queueRank(plan)
  const deadline = new Map(plan.calendars.map((c) => [c.id, deadlineOf(plan, c.id) ?? '']))
  // A course with no deadline has none to miss, so it gives up sessions before one with a deadline; a nearer deadline
  // is the last to lose any. Within one course the order is time alone, so the parts of a topic keep theirs.
  const leavesFirst = (a: Occurrence, b: Occurrence): number => {
    if (a.calendar === b.calendar) return 0
    const da = deadline.get(a.calendar) ?? ''
    const db = deadline.get(b.calendar) ?? ''
    if (da !== db) return da === '' ? -1 : db === '' ? 1 : db.localeCompare(da)
    return rank(b.calendar) - rank(a.calendar)
  }
  let standing = plan
  let over = 0
  const moves: Fit['moves'] = []
  const unplaced: Occurrence[] = []
  const sessionMoves: SessionMove[] = []
  for (const monday of mondays.toSorted((a, b) => a - b)) {
    const excess = Math.max(0, (weeklyHours(standing)[ymd(monday)] ?? 0) - weekBudget(standing, monday))
    over += excess
    const coming = occurrences(standing, Math.max(now, monday), monday + 7 * DAY, hiddenCalendarIds(standing))
      .filter((o) => isSession(o) && !o.done && !o.skipped && !o.allDay && o.s > now)
      .toSorted((a, b) => leavesFirst(a, b) || b.s - a.s || b.uid.localeCompare(a.uid))
    let left = excess
    const leaving: Occurrence[] = []
    for (const o of coming) {
      if (left <= 1e-9) break
      leaving.push(o)
      left -= (o.e - o.s) / HOUR
    }
    const placed = placeOnward(
      standing,
      leaving.toSorted((a, b) => a.s - b.s),
      // A later week: an earlier one would pull work the person has not reached yet towards today.
      Math.max(now, monday + 7 * DAY),
      busy,
    )
    moves.push(...placed.moves)
    unplaced.push(...placed.unplaced)
    sessionMoves.push(...placed.sessionMoves)
    standing = moved(standing, placed.sessionMoves)
  }
  return { over, moves, unplaced, sessionMoves }
}

/** One week lowered: `easeWeeks` of a single week. */
export const easeWeek = (
  plan: Plan,
  monday: number,
  capacity: WeekCapacity | null,
  now: number,
  busy: BusyBlock[] = [],
): EasedWeek => easeWeeks(plan, [{ monday, capacity }], now, busy)

/**
 * The weeks after sick leave, as the planner first offers them (CAP-return-default): the first week back at half its
 * hours, the next at three quarters, then the usual. The person sees and changes these before anything is stored; the
 * research the offer rests on supports returning gradually and letting the person set the level, not these numbers.
 */
export const RETURN_SHARES = [0.5, 0.75] as const

/** How long after a sick leave ended it is still asked about */
const RETURN_DAYS = 14

/** The calm offer made to someone back from sick leave: which leave, and the weeks with the share offered for each */
export interface ReturnOffer {
  /** The id of the sick leave, to remember that it was answered */
  key: string
  entry: DayEntry
  weeks: { monday: number; share: number }[]
}

/**
 * Someone back from sick leave (`entry`, the last of its days within the last two weeks, today a day it does not keep
 * study off) is offered the weeks that follow at a lowered share, so the weeks after an illness are not refilled to the
 * budget (CAP-return-offer). Null when no leave ended lately, when no session is left to ease, or when the person
 * already lowered one of the weeks: the offer is never made twice over a choice.
 */
export function returnOffer(plan: Plan, now: number): ReturnOffer | null {
  const today = ymd(startOfDay(now))
  const entries = plan.meta.days ?? []
  if (entries.some((e) => blocksStudy(e, plan.meta.away) && coversDay(e, today))) return null
  const entry = entries
    .filter((e) => e.kind === 'sick' && lastDayOf(e) < today && lastDayOf(e) >= addDays(today, -RETURN_DAYS))
    .toSorted((a, b) => lastDayOf(b).localeCompare(lastDayOf(a)))[0]
  if (!entry) return null
  const day = startOfDay(now)
  const first = mondayOf(day) + (weekday(day) % 6 === 0 ? 7 * DAY : 0)
  const weeks = RETURN_SHARES.map((share, i) => ({ monday: first + i * 7 * DAY, share }))
  if (weeks.some(({ monday }) => plan.meta.weekCapacity?.[ymd(monday)] !== undefined)) return null
  const open = plan.events.some((e) => isSession(e) && !e.done && !e.skipped && parseLocal(e.start) >= first)
  return open ? { key: entry.id, entry, weeks } : null
}
