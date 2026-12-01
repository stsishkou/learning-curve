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
 * Study windows as they are kept: one for a weekday at most, each on the half-hour grid and ending after it starts,
 * Monday first. Null for anything else, an empty list included: a plan without a study day has nowhere to put a
 * session.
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
    if (clockMinutes(from) >= clockMinutes(to) || windows.some((w) => w.day === day)) return null
    windows.push({ day, from, to })
  }
  return windows.toSorted((a, b) => weekOrder(a.day) - weekOrder(b.day))
}

/** True when the two lists name the same windows. */
export const sameStudyTime = (a: readonly StudyWindow[], b: readonly StudyWindow[]) =>
  a.length === b.length &&
  a.every((w) => b.some((other) => other.day === w.day && other.from === w.from && other.to === w.to))
