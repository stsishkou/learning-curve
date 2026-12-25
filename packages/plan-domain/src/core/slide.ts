import { blockedDays } from './blocked-days'
import { DAY, parseLocal, startOfDay, toLocalString, ymd } from './dates'
import { dayEntries, daysOffForAll, mergeDays, type DayDraft } from './days'
import { isSession } from './progress'
import type { Plan, PlanEvent } from './types'

export interface SlideMove {
  uid: string
  start: string
  end: string
}

/** How many weeks past its last session a course is looked through for free days */
const WEEKS_AHEAD = 520

interface Slot {
  day: number
  /** From the start of the day, ms */
  at: number
}

/** The open sessions a slide may move: single ones of a course, never a review, which is tied to its module's end. */
const sliding = (plan: Plan, from: string, calendar: string): PlanEvent[] =>
  plan.events
    .filter(
      (e) =>
        e.calendar === calendar &&
        isSession(e) &&
        !e.done &&
        !e.rrule &&
        e.kind !== 'review' &&
        e.start.slice(0, 10) >= from,
    )
    .toSorted((a, b) => a.start.localeCompare(b.start))

function slideCalendar(plan: Plan, from: string, calendar: string): SlideMove[] {
  const blocked = blockedDays(plan, calendar)
  const sessions = sliding(plan, from, calendar)
  if (!sessions.some((e) => blocked.has(e.start.slice(0, 10)))) return []
  const slots: Slot[] = sessions.map((e) => {
    const day = startOfDay(parseLocal(e.start))
    return { day, at: parseLocal(e.start) - day }
  })
  const last = slots.at(-1)
  if (!last) return []
  const free = slots.filter((slot) => !blocked.has(ymd(slot.day)))
  // The days past the end repeat the course's last week, so its rhythm goes on.
  const week = slots.filter((slot) => slot.day > last.day - 7 * DAY)
  for (let k = 1; free.length < sessions.length && k <= WEEKS_AHEAD; k++) {
    for (const slot of week) {
      const day = slot.day + k * 7 * DAY
      if (free.length < sessions.length && !blocked.has(ymd(day))) free.push({ day, at: slot.at })
    }
  }
  const moves: SlideMove[] = []
  let taken = { day: Number.NaN, until: 0 }
  for (const [i, event] of sessions.entries()) {
    const slot = free[i]
    if (!slot) break
    // Two sessions of one day keep their order even when the first is longer than the one it replaces.
    const start = Math.max(slot.day + slot.at, taken.day === slot.day ? taken.until : 0)
    const end = start + parseLocal(event.end) - parseLocal(event.start)
    taken = { day: slot.day, until: end }
    if (toLocalString(start) !== event.start) {
      moves.push({ uid: event.uid, start: toLocalString(start), end: toLocalString(end) })
    }
  }
  return moves
}

/**
 * Where the open sessions go when they slide past the days without study: in each calendar that has a session on
 * such a day on or after `from`, that session and every later one refill, in order, the days the course already
 * studies on, each at that day's hour, and the days past its end repeat its last week. Nothing else moves.
 */
export function slideMoves(
  plan: Plan,
  change: { from: string; calendars?: readonly string[] | undefined },
): SlideMove[] {
  const calendars = change.calendars ?? plan.calendars.map((c) => c.id)
  return calendars.flatMap((calendar) => slideCalendar(plan, change.from, calendar))
}

/**
 * `plan` as it would be with `draft` saved: what a slide past those days is worked out on, and what says which days
 * an entry that no longer keeps study off gives back.
 */
export function planWithDay(plan: Plan, draft: DayDraft): Plan {
  const { id = 'draft', ...entry } = draft
  const days = mergeDays(dayEntries(plan), { [id]: { id, ...entry } })
  return { ...plan, meta: { ...plan.meta, days, holidays: daysOffForAll(days, plan.meta.away) } }
}

/**
 * The open sessions new time away lands on, by start: the single ones not done or skipped, on a day `after` keeps study off and
 * `plan` does not. What the planner asks about when days are set apart; a day kept off before was asked about then.
 */
export function sessionsNewlyBlocked(plan: Plan, after: Plan): PlanEvent[] {
  const before = blockedDays(plan)
  const now = blockedDays(after)
  return after.events
    .filter((e) => {
      const day = e.start.slice(0, 10)
      return isSession(e) && !e.done && !e.rrule && now.has(day) && !before.has(day)
    })
    .toSorted((a, b) => a.start.localeCompare(b.start))
}
