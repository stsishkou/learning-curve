import {
  DAY,
  HOUR,
  isSession,
  isStudy,
  nearestFreeSlot,
  studyDayOf,
  toLocalString,
  toMinsk,
  weekday,
  windowsByDay,
  ymd,
  type BusyBlock,
  type Occurrence,
  type Plan,
} from '../core'
import type { FocusState } from './state'

const MINUTE = 60_000
/** What each put-off after the first of a day moves by: the first takes the minutes the screen keeps */
const STEPS = [30, 60, 120] as const
/** The day of a put-off turns here, not at midnight: an evening of study runs past it */
const DAY_TURNS = 5 * HOUR

/** The events put off on `day`, each by the minutes of its last put-off */
export interface PutOffs {
  /** `YYYY-MM-DD` */
  day: string
  last: Record<string, number>
}

/** What the next put-off of an event may be, for a screen to name on its button before the press */
export interface FocusPutOff {
  /** Put off today already: the minutes the next one takes; absent, the screen's own first step */
  minutes?: number
  /** Minsk wall-clock end of the study day's last window: a start put off to it or past it goes to `next` instead */
  until?: string
  /** The start of the next free slot on a later day; absent when there is none */
  next?: string
}

/** The day a put-off made at `at`, UTC epoch ms, counts for */
const dayOf = (at: number) => ymd(toMinsk(at) - DAY_TURNS)

/** The minutes `uid` was last put off by on the day of `at`; undefined when it was not */
export const lastPutOff = ({ putOffs }: FocusState, uid: string, at: number): number | undefined =>
  putOffs?.day === dayOf(at) ? putOffs.last[uid] : undefined

/** The put-offs after `uid` was put off by `minutes` at `at`, or, with null, taken off the count */
export function withPutOff(
  { putOffs }: FocusState,
  uid: string,
  minutes: number | null,
  at: number,
): PutOffs | undefined {
  const day = dayOf(at)
  const others = Object.entries(putOffs?.day === day ? putOffs.last : {}).filter(([other]) => other !== uid)
  const last = Object.fromEntries(minutes === null ? others : [...others, [uid, minutes]])
  return Object.keys(last).length > 0 ? { day, last } : undefined
}

/** `putOff` of the snapshot's row for `event` at `now`, UTC epoch ms; undefined when there is nothing to say. */
export function putOffOf(
  plan: Plan,
  state: FocusState,
  event: Occurrence,
  now: number,
  busy: readonly BusyBlock[],
): FocusPutOff | undefined {
  const before = lastPutOff(state, event.uid, now)
  const minutes = before === undefined ? undefined : (STEPS.find((step) => step > before) ?? 120)
  const step = minutes === undefined ? {} : { minutes }
  const windows = windowsByDay(plan.meta.studyTime ?? [])
  const day = studyDayOf(event.s, windows)
  const spans = windows.get(weekday(day))
  const close = spans && isSession(event) ? day + Math.max(...spans.map((w) => w.close)) * MINUTE : null
  // A session put after the last window by hand has no evening to run out of.
  if (close === null || event.s >= close) return minutes === undefined ? undefined : step
  const slot = nearestFreeSlot(plan, {
    from: Math.max(toMinsk(now), day + DAY),
    length: event.e - event.s,
    except: { uid: event.uid, s: event.s, e: event.e, study: isStudy(event) },
    busy: [...busy],
    calendar: event.calendar,
  })
  return { ...step, until: toLocalString(close), ...(slot ? { next: toLocalString(slot.s) } : {}) }
}
