import {
  DAY,
  hiddenCalendarIds,
  occurrences,
  parseLocal,
  startOfDay,
  toLocalString,
  type Occurrence,
  type Plan,
  type PlanChange,
  type PlanEvent,
} from '../core'

/** The minutes an event may be put off by in one press */
export const POSTPONE_MINUTES = [5, 10, 15, 30] as const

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

/**
 * The moves as changes. Every event that is no repeat goes into one change, so the shift is one step of history; a
 * repeat leaves its series for the day, which is a change, and a step, of its own.
 */
function changesOf(moves: readonly Move[]): PlanChange[] {
  const slot = ({ event, start }: Move) => ({
    start: toLocalString(start),
    end: toLocalString(start + event.e - event.s),
  })
  const plain = moves.filter((m) => !m.event.rrule).map((m) => ({ uid: m.event.uid, ...slot(m) }))
  const [first, ...rest] = plain
  const together: PlanChange[] = !first
    ? []
    : rest.length === 0
      ? [{ type: 'event.patch', uid: first.uid, patch: { start: first.start, end: first.end } }]
      : [{ type: 'events.move', moves: plain }]
  const detached = moves
    .filter((m) => m.event.rrule)
    .map((m): PlanChange => ({
      type: 'event.detach',
      uid: m.event.uid,
      day: toLocalString(m.event.s).slice(0, 10),
      ...slot(m),
    }))
  return [...together, ...detached]
}

/**
 * The changes that put the event `uid` off by about `minutes`, counted from `now`, Minsk wall-clock ms, or from its
 * start when that is still ahead: its new start is that moment on the nearest five minutes, always later than both.
 * It keeps its length, and a repeat moves for that day only. With `push`, each event of the day that a moved one
 * now lies over, and did not before, starts where that one ends and pushes the next in turn. Null when the event
 * may not be moved, or when any move would carry an event past midnight: nothing moves then.
 */
export function postponeSteps(
  plan: Plan,
  uid: string,
  now: number,
  minutes: number,
  { push = false, timed = null }: PostponeOptions = {},
): PlanChange[] | null {
  const today = startOfDay(now)
  const hidden = hiddenCalendarIds(plan)
  const single = plan.events.find((e) => e.uid === uid)
  if (!single) return null
  const pressed: Occurrence | undefined = single.rrule
    ? occurrences(plan, today, today + DAY, hidden).find((e) => e.uid === uid)
    : { ...single, s: parseLocal(single.start), e: parseLocal(single.end) }
  if (!pressed || !mayBePushed(pressed, timed)) return null
  const from = Math.max(now, pressed.s)
  const day = startOfDay(from)
  const near = Math.round((from + minutes * 60_000) / STEP) * STEP
  const start = near > from ? near : near + STEP
  const moved = [{ was: pressed.e, now: start + pressed.e - pressed.s }]
  const moves: Move[] = [{ event: pressed, start }]
  if (push) {
    const after = occurrences(plan, day, day + DAY, hidden)
      .filter((e) => e.uid !== uid && e.s >= pressed.s && mayBePushed(e, timed))
      .toSorted((a, b) => a.s - b.s || a.uid.localeCompare(b.uid))
    for (const next of after) {
      // What already lay over a moved event is left as it was: a shift never untangles the day.
      const pushers = moved.filter((m) => next.s >= m.was && next.s < m.now)
      if (pushers.length === 0) continue
      const pushed = Math.max(...pushers.map((m) => m.now))
      moved.push({ was: next.e, now: pushed + next.e - next.s })
      moves.push({ event: next, start: pushed })
    }
  }
  return moved.some((m) => startOfDay(m.now) !== day) ? null : changesOf(moves)
}
