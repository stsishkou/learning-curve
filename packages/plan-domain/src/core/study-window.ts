import { DAY, startOfDay, weekday } from './dates'
import type { StudyWindow } from './types'

const CLOCK = /^(?:[01]\d|2[0-3]):[03]0$|^24:00$/
const MINUTE = 60_000
const DAY_MINUTES = 24 * 60
const WEEK_MINUTES = 7 * DAY_MINUTES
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

/** Minutes of its own day a window opens and closes at: an end at or before the start is on the next day. */
export interface WindowSpan {
  open: number
  close: number
}

/** The open and close of a window in minutes of its own day; `close` passes 24 h for a window that ends the next day. */
export function spanOf(w: Pick<StudyWindow, 'from' | 'to'>): WindowSpan {
  const open = clockMinutes(w.from)
  const close = clockMinutes(w.to)
  return { open, close: close > open ? close : close + DAY_MINUTES }
}

/** True for a window that ends on the day after it starts. */
export const endsNextDay = (w: Pick<StudyWindow, 'from' | 'to'>) => spanOf(w).close > DAY_MINUTES

/** The clock text of an end `minutes` after its day's midnight: `24:00` at midnight, the next day's time past it. */
export const endClock = (minutes: number) => (minutes === DAY_MINUTES ? '24:00' : clockOf(minutes % DAY_MINUTES))

/**
 * Two windows that share time, a window past midnight with the next weekday's included, Sunday's with Monday's. Two of
 * one weekday that only touch meet too: a session across where they meet would fit that day's free time but lie in
 * neither window. Windows of two weekdays may touch, as each study day keeps its own free time.
 */
export function windowsMeet(a: StudyWindow, b: StudyWindow): boolean {
  const at = (w: StudyWindow) => weekOrder(w.day) * DAY_MINUTES + spanOf(w).open
  const [s, t] = [at(a), at(b)]
  const [e, u] = [s + spanOf(a).close - spanOf(a).open, t + spanOf(b).close - spanOf(b).open]
  if (a.day === b.day) return s <= u && t <= e
  return [-WEEK_MINUTES, 0, WEEK_MINUTES].some((shift) => s < u + shift && t + shift < e)
}

/**
 * Study windows as they are kept: each on the half-hour grid, starting before midnight and shorter than a day, several
 * on one weekday when there is a gap between each two, Monday first and each day's earliest first. An end at or before
 * the start is on the next day, and midnight as an end is written `24:00`. Null for anything else, an empty list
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
    const window = { day, from, to: to === '00:00' ? '24:00' : to }
    if (from === '24:00' || from === window.to || windows.some((w) => windowsMeet(w, window))) return null
    windows.push(window)
  }
  return windows.toSorted((a, b) => weekOrder(a.day) - weekOrder(b.day) || clockMinutes(a.from) - clockMinutes(b.from))
}

/** The windows of each weekday as minutes of the day, earliest first; a weekday that is not a study day is absent. */
export function windowsByDay(windows: readonly StudyWindow[]): Map<number, WindowSpan[]> {
  const days = new Map<number, WindowSpan[]>()
  for (const w of windows) days.set(w.day, [...(days.get(w.day) ?? []), spanOf(w)])
  for (const spans of days.values()) spans.sort((a, b) => a.open - b.open)
  return days
}

/**
 * The study day a moment belongs to, as the wall-clock ms of its midnight: the evening before when it falls after
 * midnight inside a window that opened then, else the day it falls on. A session is of the study day it starts in.
 */
export function studyDayOf(t: number, byDay: ReadonlyMap<number, readonly WindowSpan[]>): number {
  const day = startOfDay(t)
  const before = day - DAY
  const minutes = (t - before) / MINUTE
  const late = byDay.get(weekday(before))?.some((w) => w.close > DAY_MINUTES && minutes >= w.open && minutes < w.close)
  return late ? before : day
}

/** Whether a stretch lies inside one study window of its study day; any stretch does in a plan that names none. */
export function insideStudyTime(windows: readonly StudyWindow[] | undefined, s: number, e: number): boolean {
  if (!windows?.length) return true
  const byDay = windowsByDay(windows)
  const day = studyDayOf(s, byDay)
  return (byDay.get(weekday(day)) ?? []).some((w) => s >= day + w.open * MINUTE && e <= day + w.close * MINUTE)
}

/** True when the two lists name the same windows. */
export const sameStudyTime = (a: readonly StudyWindow[], b: readonly StudyWindow[]) =>
  a.length === b.length &&
  a.every((w) => b.some((other) => other.day === w.day && other.from === w.from && other.to === w.to))
