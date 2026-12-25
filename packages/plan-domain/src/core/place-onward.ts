import type { BusyBlock } from './busy'
import { toLocalString, HOUR, startOfDay } from './dates'
import { nextFreeSlot } from './free-slot'
import type { Occurrence } from './occurrences'
import type { Plan, SessionMove } from './types'

/** How far ahead the sessions look for room, so that the plan ends later rather than a week passes its capacity */
export const ONWARD_DAYS = 120

export interface Onward {
  /** Where each session goes, in the order given */
  moves: { event: Occurrence; s: number; e: number }[]
  /** Sessions no study day within the span had room for: they stay where they are */
  unplaced: Occurrence[]
  /** The moves as `events.move` takes them: a repeat's occurrence leaves its series for its day */
  sessionMoves: SessionMove[]
}

/**
 * Puts `leaving` sessions, in order, into the nearest free slots from `from` on, each into a week that holds it within
 * its capacity (`weekBudget`) and a day within the day limit: the free-slot placer, with what leaves taken off the
 * plan first so that each session does not crowd out the places of the others (CAP-light-budget).
 */
export function placeOnward(plan: Plan, leaving: readonly Occurrence[], from: number, busy: BusyBlock[] = []): Onward {
  const leaves = new Set(leaving.filter((o) => !o.rrule).map((o) => o.uid))
  let standing: Plan = { ...plan, events: plan.events.filter((e) => !leaves.has(e.uid)) }
  const moves: Onward['moves'] = []
  const unplaced: Occurrence[] = []
  for (const event of leaving) {
    const slot = nextFreeSlot(standing, {
      from,
      length: event.e - event.s,
      preferHour: (event.s - startOfDay(event.s)) / HOUR,
      busy,
      days: ONWARD_DAYS,
      calendar: event.calendar,
    })
    if (!slot) {
      unplaced.push(event)
      continue
    }
    moves.push({ event, s: slot.s, e: slot.e })
    const placed = plan.events.find((e) => e.uid === event.uid)
    if (placed && !event.rrule) {
      standing = {
        ...standing,
        events: [...standing.events, { ...placed, start: toLocalString(slot.s), end: toLocalString(slot.e) }],
      }
    }
  }
  const sessionMoves = moves.map(({ event, s, e }): SessionMove => ({
    uid: event.uid,
    start: toLocalString(s),
    end: toLocalString(e),
    ...(event.rrule ? { day: toLocalString(event.s).slice(0, 10) } : {}),
  }))
  return { moves, unplaced, sessionMoves }
}
