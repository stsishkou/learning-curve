import { SPLIT_PARTS_MAX, splitProblem } from '../core/changes'
import { HOUR, parseLocal, toLocalString } from '../core/dates'
import type { PlanEvent } from '../core/types'
import type { Joined } from './model'
import { HALF_HOUR, roomFor, type Room } from './room'

const EPSILON = 1e-9

/** One session a re-balance splits: the longest free run that made it, and the uids of its sittings in order */
export interface Split {
  session: PlanEvent
  longest: number
  sittings: string[]
}

export interface Sittings {
  /** The sessions with each split one in its place as its sittings */
  sessions: PlanEvent[]
  /** The sittings after the first of their session */
  joined: Joined
  split: Split[]
}

/**
 * The sittings already in the plan that count with the session before them: a session whose `from` names the one
 * just before it in its course, or what that one is a sitting of.
 */
export function linkedSittings(sessions: PlanEvent[]): Set<string> {
  const joined = new Set<string>()
  for (const [i, e] of sessions.entries()) {
    const before = sessions.slice(0, i).findLast((o) => o.calendar === e.calendar)
    if (e.from !== undefined && before && (before.from ?? before.uid) === e.from) joined.add(e.uid)
  }
  return joined
}

/** The longest free run of a day, in hours, from its free half-hour starts */
function runOf(slots: number[]): number {
  let longest = 0
  let run = 0
  let previous = Number.NEGATIVE_INFINITY
  for (const slot of slots.toSorted((a, b) => a - b)) {
    run = slot - previous === HALF_HOUR ? run + 1 : 1
    longest = Math.max(longest, run)
    previous = slot
  }
  return longest / 2
}

/** The longest stretch a session can have on one study day of the room before its deadline, in hours. */
export const longestRun = (room: Room): number =>
  room.days
    .filter((d) => room.deadline === null || d.day < room.deadline)
    .reduce((longest, d) => Math.max(longest, Math.min(d.cap, runOf(d.slots))), 0)

/**
 * The lengths of the sittings of a session `total` long over free runs `run` long, on the half-hour grid: `run` each,
 * the last the rest. No sitting is shorter than half an hour, as with splitting in halves: a shorter rest takes half an
 * hour from the sitting before it. null when it takes no split, too many sittings, or a run too short for that.
 */
function sittingLengths(total: number, run: number): number[] | null {
  const count = Math.ceil(total / run - EPSILON)
  if (count < 2 || count > SPLIT_PARTS_MAX) return null
  const rest = total - (count - 1) * run
  const short = rest < HALF_HOUR
  if (short && run < 2 * HALF_HOUR) return null
  return Array.from({ length: count }, (_, k) => {
    if (k === count - 1) return short ? rest + HALF_HOUR : rest
    return short && k === count - 2 ? run - HALF_HOUR : run
  })
}

/**
 * The sessions with the ones no whole slot can hold split into sittings, or null when none is. A session is split
 * when `missed` says the whole answer leaves it out or late, it can be split at all (not a lab, a repeat or done), it
 * is not kept in its own slot outside the hours, and it is longer than its course's longest free run before the
 * deadline. Its sittings are that run each, the last one the rest (`sittingLengths`); the first keeps the uid.
 */
export function sittingsOf(room: Room, sessions: PlanEvent[], missed: boolean[]): Sittings | null {
  const runs = new Map<string, number>()
  const runFor = (calendar: string) => {
    const known = runs.get(calendar)
    if (known !== undefined) return known
    const run = longestRun(roomFor(room, calendar))
    runs.set(calendar, run)
    return run
  }
  const split: Split[] = []
  const joined = new Set<string>()
  const out = sessions.flatMap((e, i) => {
    if (!missed[i] || splitProblem(e) || room.own.get(e.uid)?.outside) return [e]
    const longest = runFor(e.calendar)
    const start = parseLocal(e.start)
    const end = parseLocal(e.end)
    const run = Math.floor((longest * HOUR) / HALF_HOUR) * HALF_HOUR
    const lengths = run ? sittingLengths(end - start, run) : null
    if (!lengths) return [e]
    const parts = lengths.map((length, k) => {
      const at = start + lengths.slice(0, k).reduce((sum, l) => sum + l, 0)
      return { ...e, uid: k ? `${e.uid}#${k + 1}` : e.uid, start: toLocalString(at), end: toLocalString(at + length) }
    })
    for (const part of parts.slice(1)) joined.add(part.uid)
    split.push({ session: e, longest, sittings: parts.map((p) => p.uid) })
    return parts
  })
  return split.length ? { sessions: out, joined, split } : null
}
