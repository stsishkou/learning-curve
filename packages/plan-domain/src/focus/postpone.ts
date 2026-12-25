import {
  DAY,
  hiddenCalendarIds,
  isSession,
  occurrences,
  parseLocal,
  startOfDay,
  toLocalString,
  type Occurrence,
  type Plan,
  type PlanChange,
  type PlanEvent,
} from '../core'

/** The minutes an event may be put off by in one press: a screen's first step up to 30, the growing ones after it */
export const POSTPONE_MINUTES = [5, 10, 15, 30, 60, 120] as const

/** An event put off starts on this grid, as a sitting does */
const STEP = 5 * 60_000

export interface PostponeOptions {
  /** Also move each event the move would now overlap */
  push?: boolean
  /** The event on the stopwatch, which never moves */
  timed?: string | null
}

/**
 * Whether a press may move `event`: it has hours and a reminder, is not finished and is not being timed. The one
 * place that says so, for the event put off and for each one it pushes.
 */
export const mayBePushed = (event: PlanEvent, timed: string | null): boolean =>
  !event.allDay && event.reminder !== 'off' && !event.done && event.uid !== timed

interface Move {
  event: Occurrence
  start: number
}

const slotOf = ({ event, start }: Move) => ({
  start: toLocalString(start),
  end: toLocalString(start + event.e - event.s),
})

/** The moves as one change, so a shift is one step of history; a repeat leaves its series for the day. */
function changeOf(moves: readonly Move[]): PlanChange | null {
  const [first, ...rest] = moves
  if (!first) return null
  const dayOf = (move: Move) => toLocalString(move.event.s).slice(0, 10)
  if (rest.length > 0) {
    return {
      type: 'events.move',
      moves: moves.map((m) => ({
        uid: m.event.uid,
        ...slotOf(m),
        ...(m.event.rrule ? { day: dayOf(m) } : {}),
      })),
    }
  }
  return first.event.rrule
    ? { type: 'event.detach', uid: first.event.uid, day: dayOf(first), ...slotOf(first) }
    : { type: 'event.patch', uid: first.event.uid, patch: slotOf(first) }
}

/**
 * The events pushed once `first` is held until `until`: each one it now lies over, and did not before, starts where it
 * ends and pushes the next in turn, past midnight too.
 */
function pushedAfter(plan: Plan, first: Occurrence, start: number, until: number, timed: string | null): Move[] {
  const moved = [{ was: first.e, start, now: until }]
  const moves: Move[] = []
  // A chain ends at its first gap: two days hold any chain a press can start.
  const after = occurrences(plan, first.s, first.s + 2 * DAY, hiddenCalendarIds(plan))
    .filter((e) => e.uid !== first.uid && e.s >= first.s && mayBePushed(e, timed))
    .toSorted((a, b) => a.s - b.s || a.uid.localeCompare(b.uid))
  for (const next of after) {
    // What already lay over a moved event is left as it was: a shift never untangles the day.
    const pushers = moved.filter((m) => next.s >= m.was && next.s < m.now && next.e > m.start)
    if (pushers.length === 0) continue
    const pushed = Math.max(...pushers.map((m) => m.now))
    moved.push({ was: next.e, start: pushed, now: pushed + next.e - next.s })
    moves.push({ event: next, start: pushed })
  }
  return moves
}

/** What a press at `now` on `uid` moves: a repeat's occurrence of today, else the event. Null when it may not move. */
function pressedOf(plan: Plan, uid: string, now: number, timed: string | null): Occurrence | null {
  const today = startOfDay(now)
  const single = plan.events.find((e) => e.uid === uid)
  if (!single) return null
  const pressed: Occurrence | undefined = single.rrule
    ? occurrences(plan, today, today + DAY, hiddenCalendarIds(plan)).find((e) => e.uid === uid)
    : { ...single, s: parseLocal(single.start), e: parseLocal(single.end) }
  return pressed && mayBePushed(pressed, timed) ? pressed : null
}

/**
 * The change that puts the event `uid` off to `to`, a Minsk wall-clock start later than its own and than `now`, its
 * length kept. Null when it may not be moved, or `to` is no such moment.
 */
export function postponeTo(
  plan: Plan,
  uid: string,
  now: number,
  to: string,
  timed: string | null = null,
): PlanChange | null {
  const event = pressedOf(plan, uid, now, timed)
  const start = parseLocal(to)
  return event && start > Math.max(now, event.s) ? changeOf([{ event, start }]) : null
}

/** `postponeSteps` before it is one change: the event put off first, then each one it pushes. Null when it may not move. */
function postponeMoves(
  plan: Plan,
  uid: string,
  now: number,
  minutes: number,
  { push = false, timed = null }: PostponeOptions,
): Move[] | null {
  const pressed = pressedOf(plan, uid, now, timed)
  if (!pressed) return null
  const from = Math.max(now, pressed.s)
  const near = Math.round((from + minutes * 60_000) / STEP) * STEP
  const start = near > from ? near : near + STEP
  const until = start + pressed.e - pressed.s
  return [{ event: pressed, start }, ...(push ? pushedAfter(plan, pressed, start, until, timed) : [])]
}

/**
 * The changes that put the event `uid` off by about `minutes`, counted from `now`, Minsk wall-clock ms, or from its
 * start when that is still ahead: its new start is that moment on the nearest five minutes, always later than both.
 * It keeps its length, may run past midnight, and a repeat moves for that day only. With `push`, each event that a
 * moved one now lies over, and did not before, starts where that one ends and pushes the next in turn, past midnight
 * too. Null when the event may not be moved.
 */
export function postponeSteps(
  plan: Plan,
  uid: string,
  now: number,
  minutes: number,
  options: PostponeOptions = {},
): PlanChange[] | null {
  const moves = postponeMoves(plan, uid, now, minutes, options)
  const change = moves && changeOf(moves)
  return change ? [change] : null
}

/** From here on a day counts as running late */
const LATE = 20 * 60_000

/** The day moved on after a late start, as it is shown before it is stored. Minsk wall-clock ms. */
export interface LateDay {
  /** How much later than planned the session in hand ends */
  late: number
  /** What moves, in order: the session itself while nobody has started it, then what it now lies over */
  moves: { event: Occurrence; s: number; e: number }[]
  change: PlanChange
}

/**
 * The rest of the day after a session that began 20 minutes late or more: the one on the stopwatch, with `left` of its
 * planned time to go, else the one whose time is on and nobody started, which then starts now. What moves is what
 * Shift later moves. Null while the day is not that late, or when nothing after the session is in its way.
 */
export function lateDay(plan: Plan, now: number, timed: { uid: string; left: number } | null): LateDay | null {
  const hidden = hiddenCalendarIds(plan)
  const [held] = plan.events
    .filter((e) => isSession(e) && !e.done && !e.allDay && (timed ? e.uid === timed.uid : !hidden.has(e.calendar)))
    .map((e): Occurrence => ({ ...e, s: parseLocal(e.start), e: parseLocal(e.end) }))
    .filter((o) => o.s <= now && (timed ? o.e >= startOfDay(now) : now < o.e))
    .toSorted((a, b) => a.s - b.s)
  if (!held) return null
  let moves: Move[] | null
  let late: number
  if (timed) {
    const until = Math.ceil((now + Math.max(0, timed.left)) / STEP) * STEP
    late = until - held.e
    moves = pushedAfter(plan, held, held.s, until, timed.uid)
    if (moves.length === 0) return null
  } else {
    moves = postponeMoves(plan, held.uid, now, 0, { push: true })
    // Without another event in the way there is no rest to move.
    if (!moves || moves.length < 2) return null
    late = (moves[0]?.start ?? held.s) - held.s
  }
  const change = changeOf(moves)
  if (late < LATE || !change) return null
  return { late, moves: moves.map(({ event, start }) => ({ event, s: start, e: start + event.e - event.s })), change }
}
