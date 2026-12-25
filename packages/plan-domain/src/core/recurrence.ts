import { DAY, addDays, parseLocal, startOfDay, toLocalString, toMinsk, weekday, ymd } from './dates'
import type { EventPatch } from './edits'
import type { PlanEvent } from './types'

const CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0]

/** A weekly rule the viewer can read and rewrite: it must name its weekdays. */
export const WEEKLY_RULE = /^FREQ=WEEKLY(?:;[A-Z]+=[A-Z0-9,]+)*$/

/**
 * The only rule a new event may carry: every week, or every few weeks (`INTERVAL=2`), on the named days. It may end
 * on a last day, written as the UTC instant of its last second in Minsk (`UNTIL=20261210T205959Z`), the form
 * calendars expect beside a timed start, or after a number of repeats (`COUNT=10`).
 */
export const PLAIN_WEEKLY_RULE =
  /^FREQ=WEEKLY(?:;INTERVAL=(?:[2-9]|[1-4]\d|5[0-2]))?;BYDAY=(?:MO|TU|WE|TH|FR|SA|SU)(?:,(?:MO|TU|WE|TH|FR|SA|SU))*(?:;UNTIL=\d{8}T205959Z|;COUNT=[1-9]\d{0,2})?$/

/** How a weekly rule is spaced and where it ends */
export interface RepeatShape {
  /** The last day, `YYYY-MM-DD` */
  until?: string | undefined
  /** How many repeats there are in all; `until` wins when both are given */
  count?: number | undefined
  /** Every this many weeks; the rule's own when left out */
  interval?: number | undefined
}

/** Every how many weeks a rule repeats. */
export const intervalOf = (rrule: string): number => Math.max(1, Number(rrule.match(/INTERVAL=(\d+)/)?.[1] ?? 1))

/** How many repeats a rule has in all, or null when it does not count them. */
export function countOf(rrule: string): number | null {
  const count = Number(rrule.match(/COUNT=(\d+)/)?.[1] ?? 0)
  return count > 0 ? count : null
}

/**
 * A weekly rule on these weekdays (0 = Sunday), ending as `shape` says or never. Whatever else the rule `from`
 * says (the first day of its week) is kept.
 */
export function weeklyRule(days: readonly number[], shape: RepeatShape = {}, from = 'FREQ=WEEKLY'): string {
  const every = shape.interval ?? intervalOf(from)
  const [freq = 'FREQ=WEEKLY', ...rest] = from
    .split(';')
    .filter((part) => !/^(?:BYDAY|UNTIL|COUNT|INTERVAL)=/.test(part))
  const end = shape.until
    ? [`UNTIL=${shape.until.replaceAll('-', '')}T205959Z`]
    : shape.count
      ? [`COUNT=${shape.count}`]
      : []
  return [
    freq,
    ...(every > 1 ? [`INTERVAL=${every}`] : []),
    `BYDAY=${MONDAY_FIRST.filter((d) => days.includes(d))
      .map((d) => CODES[d])
      .join(',')}`,
    ...rest,
    ...end,
  ].join(';')
}

/** The last day a rule repeats on, `YYYY-MM-DD`, or null when it has no end. A UTC instant is read in Minsk. */
export function untilOf(rrule: string): string | null {
  const [, day, time, utc] = rrule.match(/UNTIL=(\d{8})(?:T(\d{6})(Z)?)?/) ?? []
  if (!day) return null
  const date = `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6, 8)}`
  if (!time || !utc) return date
  return ymd(toMinsk(parseLocal(`${date}T${time.slice(0, 2)}:${time.slice(2, 4)}`)))
}

/**
 * The rule as it is written beside a whole-day start: its last day as a date, since RFC 5545 wants `UNTIL` in the
 * value type of the start and Google documents only that form for an all-day series.
 */
export function wholeDayRule(rrule: string): string {
  const until = untilOf(rrule)
  return until ? rrule.replace(/UNTIL=[^;]+/, `UNTIL=${until.replaceAll('-', '')}`) : rrule
}

/** The first moment after a rule's last day, wall-clock ms; `Infinity` when it has no end. */
export const repeatEnd = (rrule: string): number => {
  const until = untilOf(rrule)
  return until ? parseLocal(until) + DAY : Infinity
}

/** Weekdays of a weekly RRULE, 0 = Sunday. */
export const weekdaysOf = (rrule: string): number[] =>
  (rrule.match(/BYDAY=([A-Z,]+)/)?.[1] ?? '')
    .split(',')
    .map((code) => CODES.indexOf(code))
    .filter((day) => day !== -1)

const WEEK = 7 * DAY
const weekOf = (day: number) => day - ((weekday(day) + 6) % 7) * DAY

/**
 * 00:00 of the days in [`from`, `to`) a repeating event happens on: its weekdays, in every week its interval names
 * counting from the week of its start, up to its last day or its count, less the days it skips.
 */
export function repeatDays(
  event: { start: string; rrule?: string | undefined; skip?: string[] | undefined },
  from: number,
  to: number,
): number[] {
  if (!event.rrule) return []
  const days = new Set(weekdaysOf(event.rrule))
  const every = intervalOf(event.rrule)
  const count = countOf(event.rrule)
  const first = startOfDay(parseLocal(event.start))
  const begin = startOfDay(from)
  const last = Math.min(to, repeatEnd(event.rrule))
  const out: number[] = []
  let left = count ?? Infinity
  // A counted rule is walked from its first day: the repeats before the range use up the count, skipped or not.
  for (let d = count === null ? Math.max(first, begin) : first; d < last && left > 0; d += DAY) {
    if (!days.has(weekday(d)) || Math.round((weekOf(d) - weekOf(first)) / WEEK) % every !== 0) continue
    left--
    if (d >= begin && !event.skip?.includes(ymd(d))) out.push(d)
  }
  return out
}

/** How many repeats a series has before `day` (`YYYY-MM-DD`), the ones it skips included. */
export const repeatsBefore = (event: Pick<PlanEvent, 'start' | 'rrule'>, day: string): number =>
  repeatDays({ start: event.start, rrule: event.rrule }, parseLocal(event.start), parseLocal(`${day}T00:00`)).length

/** Whether a series has a repeat on `day` (`YYYY-MM-DD`), skipped or not. */
export function repeatsOn(event: Pick<PlanEvent, 'start' | 'rrule'>, day: string): boolean {
  const at = parseLocal(`${day}T00:00`)
  return repeatDays({ start: event.start, rrule: event.rrule }, at, at + DAY).length === 1
}

/** The rule of a series that stops the day before `day` (`YYYY-MM-DD`). */
export const endedBefore = (rrule: string, day: string): string =>
  weeklyRule(weekdaysOf(rrule), { until: addDays(day, -1) }, rrule)

/**
 * A series from its repeat on `day` (`YYYY-MM-DD`) on, as a series of its own under the same uid: it starts on that
 * day, keeps the days it skips from there, and counts only the repeats the first part has not used.
 */
export function followingOf(series: PlanEvent, day: string): PlanEvent {
  const rrule = series.rrule ?? ''
  const shift = parseLocal(`${day}T00:00`) - startOfDay(parseLocal(series.start))
  const count = countOf(rrule)
  const { skip, ...rest } = series
  const kept = skip?.filter((skipped) => skipped >= day) ?? []
  return {
    ...rest,
    start: toLocalString(parseLocal(series.start) + shift),
    end: toLocalString(parseLocal(series.end) + shift),
    rrule: count ? weeklyRule(weekdaysOf(rrule), { count: count - repeatsBefore(series, day) }, rrule) : rrule,
    ...(kept.length ? { skip: kept } : {}),
  }
}

/**
 * `tail`, the series from `day` on, less the repeats before `day` that `series` still has: a tail moved to an earlier
 * day of the week would have them a second time. A counted tail keeps as many repeats as it had.
 */
export function withoutRepeatsOf(series: PlanEvent, tail: PlanEvent, day: string): PlanEvent {
  const after = startOfDay(parseLocal(tail.start)) + DAY
  const twice = repeatDays(tail, after, parseLocal(`${day}T00:00`))
    .map((d) => ymd(d))
    .filter((d) => repeatsOn(series, d))
  if (!twice.length || !tail.rrule) return tail
  const count = countOf(tail.rrule)
  return {
    ...tail,
    skip: [...twice, ...(tail.skip ?? [])],
    rrule: count ? weeklyRule(weekdaysOf(tail.rrule), { count: count + twice.length }, tail.rrule) : tail.rrule,
  }
}

/** The rule with the weekday `from` replaced by `to` (0 = Sunday); the rest of it stays. */
export function swapDay(rrule: string, from: number, to: number): string {
  const days = new Set(weekdaysOf(rrule))
  days.delete(from)
  days.add(to)
  const byDay = `BYDAY=${MONDAY_FIRST.filter((d) => days.has(d))
    .map((d) => CODES[d])
    .join(',')}`
  return rrule.replace(/BYDAY=[A-Z,]+/, byDay)
}

/**
 * The patch that moves a repeating event as a whole series: the repeat that was at `from` now runs `s`–`e`
 * (wall-clock ms). The time of day and the length change for every repeat; a move to another day replaces
 * that weekday in the rule.
 */
export function moveSeries(event: PlanEvent, from: number, s: number, e: number): EventPatch {
  const rrule = swapDay(event.rrule ?? 'FREQ=WEEKLY;BYDAY=MO', weekday(from), weekday(s))
  const days = new Set(weekdaysOf(rrule))
  // Calendars count the first date as a repeat even when the rule does not name its weekday.
  let first = startOfDay(parseLocal(event.start))
  while (!days.has(weekday(first))) first += DAY
  const time = s - startOfDay(s)
  return { start: toLocalString(first + time), end: toLocalString(first + time + (e - s)), rrule }
}

/**
 * The patch for an event dragged in a calendar: the occurrence that started at `from` now runs `s`–`e`
 * (wall-clock ms). A repeating event moves as a series, an all-day one keeps its length and changes the day.
 */
export function movePatch(event: PlanEvent, from: number, s: number, e: number): EventPatch {
  if (event.rrule) return moveSeries(event, from, s, e)
  if (!event.allDay) return { start: toLocalString(s), end: toLocalString(e) }
  const shift = startOfDay(s) - startOfDay(from)
  return {
    start: toLocalString(parseLocal(event.start) + shift),
    end: toLocalString(parseLocal(event.end) + shift),
  }
}
