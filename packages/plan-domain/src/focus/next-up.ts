import { addDays, DAY, HOUR, parseLocal, startOfDay, toMinsk, ymd, type AwayKind } from '../core'
import type { FocusSession, FocusSnapshot } from './snapshot'
import { elapsedAt } from './state'

const MINUTE = 60_000
/** Up to here a session ahead is told by how long is left, past it by its hour */
const NEAR = 90 * MINUTE
/** From here a session ahead is close enough to start */
const SOON = 10 * MINUTE
/** Days ahead a session is still worth naming */
const AHEAD = 21

/** What comes next, as every place that says it in one line reads it. Times are Minsk wall-clock ms. */
export type NextUp =
  /** The stopwatch holds a session: what is left of its planned time, below 0 once it is over */
  | { kind: 'timed'; session: FocusSession; running: boolean; left: number; share: number }
  /** A session's time has come and nobody started it */
  | { kind: 'started'; session: FocusSession; since: number }
  /** Something that is no session is on, such as a gym slot */
  | { kind: 'event'; session: FocusSession; until: number }
  /** The next thing today, near enough to count down to; `soon` in its last ten minutes */
  | { kind: 'near'; session: FocusSession; left: number; soon: boolean }
  /** The next thing today, further off: `free` when something of the day is already behind */
  | { kind: 'later'; session: FocusSession; at: number; free: boolean }
  /** A day away with nothing left on it; `until` is its last day, null when it runs past what is known */
  | { kind: 'away'; away: AwayKind; name: string | null; until: number | null }
  /** Nothing more today: the next session's day and hour; `closed` when every session of today is answered */
  | { kind: 'ahead'; session: FocusSession; at: number; days: number; closed: boolean }

/** The run of days away that holds today, when it keeps study off it */
function awayNow(snapshot: FocusSnapshot, today: string): NextUp | null {
  const blocking = (snapshot.away ?? []).filter((a) => a.blocks)
  const own = blocking.find((a) => a.day === today)
  if (!own) return null
  const days = new Set(blocking.map((a) => a.day))
  let last = today
  while (days.has(addDays(last, 1))) last = addDays(last, 1)
  // The snapshot knows a week of days away: a run that reaches its end may go on past it.
  const known = last < ymd(parseLocal(`${today}T00:00`) + 6 * DAY)
  return { kind: 'away', away: own.kind, name: own.name ?? null, until: known ? parseLocal(`${last}T00:00`) : null }
}

/**
 * What to say comes next at `at`, UTC epoch ms, from the snapshot every screen already reads; null when nothing is
 * ahead within three weeks. The stopwatch leads, then what is on now, then the rest of today, then the day after.
 */
export function nextUp(snapshot: FocusSnapshot, at: number): NextUp | null {
  const now = toMinsk(at)
  const { watch } = snapshot.state
  const timed = watch && snapshot.queue.find((s) => s.uid === watch.uid)
  if (watch && timed) {
    const planned = timed.planned * MINUTE
    const elapsed = elapsedAt(watch, at)
    return {
      kind: 'timed',
      session: timed,
      running: watch.startedAt !== null,
      left: planned - elapsed,
      share: planned ? Math.min(1, elapsed / planned) : 1,
    }
  }
  const today = snapshot.today.filter((s) => !s.allDay)
  const pending = today.filter((s) => s.state === 'open' || s.state === 'event')
  const on = pending.filter((s) => parseLocal(s.start) <= now && now < parseLocal(s.end))
  const session = on.find((s) => s.state === 'open')
  if (session) return { kind: 'started', session, since: now - parseLocal(session.start) }
  const [event] = on
  if (event) return { kind: 'event', session: event, until: parseLocal(event.end) }
  const next = pending.find((s) => parseLocal(s.start) > now)
  if (next) {
    const start = parseLocal(next.start)
    const left = start - now
    if (left <= NEAR) return { kind: 'near', session: next, left, soon: left <= SOON }
    return { kind: 'later', session: next, at: start, free: today.some((s) => parseLocal(s.end) <= now) }
  }
  const day = startOfDay(now)
  const away = awayNow(snapshot, ymd(day))
  if (away) return away
  const ahead = [...snapshot.queue, ...snapshot.more].find(
    (s) => s.state === 'open' && parseLocal(s.start) >= day + DAY,
  )
  if (!ahead) return null
  const start = parseLocal(ahead.start)
  const days = Math.round((startOfDay(start) - day) / (24 * HOUR))
  if (days > AHEAD) return null
  const sessions = today.filter((s) => s.state !== 'event')
  return {
    kind: 'ahead',
    session: ahead,
    at: start,
    days,
    closed: sessions.length > 0 && sessions.every((s) => s.state !== 'open'),
  }
}
