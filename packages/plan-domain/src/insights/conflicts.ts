import type { BusyBlock } from '../core/busy'
import type { PlanChange } from '../core/changes'
import { DAY, HOUR, mondayOf, parseLocal, startOfDay, toLocalString } from '../core/dates'
import { deadlineOf, examOf } from '../core/deadlines'
import { aimOf } from '../core/exam'
import { FREE_SLOT_DAYS, freeSlots, type FreeSlot } from '../core/free-slot'
import { isStudy } from '../core/kinds'
import type { Plan, PlanEvent } from '../core/types'
import { hourPreference } from './good-hours'
import { withMoves } from './replan'

/** An event of the person's calendars outside the plan, as a read of an account found it. */
export interface OutsideEvent {
  title: string
  /** Minsk wall-clock ms, like every time of the plan */
  s: number
  e: number
  allDay?: boolean | undefined
  /** Its app marks it free: it takes no time */
  free?: boolean | undefined
}

/**
 * The least overlap that counts: a meeting that runs ten minutes into a session is a conflict, one that brushes its
 * first minutes is not worth a question. A session shorter than this counts at its own length.
 */
export const MIN_OVERLAP = 10 * 60_000

/** How many places an offer holds: the nearest one, and the others "Another time" steps through */
export const OFFER_SLOTS = 3

/** An open session an outside event sits on. */
export interface Conflict {
  /** One per session and outside event, as they stand: it names the pair the person answered Keep to */
  key: string
  /** The session as it stands */
  session: { uid: string; title: string; calendar: string; start: string; end: string; s: number; e: number }
  outside: { title: string; s: number; e: number }
  /** Milliseconds the two share */
  overlap: number
}

/** `uid@start~from-to`: a moved session, or a meeting that changed its time, is another pair and is asked again. */
export const conflictKey = (session: { uid: string; s: number }, outside: { s: number; e: number }): string =>
  `${session.uid}@${session.s}~${outside.s}-${outside.e}`

/** What an outside event takes from placement: a busy, timed event; a free one and a whole day take none here. */
const takesTime = (event: OutsideEvent): boolean => event.free !== true && event.allDay !== true

/** The sessions a conflict may be about: not a quiz nor an exam, whose day and hour are not the planner's to move. */
const movable = (e: PlanEvent): boolean => isStudy(e) && e.kind !== 'quiz' && e.kind !== 'exam'

/** What the answers of a person and the stopwatch take out of a detection. */
export interface DetectOptions {
  /** The uid of the session on the stopwatch, running or paused */
  running?: string | null | undefined
  /** Pairs the person answered Keep to */
  kept?: ReadonlySet<string> | undefined
}

/**
 * The open study sessions of the plan, ahead of `now`, that share at least `MIN_OVERLAP` with a busy, timed event
 * outside it (CF-detect). A done or skipped session, the one on the stopwatch and one whose pair the person answered
 * Keep to are left out; a session on two events is on the one it shares most with.
 */
export function detectConflicts(
  plan: Plan,
  outside: readonly OutsideEvent[],
  now: number,
  { running = null, kept = new Set<string>() }: DetectOptions = {},
): Conflict[] {
  const busy = outside.filter(takesTime)
  const found: Conflict[] = []
  for (const e of plan.events) {
    if (!movable(e) || e.done === true || e.uid === running) continue
    const s = parseLocal(e.start)
    const end = parseLocal(e.end)
    if (s <= now) continue
    const least = Math.min(MIN_OVERLAP, end - s)
    const best = busy
      .map((o) => ({ o, overlap: Math.min(end, o.e) - Math.max(s, o.s) }))
      .filter(({ overlap }) => overlap >= least)
      .toSorted((a, b) => b.overlap - a.overlap || a.o.s - b.o.s)
      .at(0)
    if (!best) continue
    const key = conflictKey({ uid: e.uid, s }, best.o)
    if (kept.has(key)) continue
    found.push({
      key,
      session: { uid: e.uid, title: e.title, calendar: e.calendar, start: e.start, end: e.end, s, e: end },
      outside: { title: best.o.title, s: best.o.s, e: best.o.e },
      overlap: best.overlap,
    })
  }
  return found.toSorted((a, b) => a.session.s - b.session.s)
}

/** The moment past which the session may not end: the day its course's material, or its recall, is due. */
function ceilingOf(plan: Plan, e: PlanEvent, s: number): number {
  const day =
    e.kind === 'review' ? (examOf(plan, e.calendar)?.day ?? deadlineOf(plan, e.calendar)) : aimOf(plan, e.calendar)
  const at = day === null ? Number.POSITIVE_INFINITY : parseLocal(`${day}T00:00`)
  // A session already past its day is not held to it: an offer must not be refused for what was late before.
  return at > s ? at : Number.POSITIVE_INFINITY
}

/** The start of the course's next open session after `s`: this one may not pass it, so the content keeps its order. */
function nextSibling(plan: Plan, e: PlanEvent, s: number): number {
  return plan.events
    .filter((o) => o.calendar === e.calendar && o.uid !== e.uid && movable(o) && o.kind !== 'review' && o.done !== true)
    .map((o) => parseLocal(o.start))
    .filter((start) => start > s)
    .reduce((first, start) => Math.min(first, start), Number.POSITIVE_INFINITY)
}

/**
 * Where the session of `conflict` could go, nearest first, at most `OFFER_SLOTS`, on different days (CF-slot): the
 * free-slot placer's answer inside the weekly budget, the day limit and the study windows, around the plan and every
 * outside event; and only inside the week the session stands in, ending before the course's next session and before
 * its exam's material-by day or its deadline. Empty when nothing fits: the person then has Reschedule.
 */
export function conflictSlots(
  plan: Plan,
  conflict: Conflict,
  outside: readonly OutsideEvent[],
  now: number,
): FreeSlot[] {
  const { uid, s, e } = conflict.session
  const event = plan.events.find((o) => o.uid === uid)
  if (!event) return []
  const busy: BusyBlock[] = outside.filter(takesTime).map(({ title, s: from, e: to }) => ({ title, s: from, e: to }))
  const length = e - s
  const week = mondayOf(s) + 7 * DAY
  const limit = Math.min(week, nextSibling(plan, event, s), ceilingOf(plan, event, s))
  const slots: FreeSlot[] = []
  const hours = hourPreference(plan, now)
  let from = now
  while (slots.length < OFFER_SLOTS) {
    const { inside } = freeSlots(plan, {
      from,
      length,
      preferHour: (s - startOfDay(s)) / HOUR,
      except: { uid, s, e, study: true },
      busy,
      days: FREE_SLOT_DAYS,
      calendar: event.calendar,
      hours,
    })
    if (!inside || inside.e > limit) break
    slots.push(inside)
    from = startOfDay(inside.s) + DAY
  }
  return slots
}

/** The update that moves the session of `conflict` into `slot`: an ordinary edit, one step of the history. */
export const conflictMove = (conflict: Pick<Conflict, 'session'>, slot: FreeSlot): PlanChange[] => [
  {
    type: 'event.patch',
    uid: conflict.session.uid,
    patch: { start: toLocalString(slot.s), end: toLocalString(slot.e) },
  },
]

/** A conflict with the places it could go. */
export interface ConflictOffer extends Conflict {
  /** Nearest first; empty when the week has no room, and the offer is Reschedule */
  slots: FreeSlot[]
}

/**
 * Every conflict of `plan` with its places. Each is offered places around the ones the conflicts before it were
 * offered, so two sessions of one meeting are never offered the same hour.
 */
export function conflictOffers(
  plan: Plan,
  outside: readonly OutsideEvent[],
  now: number,
  options: DetectOptions = {},
): ConflictOffer[] {
  let standing = plan
  return detectConflicts(plan, outside, now, options).map((conflict) => {
    const slots = conflictSlots(standing, conflict, outside, now)
    const [first] = slots
    if (first) {
      const move = { uid: conflict.session.uid, start: toLocalString(first.s), end: toLocalString(first.e) }
      standing = withMoves(standing, [move])
    }
    return { ...conflict, slots }
  })
}

/** What a conflict says to a worker, which shows it in the language kept with the device. */
export interface ConflictPush {
  readonly kind: 'conflict'
  /** The session's title; the meeting's is never sent */
  readonly title: string
  /** The place offered; absent when the week has no room */
  readonly to?: { readonly day: string; readonly time: string } | undefined
  readonly locale: string
  readonly uid: string
  /** The one-time id of the stored offer that the notification's Accept presses; absent without a place */
  readonly offer?: string | undefined
  /** The session's start, wall-clock ms: with the uid it is the notification's tag */
  readonly s: number
}

/** An answer or a notice kept for a pair, until its session has started and it is of no use. */
export interface ConflictMark {
  key: string
  /** The session's start, Minsk wall-clock ms */
  until: number
}

/** An offer a notification's Accept presses: the exact place, held under a one-time id. */
export interface StoredOffer {
  id: string
  key: string
  uid: string
  /** The session's start as it stood, and the place offered, Minsk wall-clock ms */
  from: number
  to: { s: number; e: number }
  until: number
}

/** What the server keeps of the owner's conflicts. */
export interface ConflictState {
  /** Pairs answered Keep */
  kept: ConflictMark[]
  /** Pairs a notification went out for: never told twice */
  told: ConflictMark[]
  /** Whether the first pass has marked the conflicts that were there before it, so that none is told as new */
  seeded: boolean
  offers: StoredOffer[]
}

export const EMPTY_CONFLICTS: ConflictState = { kept: [], told: [], seeded: false, offers: [] }

const record = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? { ...value } : {}
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null)

function marks(value: unknown): ConflictMark[] {
  return list(value).flatMap((row) => {
    const { key, until } = record(row)
    const at = num(until)
    return typeof key === 'string' && key && at !== null ? [{ key, until: at }] : []
  })
}

function offers(value: unknown): StoredOffer[] {
  return list(value).flatMap((row) => {
    const { id, key, uid, from, to, until } = record(row)
    const place = record(to)
    const [f, s, e, u] = [num(from), num(place.s), num(place.e), num(until)]
    if (typeof id !== 'string' || !id || typeof key !== 'string' || typeof uid !== 'string') return []
    return f === null || s === null || e === null || u === null
      ? []
      : [{ id, key, uid, from: f, to: { s, e }, until: u }]
  })
}

/** The state read from a store: a part that is not one is left out. */
export function parseConflictState(value: unknown): ConflictState {
  const { kept, told, seeded, offers: stored } = record(value)
  return { kept: marks(kept), told: marks(told), seeded: seeded === true, offers: offers(stored) }
}
