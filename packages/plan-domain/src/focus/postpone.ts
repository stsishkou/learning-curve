import { isSession, parseLocal, startOfDay, toLocalString, type Plan, type PlanChange } from '../core'

/** The minutes a session may be put off by in one press */
export const POSTPONE_MINUTES = [5, 10, 15, 30] as const

/** A session put off starts on this grid, as a sitting does */
const STEP = 5 * 60_000

/**
 * The change that puts the open session `uid` off by about `minutes`, counted from `now`, Minsk wall-clock ms, or
 * from its start when that is still ahead: its new start is that moment on the nearest five minutes, always later
 * than both. It keeps its length. Null when it is not an open session with hours, or when the move would carry it
 * past midnight.
 */
export function postponeStep(
  plan: Plan,
  uid: string,
  now: number,
  minutes: number,
): Extract<PlanChange, { type: 'event.patch' }> | null {
  const session = plan.events.find((e) => e.uid === uid && isSession(e) && !e.done && !e.allDay)
  if (!session) return null
  const length = parseLocal(session.end) - parseLocal(session.start)
  const from = Math.max(now, parseLocal(session.start))
  const near = Math.round((from + minutes * 60_000) / STEP) * STEP
  const start = near > from ? near : near + STEP
  if (startOfDay(start + length) !== startOfDay(from)) return null
  return { type: 'event.patch', uid, patch: { start: toLocalString(start), end: toLocalString(start + length) } }
}
