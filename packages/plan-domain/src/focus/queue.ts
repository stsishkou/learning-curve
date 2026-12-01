import { hiddenCalendarIds, isSession, parseLocal, startOfDay, type Plan, type PlanEvent } from '../core'

/** How many sessions the queue lists */
const QUEUE = 6
/** How many of the queue's places sessions missed on earlier days may take, so today's still show */
const MISSED = 3
/** How many sessions past the queue a screen may ask to see */
const MORE = 40

/** The sessions Focus offers: every one not done, and the short list of the day. */
export interface FocusQueue {
  /** Every session not done, by start */
  open: PlanEvent[]
  queue: PlanEvent[]
  /** What follows the queue from today on, for a screen that lets the list be opened further */
  more: PlanEvent[]
}

/**
 * The queue of `plan` at `now`, Minsk wall-clock ms, or null while the present is not known: then it lists from the
 * first open session.
 */
export function focusQueue(plan: Plan, now: number | null): FocusQueue {
  const open = plan.events
    .filter((e) => isSession(e) && !e.done)
    .toSorted((a, b) => parseLocal(a.start) - parseLocal(b.start))
  const today = now === null ? null : startOfDay(now)
  // A calendar hidden from the list stays out of the queue; a stopwatch already running on one keeps its session.
  const parked = hiddenCalendarIds(plan)
  const shown = open.filter((e) => !parked.has(e.calendar))
  // Sessions missed on earlier days first, the most recent of them, so the backlog is in sight; then today on.
  const missed = today === null ? [] : shown.filter((e) => parseLocal(e.end) <= today).slice(-MISSED)
  const ahead = today === null ? shown : shown.filter((e) => parseLocal(e.start) >= today)
  const queue = [...missed, ...ahead].slice(0, QUEUE)
  return { open, queue, more: ahead.filter((e) => !queue.includes(e)).slice(0, MORE) }
}

/** What decides the session to time besides the queue */
export interface FocusChoice {
  /** Minsk wall-clock ms; null while the present is not known */
  now: number | null
  /** The uid the person picked */
  picked: string | undefined
  /** The uid the stopwatch holds time for */
  timed: string | null
  running: boolean
}

/**
 * The session Focus times. A running stopwatch keeps its session whatever was picked since: its time must not be
 * dropped by a link. Paused time comes next to the pick, so a reload does not switch away from it. Then the clock.
 */
export function sessionToTime(
  { open, queue }: Pick<FocusQueue, 'open' | 'queue'>,
  { now, picked, timed, running }: FocusChoice,
): PlanEvent | null {
  const byUid = (uid: string | null | undefined) => open.find((e) => e.uid === uid)
  const inProgress = now === null ? undefined : queue.find((e) => parseLocal(e.start) <= now && now < parseLocal(e.end))
  const upcoming = now === null ? undefined : queue.find((e) => parseLocal(e.end) > now)
  return (
    (running ? byUid(timed) : undefined) ??
    byUid(picked) ??
    byUid(timed) ??
    inProgress ??
    upcoming ??
    queue[0] ??
    open[0] ??
    null
  )
}
