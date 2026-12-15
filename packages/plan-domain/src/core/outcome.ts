import { parseLocal } from './dates'
import { isSession } from './progress'
import { studyDayOf, windowsByDay } from './study-window'
import type { PlanEvent, StudyWindow } from './types'

/**
 * What became of an event by now. Missed is the one past outcome that asks for an answer: a session not ticked done or
 * skipped once its study day is over. Until then it is waiting: the person may still be at it, or about to tick it, so
 * it is not yet red. Only a session can be missed or wait; any other event just passes.
 */
export type Outcome = 'done' | 'skipped' | 'missed' | 'waiting' | 'now' | 'ahead'

/**
 * Whether the study day of `start` ended before the study day of `now`: the calendar day, or the evening before for a
 * moment after midnight inside one of `studyTime`'s windows that opened then.
 */
export function studyDayPassed(start: number, now: number, studyTime: readonly StudyWindow[] = []): boolean {
  const byDay = windowsByDay(studyTime)
  return studyDayOf(start, byDay) < studyDayOf(now, byDay)
}

/**
 * The outcome of an occurrence at `now` (Minsk wall-clock ms), with the plan's study windows for where a day ends;
 * without a clock nothing is missed, waiting or now.
 */
export function outcomeOf(
  o: PlanEvent & { s: number; e: number },
  now: number | null,
  studyTime?: readonly StudyWindow[],
): Outcome {
  if (o.skipped) return 'skipped'
  if (o.done) return 'done'
  if (now === null) return 'ahead'
  if (o.s <= now && now < o.e) return 'now'
  if (o.e > now || !isSession(o)) return 'ahead'
  return studyDayPassed(o.s, now, studyTime) ? 'missed' : 'waiting'
}

/**
 * Whether `e` is missed at `now`: its outcome, with the plan's study windows for where a day ends. Every count, list and
 * placer of missed sessions asks this, so a session waiting for its mark is missed nowhere.
 */
export const isMissed = (e: PlanEvent, now: number, studyTime?: readonly StudyWindow[]): boolean =>
  outcomeOf({ ...e, s: parseLocal(e.start), e: parseLocal(e.end) }, now, studyTime) === 'missed'
