import { fmtDay, fmtDuration } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, hm, startOfDay } from '@lc/plan-domain'

/** The hour of `at` as a person says it on another day: `завтра в 05:30`, then `Пт, 25 дек, 05:30`. */
export function dayHourText(at: number, now: number): string {
  return startOfDay(at) === startOfDay(now) + DAY ? m.starts_tomorrow({ time: hm(at) }) : `${fmtDay(at)}, ${hm(at)}`
}

/**
 * How far a start is: `через 14 мин` for today and for the hour and a half ahead of it, past midnight too, and
 * `завтра в 05:30` for tomorrow, where a count of hours says little.
 */
export function startsText(at: number, now: number): string {
  const near = at - now <= 90 * 60_000 || startOfDay(at) === startOfDay(now)
  const tomorrow = startOfDay(at) === startOfDay(now) + DAY
  return !near && tomorrow ? m.starts_tomorrow({ time: hm(at) }) : m.starts_in({ time: fmtDuration(at - now) })
}
