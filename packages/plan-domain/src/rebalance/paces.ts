import { HOUR, parseLocal } from '../core/dates'
import type { PlanEvent } from '../core/types'
import { targetDays } from './model'
import type { Room } from './room'
import { RHYTHMS, type RebalancePace, type RebalanceRequest } from './types'

const hoursOf = (e: PlanEvent) => (parseLocal(e.end) - parseLocal(e.start)) / HOUR

/**
 * Where one course would end at each rhythm, without a solve: the days its sessions aim at (`targetDays`), which
 * already keep the room, the day limit, one lab a day and the budget. A solved answer follows them unless a level
 * above the rhythm pulls a session away, so a row is what to expect, not a promise.
 */
export function paceTable(room: Room, sessions: PlanEvent[], request: RebalanceRequest): RebalancePace[] {
  const { deadline } = room
  return RHYTHMS.map((perDay) => {
    const days = targetDays(room, sessions, { ...request, target: { mode: 'rhythm', perDay } })
    const byIndex = new Map(room.days.map((d) => [d.index, d]))
    const placed = days.flatMap((index, i) => {
      const day = index === null ? undefined : byIndex.get(index)
      const session = sessions[i]
      return day && session ? [{ day, hours: hoursOf(session) }] : []
    })
    const weeks = new Map<string, number>()
    for (const { day, hours } of placed) weeks.set(day.week, (weeks.get(day.week) ?? 0) + hours)
    const peakWeek = [...weeks].reduce((peak, [week, h]) => Math.max(peak, h + (room.weeks.get(week)?.fixed ?? 0)), 0)
    return {
      perDay,
      finish: placed.at(-1)?.day.day ?? null,
      peakWeek: Math.round(peakWeek * 100) / 100,
      late: deadline === null ? 0 : placed.filter(({ day }) => day.day >= deadline).length,
      unplaced: sessions.length - placed.length,
    }
  })
}
