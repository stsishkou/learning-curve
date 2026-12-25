import { parseLocal } from '../core/dates'
import type { PlanEvent } from '../core/types'
import { HALF_HOUR, roomFor, type Room, type RoomDay } from './room'

export const hoursOf = (e: PlanEvent) => Math.ceil((parseLocal(e.end) - parseLocal(e.start)) / HALF_HOUR - 1e-9) / 2

const median = (values: number[]) => values.toSorted((a, b) => a - b).at(Math.floor(values.length / 2))

/**
 * What a placement by rule has put on each day and in each week so far, and whether one more session fits a day: the
 * day's room, one lab a day and the week's budget, as in any re-balance.
 */
export function ledger(room: Room, overBudget: boolean) {
  const dayLoad = new Map<string, number>()
  const weekLoad = new Map<string, number>()
  const labs = new Set<string>()
  const fits = (day: RoomDay, e: PlanEvent) => {
    const hours = hoursOf(e)
    if ((dayLoad.get(day.day) ?? 0) + hours > day.cap + 1e-9) return false
    if (e.kind === 'lab' && (!day.lab || labs.has(day.day))) return false
    const week = room.weeks.get(day.week)
    const left = week?.left ?? Number.POSITIVE_INFINITY
    return (overBudget && !week?.capped) || (weekLoad.get(day.week) ?? 0) + hours <= left + 1e-9
  }
  const take = (day: RoomDay, e: PlanEvent) => {
    dayLoad.set(day.day, (dayLoad.get(day.day) ?? 0) + hoursOf(e))
    weekLoad.set(day.week, (weekLoad.get(day.week) ?? 0) + hoursOf(e))
    if (e.kind === 'lab') labs.add(day.day)
  }
  return { fits, take }
}

/**
 * The days of a slide, for each session in the order given (each course in order of start); null where none is left.
 *
 * A course keeps the days its sessions still ahead stand on, and its open sessions take those days in order: with one
 * session missed, each takes the day of the one after it. The sessions left over go after the last day, as far apart
 * as the course's sessions usually stand. A day or a week that cannot take the session that comes to it passes it to
 * the next day that can, so the room, one lab a day and the budget hold as in any re-balance. No search: the same
 * plan gives the same days.
 */
export function slideDays(room: Room, sessions: PlanEvent[], now: number, overBudget: boolean): (string | null)[] {
  const out = new Map<string, string | null>()
  const { fits, take } = ledger(room, overBudget)
  for (const calendar of new Set(sessions.map((e) => e.calendar))) {
    const { days } = roomFor(room, calendar)
    const at = new Map(days.map((d, i) => [d.day, i]))
    const mine = sessions.filter((e) => e.calendar === calendar)
    const standing = mine.flatMap((e) => {
      const index = at.get(room.own.get(e.uid)?.day ?? '')
      return parseLocal(e.start) > now && !room.causes.has(e.uid) && index !== undefined ? [index] : []
    })
    const gaps = standing.slice(1).map((index, i) => index - (standing[i] ?? index))
    const gap = median(gaps) ?? 1
    let from = 0
    for (const [j, e] of mine.entries()) {
      const aim = standing[j] ?? (standing.length ? from + gap : from)
      const index = days.findIndex((d, i) => i >= Math.max(aim, from) && fits(d, e))
      const day = days[index]
      if (!day) {
        out.set(e.uid, null)
        continue
      }
      take(day, e)
      out.set(e.uid, day.day)
      from = index
    }
  }
  return sessions.map((e) => out.get(e.uid) ?? null)
}
