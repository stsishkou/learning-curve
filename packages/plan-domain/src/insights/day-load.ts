import type { BusyBlock } from '../core/busy'
import type { PlanChange } from '../core/changes'
import { DAY, HOUR, parseLocal, startOfDay, toLocalString } from '../core/dates'
import { deadlineOf } from '../core/deadlines'
import { hiddenCalendarIds } from '../core/edits'
import { aimOf } from '../core/exam'
import { nearestFreeSlot, type NearestSlot } from '../core/free-slot'
import { occurrences, type Occurrence } from '../core/occurrences'
import { isSession } from '../core/progress'
import type { Plan } from '../core/types'

/** A gap shorter than this is a pause between two things, not free time */
const GAP = HOUR / 2

/** One row of the day: something of the plan, or the free time before it. Minsk wall-clock ms. */
export type DayRow = { kind: 'event'; event: Occurrence } | { kind: 'free'; s: number; e: number }

/** What is left of the day's study */
export interface DayLoad {
  sessions: number
  hours: number
  /** When the last of them ends */
  end: number
  last: Occurrence
}

const timedToday = (plan: Plan, now: number) => {
  const today = startOfDay(now)
  return occurrences(plan, today, today + DAY, hiddenCalendarIds(plan))
    .filter((o) => !o.allDay && o.s >= today)
    .toSorted((a, b) => a.s - b.s || a.e - b.e)
}

/** The day by the clock: everything with an hour that starts today, and the free time still ahead between two of them. */
export function dayRows(plan: Plan, now: number): DayRow[] {
  const rows: DayRow[] = []
  let free = now
  for (const event of timedToday(plan, now)) {
    if (event.s - free >= GAP) rows.push({ kind: 'free', s: free, e: event.s })
    rows.push({ kind: 'event', event })
    // A spare slot of the plan is free time itself, and a skipped session gives its time back.
    if (event.availability !== 'free' && !event.skipped) free = Math.max(free, event.e)
  }
  return rows
}

/** The sessions of today without an answer whose time is not over; null when none is left. */
export function dayLoad(plan: Plan, now: number): DayLoad | null {
  const left = timedToday(plan, now).filter((o) => isSession(o) && !o.done && o.e > now)
  const last = left.reduce<Occurrence | null>((late, o) => (late === null || o.e > late.e ? o : late), null)
  if (!last) return null
  // A session under way counts from now: its first minutes are spent.
  return {
    sessions: left.length,
    hours: left.reduce((sum, o) => sum + (o.e - Math.max(o.s, now)) / HOUR, 0),
    end: last.e,
    last,
  }
}

/** Today's last session on another day, with what that does to the week it lands in */
export interface LighterDay {
  uid: string
  slot: NearestSlot
  change: PlanChange
}

/**
 * Today without its last session: moved to the nearest free slot of a later day, at its own hour when that is free.
 * Null while fewer than two sessions are left, for one already under way, and when no slot comes before its course's
 * deadline.
 */
export function lighterDay(plan: Plan, now: number, busy: BusyBlock[] = []): LighterDay | null {
  const load = dayLoad(plan, now)
  if (!load || load.sessions < 2 || load.last.s <= now) return null
  const { uid, s, e, calendar } = load.last
  const slot = nearestFreeSlot(plan, {
    from: startOfDay(now) + DAY,
    length: e - s,
    preferHour: (s - startOfDay(s)) / HOUR,
    except: { uid, s, e, study: true },
    busy,
    calendar,
  })
  if (!slot) return null
  const deadline = load.last.kind === 'review' ? deadlineOf(plan, calendar) : aimOf(plan, calendar)
  if (deadline !== null && slot.e > parseLocal(`${deadline}T00:00`)) return null
  const patch = { start: toLocalString(slot.s), end: toLocalString(slot.e) }
  return { uid, slot, change: { type: 'event.patch', uid, patch } }
}
