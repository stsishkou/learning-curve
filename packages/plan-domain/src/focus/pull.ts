import { isSession, parseLocal, startOfDay, toLocalString, type Plan, type PlanChange, type PlanEvent } from '../core'

/** A session taken ahead starts on this grid, as a sitting does */
const STEP = 5 * 60_000

const lengthOf = (event: PlanEvent) => parseLocal(event.end) - parseLocal(event.start)

/**
 * The change that takes the open session `uid` of a later day to work on at `now`, Minsk wall-clock ms; null when
 * it is not such a session. It keeps its length. The open sessions after it in its course each move up into the
 * slot of the one before, so the course ends a slot earlier and no day is left with a hole; the chain stops at the
 * first session longer than the slot it would take, which stays where it is with those after it.
 */
export function pullStep(plan: Plan, uid: string, now: number): Extract<PlanChange, { type: 'session.pull' }> | null {
  const open = plan.events.filter((e) => isSession(e) && !e.done)
  const session = open.find((e) => e.uid === uid)
  if (!session || startOfDay(parseLocal(session.start)) <= startOfDay(now)) return null
  const later = open
    .filter((e) => e.calendar === session.calendar && e.start > session.start)
    .toSorted((a, b) => a.start.localeCompare(b.start))
  const moves = []
  let slot = session
  for (const next of later) {
    if (lengthOf(next) > lengthOf(slot)) break
    moves.push({ uid: next.uid, start: slot.start, end: toLocalString(parseLocal(slot.start) + lengthOf(next)) })
    slot = next
  }
  const start = Math.floor(now / STEP) * STEP
  return {
    type: 'session.pull',
    uid,
    start: toLocalString(start),
    end: toLocalString(start + lengthOf(session)),
    moves,
  }
}
