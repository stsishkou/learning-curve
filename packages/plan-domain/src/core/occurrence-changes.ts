import type { PlanChange } from './changes'
import { parseLocal, startOfDay, toLocalString, weekday, ymd } from './dates'
import type { Occurrence } from './occurrences'
import { followingOf, movePatch, swapDay } from './recurrence'
import type { PlanEvent } from './types'

/** One repeat of a series stops happening on `day` (`YYYY-MM-DD`); the other repeats stay. */
export const skipDay = (event: PlanEvent, day: string): PlanChange => ({
  type: 'event.patch',
  uid: event.uid,
  patch: { skip: [...(event.skip ?? []), day] },
})

/** An occurrence moved to a new slot: a repeat leaves its series and moves alone, anything else is patched. */
export function moveOccurrence(o: Occurrence, slot: { s: number; e: number }): PlanChange {
  if (!o.rrule) return { type: 'event.patch', uid: o.uid, patch: movePatch(o, o.s, slot.s, slot.e) }
  const start = o.allDay ? startOfDay(slot.s) : slot.s
  const end = o.allDay ? start + (parseLocal(o.end) - parseLocal(o.start)) : slot.e
  return { type: 'event.detach', uid: o.uid, day: ymd(o.s), start: toLocalString(start), end: toLocalString(end) }
}

/** An occurrence removed: one repeat of a series is skipped, anything else goes to the trash. */
export const removeOccurrence = (o: Occurrence): PlanChange =>
  o.rrule ? skipDay(o, ymd(o.s)) : { type: 'event.remove', uid: o.uid }

/** Which repeats of a series a change is for: the one it was made on, that one and the later ones, or all */
export type RepeatScope = 'this' | 'following' | 'all'
export const REPEAT_SCOPES: readonly RepeatScope[] = ['this', 'following', 'all']

/**
 * A repeat moved to a new slot, for the repeats `scope` names: alone, or as the series from that repeat on, whose
 * first repeat takes the slot, or as the whole series.
 */
export function moveRepeats(o: Occurrence, slot: { s: number; e: number }, scope: RepeatScope): PlanChange {
  if (scope === 'this' || !o.rrule) return moveOccurrence(o, slot)
  const s = o.allDay ? startOfDay(slot.s) : slot.s
  const e = o.allDay ? s + (parseLocal(o.end) - parseLocal(o.start)) : slot.e
  if (scope === 'all') return { type: 'event.patch', uid: o.uid, patch: movePatch(o, o.s, s, e) }
  const day = ymd(o.s)
  const rrule = swapDay(followingOf(o, day).rrule ?? o.rrule, weekday(o.s), weekday(s))
  return {
    type: 'event.following',
    uid: o.uid,
    day,
    patch: { start: toLocalString(s), end: toLocalString(e), rrule },
  }
}

/** The repeat of `event` on `day` (`YYYY-MM-DD`) removed, with the repeats `scope` names. */
export function removeRepeats(event: PlanEvent, day: string, scope: RepeatScope): PlanChange {
  if (scope === 'this') return skipDay(event, day)
  if (scope === 'following') return { type: 'event.following', uid: event.uid, day, patch: null }
  return { type: 'event.remove', uid: event.uid }
}
