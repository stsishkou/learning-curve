import { DAY, type GroupShift, HOUR, startOfDay } from '@lc/plan-domain'

export const SNAP = HOUR / 2

interface Span {
  s: number
  e: number
}

interface Member extends Span {
  allDay?: boolean | undefined
}

const oneDay = (m: Span) => startOfDay(m.e - 1) <= startOfDay(m.s)

/** The time shifts at which every one-day member stays where the single drag would let it be. */
export function groupTimeRange(
  members: readonly Span[],
  hours: { first: number; last: number },
): { min: number; max: number } {
  let min = -Infinity
  let max = Infinity
  for (const m of members) {
    if (!oneDay(m)) continue
    const day = startOfDay(m.s)
    const length = m.e - m.s
    const earliest = hours.first === 0 ? day - length + SNAP : day + hours.first * HOUR
    const latest = hours.last === 24 ? day + DAY - SNAP : day + hours.last * HOUR - length
    min = Math.max(min, earliest - m.s)
    max = Math.min(max, latest - m.s)
  }
  return { min, max }
}

export function shiftBetween(from: number, to: number): GroupShift {
  const days = Math.round((startOfDay(to) - startOfDay(from)) / DAY)
  return { days, time: to - from - days * DAY }
}

/** Time of day of the earliest-starting and the latest-ending one-day member. */
export function groupReach(members: readonly Span[]): { top: number; bottom: number } | null {
  let top = Infinity
  let bottom = -Infinity
  for (const m of members) {
    if (!oneDay(m)) continue
    const day = startOfDay(m.s)
    top = Math.min(top, m.s - day)
    bottom = Math.max(bottom, m.e - day)
  }
  return top === Infinity ? null : { top, bottom }
}

/** Where a member lands when its group moves by `shift`: an all-day member by the days only. */
export function landing(m: Member, shift: GroupShift): Span {
  const delta = shift.days * DAY + (m.allDay ? 0 : shift.time)
  return { s: m.s + delta, e: m.e + delta }
}

/**
 * `time` held inside `groupTimeRange` of the timed members. A member longer than the hours has no room at all: as
 * one event, it is held at the first hour.
 */
export function groupTime(time: number, members: readonly Member[], hours: { first: number; last: number }): number {
  const { min, max } = groupTimeRange(
    members.filter((m) => !m.allDay),
    hours,
  )
  return Math.max(min, Math.min(max, time))
}

/**
 * How far the group reaches past the part of an event that is held, in ms of the day: the earliest timed member's
 * start above its top and the latest one's end below its bottom. Without a one-day timed member the part leads.
 */
export function leadBeyond(part: Span, members: readonly Member[]): { above: number; below: number } {
  const reach = groupReach(members.filter((m) => !m.allDay))
  if (!reach) return { above: 0, below: 0 }
  const day = startOfDay(part.s)
  return { above: part.s - day - reach.top, below: reach.bottom - (part.e - day) }
}
