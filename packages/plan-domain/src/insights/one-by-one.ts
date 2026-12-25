import { blockedDays } from '../core/blocked-days'
import type { BusyBlock } from '../core/busy'
import { parseLocal, toLocalString } from '../core/dates'
import { deadlineOf } from '../core/deadlines'
import { nextFreeSlot } from '../core/free-slot'
import { ONWARD_DAYS } from '../core/place-onward'
import { isSession } from '../core/progress'
import { queueOrder } from '../core/queue'
import type { Plan, PlanEvent, SessionMove } from '../core/types'

/** How long a session or its place is, in ms */
export const lengthOf = (e: { start: string; end: string }): number => parseLocal(e.end) - parseLocal(e.start)

/**
 * A course's sessions still to start that a placer may hand another place, in order. A review stands so many days
 * after what it goes over and a repeat belongs to its series: both stay out.
 */
export const comingSessions = (plan: Plan, calendar: string, now: number): PlanEvent[] =>
  plan.events
    .filter(
      (e) =>
        e.calendar === calendar &&
        isSession(e) &&
        e.kind !== 'review' &&
        !e.done &&
        !e.rrule &&
        !e.allDay &&
        parseLocal(e.start) > now,
    )
    .toSorted((a, b) => a.start.localeCompare(b.start))

/** Whether a timed meeting of another calendar stands on the place: no session is handed it. */
export const onMeeting = (place: { start: string; end: string }, busy: readonly BusyBlock[]): boolean =>
  busy.some((block) => !block.allDay && block.s < parseLocal(place.end) && block.e > parseLocal(place.start))

/**
 * The same places, handed out so that each course that gave up sessions keeps its order (WIF-order): what leaves a
 * week lands past the sessions that follow it in the course, which then move up a place each.
 */
export function inCourseOrder(
  plan: Plan,
  moves: readonly SessionMove[],
  now: number,
  busy: readonly BusyBlock[],
): SessionMove[] {
  const to = new Map(moves.filter((move) => move.day === undefined).map((move) => [move.uid, move]))
  const out = moves.filter((move) => move.day !== undefined)
  const courses = new Set(plan.events.filter((e) => to.has(e.uid)).map((e) => e.calendar))
  for (const calendar of courses) {
    // A session left standing on a meeting keeps that place: it is not one to hand to another (WIF-busy).
    const sessions = comingSessions(plan, calendar, now).filter((e) => to.has(e.uid) || !onMeeting(e, busy))
    const places = sessions
      .map((e) => to.get(e.uid) ?? { uid: e.uid, start: e.start, end: e.end })
      .toSorted((a, b) => a.start.localeCompare(b.start))
    for (const event of sessions) {
      const at = places.findIndex((place) => lengthOf(place) === lengthOf(event))
      const [place] = at === -1 ? [] : places.splice(at, 1)
      if (place && place.start !== event.start) out.push({ uid: event.uid, start: place.start, end: place.end })
      to.delete(event.uid)
    }
  }
  // A review keeps the place it was given: it follows days, not parts.
  return [...out, ...to.values()]
}

/** The courses with sessions still to start, in the order they would run: the nearest deadline, then the queue. */
export function runningOrder(plan: Plan, now: number): { calendar: string; sessions: PlanEvent[] }[] {
  return queueOrder(plan)
    .map(({ id }) => ({
      calendar: id,
      due: deadlineOf(plan, id) ?? '9999',
      sessions: comingSessions(plan, id, now),
    }))
    .filter(({ sessions }) => sessions.length > 0)
    .toSorted((a, b) => a.due.localeCompare(b.due))
}

/**
 * The courses one after another (WIF-one-by-one): the sessions still to start share out the places they stand in now,
 * the first course taking the earliest, so every week keeps its hours and every day its rhythm. A session with no place
 * of its length left after the one before it takes the next free slot. None when there are not two courses to order.
 */
export function oneByOne(plan: Plan, now: number, busy: BusyBlock[] = []): SessionMove[] {
  const courses = runningOrder(plan, now)
  if (courses.length < 2) return []
  const chain = courses.flatMap(({ sessions }) => sessions)
  const own = new Set(chain.map((e) => e.uid))
  const standing = plan.events.filter((e) => !own.has(e.uid))
  // The places still to give, each kept as the session that stood there so that it takes its time until it is given.
  let places = chain.toSorted((a, b) => a.start.localeCompare(b.start))
  const placed: PlanEvent[] = []
  let after = now
  for (const event of chain) {
    const off = blockedDays(plan, event.calendar)
    // A place the order has passed goes to no one: its time is free again.
    places = places.filter((place) => parseLocal(place.start) >= after)
    const place = places.find(
      (e) =>
        lengthOf(e) === lengthOf(event) &&
        !off.has(e.start.slice(0, 10)) &&
        (e.uid === event.uid || !onMeeting(e, busy)),
    )
    if (place) {
      places = places.filter((other) => other !== place)
      placed.push({ ...event, start: place.start, end: place.end })
    } else {
      const slot = nextFreeSlot(
        { ...plan, events: [...standing, ...placed, ...places] },
        { from: after, length: lengthOf(event), busy, days: ONWARD_DAYS, calendar: event.calendar },
      )
      // Without room anywhere the courses cannot be put one after another at all.
      if (!slot) return []
      placed.push({ ...event, start: toLocalString(slot.s), end: toLocalString(slot.e) })
    }
    after = parseLocal(placed.at(-1)?.end ?? event.end)
  }
  const was = new Map(chain.map((e) => [e.uid, e.start]))
  return placed.filter((e) => was.get(e.uid) !== e.start).map(({ uid, start, end }) => ({ uid, start, end }))
}
