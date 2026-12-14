import { isSession } from './progress'
import type { PlanEvent } from './types'

/**
 * What became of an event by now. Missed is the one past outcome that asks for an answer: a session not ticked done or
 * skipped once its end has passed. Only a session can be missed; any other event just passes.
 */
export type Outcome = 'done' | 'skipped' | 'missed' | 'now' | 'ahead'

/** The outcome of an occurrence at `now` (Minsk wall-clock ms); without a clock nothing is missed or now. */
export function outcomeOf(o: PlanEvent & { s: number; e: number }, now: number | null): Outcome {
  if (o.skipped) return 'skipped'
  if (o.done) return 'done'
  if (now === null) return 'ahead'
  if (o.s <= now && now < o.e) return 'now'
  return o.e <= now && isSession(o) ? 'missed' : 'ahead'
}
