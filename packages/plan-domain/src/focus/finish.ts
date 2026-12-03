import { parseLocal, toLocalString, toMinsk, ymd, type PlanChange, type PlanEvent } from '../core'

const MINUTE = 60_000
const DAY_MINUTES = 24 * 60

export type FinishRecord = Pick<Extract<PlanChange, { type: 'session.finish' }>, 'actual' | 'began' | 'paused'>

/** What Finish logs: whole minutes, inside the 5 minutes to a day that a session's time may take. */
export const loggedMinutes = (ms: number) => Math.min(DAY_MINUTES, Math.max(5, Math.round(ms / MINUTE)))

/**
 * What Finish stores besides the time: the stopwatch's first start as Minsk wall-clock and the minutes it stood.
 * `elapsed` is the time it counted, `began` and `at` are epoch ms of its first start and of the finish.
 */
export const finishRecord = (elapsed: number, began: number, at: number): FinishRecord => ({
  actual: loggedMinutes(elapsed),
  began: toLocalString(toMinsk(began)),
  paused: Math.min(DAY_MINUTES, Math.max(0, Math.round((at - began - elapsed) / MINUTE))),
})

/** A run Finish asks about before it logs it, and whether it went past midnight. */
export interface LongRun {
  overnight: boolean
}

/**
 * A run longer than twice the plan of `session`, or one that went past midnight in Minsk to a day after the one the
 * session was planned to end on: what a stopwatch left running looks like, and the outlier that moves a course's pace
 * most (docs/estimate-accuracy-research.md, 5.3). Null for an ordinary run. `elapsed` is ms, `began` and `at` epoch
 * ms of the first start and of the finish.
 */
export function longRun(
  elapsed: number,
  session: Pick<PlanEvent, 'start' | 'end'>,
  began: number,
  at: number,
): LongRun | null {
  const planned = parseLocal(session.end) - parseLocal(session.start)
  const finished = ymd(toMinsk(at))
  // A session planned from 23:00 to 01:00 ends on the next day by plan, not because the stopwatch was forgotten.
  const overnight = finished !== ymd(toMinsk(began)) && finished > ymd(parseLocal(session.end) - 1)
  return overnight || elapsed > 2 * planned ? { overnight } : null
}
