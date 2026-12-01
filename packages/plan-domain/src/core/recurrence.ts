import { DAY, parseLocal, startOfDay, toLocalString, toMinsk, weekday, ymd } from './dates'
import type { EventPatch } from './edits'
import type { PlanEvent } from './types'

const CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0]

/** A weekly rule the viewer can read and rewrite: it must name its weekdays. */
export const WEEKLY_RULE = /^FREQ=WEEKLY(?:;[A-Z]+=[A-Z0-9,]+)*$/

/**
 * The only rule a new event may carry: every week on the named days, with an optional last day written as the UTC
 * instant of its last second in Minsk (`UNTIL=20261210T205959Z`), the form calendars expect beside a timed start.
 */
export const PLAIN_WEEKLY_RULE =
  /^FREQ=WEEKLY;BYDAY=(?:MO|TU|WE|TH|FR|SA|SU)(?:,(?:MO|TU|WE|TH|FR|SA|SU))*(?:;UNTIL=\d{8}T205959Z)?$/

/**
 * A weekly rule on these weekdays (0 = Sunday), through `until` (`YYYY-MM-DD`) when it is given. Whatever else the
 * rule `from` says (an interval, the first day of its week) is kept.
 */
export function weeklyRule(days: readonly number[], until?: string, from = 'FREQ=WEEKLY'): string {
  const byDay = `BYDAY=${MONDAY_FIRST.filter((d) => days.includes(d))
    .map((d) => CODES[d])
    .join(',')}`
  const [freq = 'FREQ=WEEKLY', ...rest] = from.split(';').filter((part) => !/^(?:BYDAY|UNTIL)=/.test(part))
  return [freq, ...rest, ...(until ? [`UNTIL=${until.replaceAll('-', '')}T205959Z`] : [])]
    .toSpliced(
      Math.max(
        1,
        from.split(';').findIndex((part) => part.startsWith('BYDAY=')),
      ),
      0,
      byDay,
    )
    .join(';')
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

/**
 * The patch that moves a repeating event as a whole series: the repeat that was at `from` now runs `s`–`e`
 * (wall-clock ms). The time of day and the length change for every repeat; a move to another day replaces
 * that weekday in the rule.
 */
export function moveSeries(event: PlanEvent, from: number, s: number, e: number): EventPatch {
  const days = new Set(weekdaysOf(event.rrule ?? ''))
  days.delete(weekday(from))
  days.add(weekday(s))
  // Calendars count the first date as a repeat even when the rule does not name its weekday.
  let first = startOfDay(parseLocal(event.start))
  while (!days.has(weekday(first))) first += DAY
  const time = s - startOfDay(s)
  const byDay = `BYDAY=${MONDAY_FIRST.filter((d) => days.has(d))
    .map((d) => CODES[d])
    .join(',')}`
  return {
    start: toLocalString(first + time),
    end: toLocalString(first + time + (e - s)),
    rrule: (event.rrule ?? 'FREQ=WEEKLY;BYDAY=MO').replace(/BYDAY=[A-Z,]+/, byDay),
  }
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
