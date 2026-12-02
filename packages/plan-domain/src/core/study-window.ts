import type { StudyWindow } from './types'

const CLOCK = /^(?:[01]\d|2[0-3]):[03]0$|^24:00$/
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Minutes of the day of a clock time, `HH:MM` */
export const clockMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
/** The clock time `total` minutes into the day */
export const clockOf = (total: number) =>
  `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
/** A clock time on the half-hour grid, `24:00` included */
export const isHalfHourClock = (text: string) => CLOCK.test(text)

/** Monday first, Sunday last: the order a week is read in */
const weekOrder = (day: number) => (day + 6) % 7

/**
 * Two windows of one day that overlap or touch. Touching ones are refused too: a session across where they meet would
 * fit the free time but lie in neither window.
 */
const meet = (a: StudyWindow, b: StudyWindow) =>
  a.day === b.day && clockMinutes(a.from) <= clockMinutes(b.to) && clockMinutes(b.from) <= clockMinutes(a.to)

/**
 * Study windows as they are kept: each on the half-hour grid and ending after it starts, several on one weekday when
 * there is a gap between each two, Monday first and each day's earliest first. Null for anything else, an empty list
 * included: a plan without a study day has nowhere to put a session.
 */
export function parseStudyTime(value: unknown): StudyWindow[] | null {
  if (!Array.isArray(value) || !value.length) return null
  const windows: StudyWindow[] = []
  for (const item of value as unknown[]) {
    if (!isRecord(item)) return null
    const { day, from, to } = item
    if (typeof day !== 'number' || !Number.isInteger(day) || day < 0 || day > 6) return null
    if (typeof from !== 'string' || typeof to !== 'string' || !isHalfHourClock(from) || !isHalfHourClock(to)) {
      return null
    }
    const window = { day, from, to }
    if (clockMinutes(from) >= clockMinutes(to) || windows.some((w) => meet(w, window))) return null
    windows.push(window)
  }
  return windows.toSorted((a, b) => weekOrder(a.day) - weekOrder(b.day) || clockMinutes(a.from) - clockMinutes(b.from))
}

/** The windows of each weekday as minutes of the day, earliest first; a weekday that is not a study day is absent. */
export function windowsByDay(windows: readonly StudyWindow[]): Map<number, { open: number; close: number }[]> {
  const days = new Map<number, { open: number; close: number }[]>()
  for (const w of windows) {
    days.set(w.day, [...(days.get(w.day) ?? []), { open: clockMinutes(w.from), close: clockMinutes(w.to) }])
  }
  for (const spans of days.values()) spans.sort((a, b) => a.open - b.open)
  return days
}

/** True when the two lists name the same windows. */
export const sameStudyTime = (a: readonly StudyWindow[], b: readonly StudyWindow[]) =>
  a.length === b.length &&
  a.every((w) => b.some((other) => other.day === w.day && other.from === w.from && other.to === w.to))
