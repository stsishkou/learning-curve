import { HOUR, mondayOf, parseLocal, ymd } from '../core/dates'
import type { PlanEvent, SessionMove } from '../core/types'
import type { Room } from './room'
import type { MoveCause } from './types'

const EPSILON = 1e-6

export interface WhyInput {
  room: Room
  /** One course's sessions in order, and the slot of each after the re-balance */
  sessions: PlanEvent[]
  slots: (SessionMove | null)[]
  /** The sessions and slots of every course of the re-balance: they share the days and the weeks */
  all: { sessions: PlanEvent[]; slots: (SessionMove | null)[] }
  /** The study day of a start */
  dayOf: (start: string) => string
  /** Weeks may go over the budget, so a full week stops nothing */
  overBudget: boolean
  /** Hours of the heaviest week and of the course's heaviest day after the re-balance */
  peakWeek: number
  peakDay: number
  /** The course still has sessions after its date, so it was laid as early as the room lets it */
  behind: boolean
}

const weekOf = (day: string) => ymd(mondayOf(parseLocal(`${day}T00:00`)))
const hoursOf = (slot: { start: string; end: string }) => (parseLocal(slot.end) - parseLocal(slot.start)) / HOUR

/**
 * Why each session with a sound slot left its day: the session is put back there alone, everything else as the
 * re-balance has it, and the first thing that breaks is the reason. A rule of the room comes first (the order of the
 * course, the day's room, the week's budget), then an aim (the date, the heaviest week, the heaviest day). A session
 * that only follows its neighbour takes the neighbour's reason when that is the date, the earliest finish or the
 * rhythm, which are the whole course's, and `order` otherwise. A session nothing breaks for moved for the rhythm, or
 * to end sooner when it went earlier in a course that cannot meet its date; one that moved for the rhythm is not
 * listed.
 *
 * A day or a week is full only by what the other courses put there. The course's own sessions slide along one
 * another, so a day one of them took is no reason for the next to have left it.
 */
export function whyMoved(input: WhyInput): Map<string, MoveCause> {
  const { room, sessions, slots, all, dayOf } = input
  const was = sessions.map((e) => dayOf(e.start))
  const now = slots.map((slot) => (slot ? dayOf(slot.start) : null))
  const perDay = new Map<string, number>()
  const perWeek = new Map<string, number>()
  const mine = new Map<string, number>()
  const mineWeek = new Map<string, number>()
  for (const slot of all.slots) {
    if (slot === null) continue
    const day = dayOf(slot.start)
    perDay.set(day, (perDay.get(day) ?? 0) + hoursOf(slot))
    perWeek.set(weekOf(day), (perWeek.get(weekOf(day)) ?? 0) + hoursOf(slot))
  }
  for (const slot of slots) {
    if (slot === null) continue
    const day = dayOf(slot.start)
    mine.set(day, (mine.get(day) ?? 0) + hoursOf(slot))
    mineWeek.set(weekOf(day), (mineWeek.get(weekOf(day)) ?? 0) + hoursOf(slot))
  }
  const caps = new Map(room.days.map((d) => [d.day, d.cap]))
  const neighbour = (i: number, step: -1 | 1) => {
    for (let j = i + step; j >= 0 && j < sessions.length; j += step) if (typeof now[j] === 'string') return j
    return null
  }

  const known = new Map<number, MoveCause | null>()
  /** Null: the session stays on its day, or its slot was at fault, so it has no reason of this kind. */
  const reasonOf = (i: number): MoveCause | null => {
    const memo = known.get(i)
    if (memo !== undefined) return memo
    // A chain that came back to itself has no first cause to name.
    known.set(i, 'order')
    const found = reason(i)
    known.set(i, found)
    return found
  }
  const reason = (i: number): MoveCause | null => {
    const session = sessions[i]
    const slot = slots[i]
    const old = was[i]
    const day = now[i]
    if (
      !session ||
      !slot ||
      old === undefined ||
      day === null ||
      day === undefined ||
      old === day ||
      room.causes.has(session.uid)
    )
      return null
    const before = neighbour(i, -1)
    const after = neighbour(i, 1)
    // A neighbour that moved onto the session's day pushed it along as surely as one that moved past it.
    const moved = (j: number) => was[j] !== now[j]
    const pushes = (j: number | null, past: (at: string) => boolean): j is number =>
      j !== null && (past(now[j] ?? old) || (now[j] === old && moved(j)))
    const blocker = pushes(before, (at) => at > old) ? before : pushes(after, (at) => at < old) ? after : null
    if (blocker !== null) {
      const first = reasonOf(blocker)
      return first === 'in-time' || first === 'sooner' || first === 'pace' ? first : 'order'
    }
    const hours = hoursOf(slot)
    const cap = caps.get(old)
    const others = (perDay.get(old) ?? 0) - (mine.get(old) ?? 0)
    if (cap !== undefined && others + hours > cap + EPSILON) return 'day-full'
    const week = weekOf(old)
    const moving = (perWeek.get(week) ?? 0) + (weekOf(day) === week ? 0 : hours)
    const budget = room.weeks.get(week)
    const othersWeek = (perWeek.get(week) ?? 0) - (mineWeek.get(week) ?? 0)
    if (!input.overBudget && budget && othersWeek + hours > budget.left + EPSILON) return 'week-full'
    if (room.deadline !== null && old >= room.deadline && day < room.deadline) return 'in-time'
    if (budget && budget.fixed + moving > input.peakWeek + EPSILON) return 'lighter-week'
    if ((mine.get(old) ?? 0) + hours > input.peakDay + EPSILON) return 'lighter-day'
    return input.behind && day < old ? 'sooner' : 'pace'
  }

  const out = new Map<string, MoveCause>()
  for (const [i, session] of sessions.entries()) {
    const found = reasonOf(i)
    if (found !== null && found !== 'pace') out.set(session.uid, found)
  }
  return out
}
