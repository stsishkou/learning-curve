import { DAY, type GroupShift, HOUR, startOfDay } from '@lc/plan-domain'

export const SNAP = HOUR / 2

interface Span {
  s: number
  e: number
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
