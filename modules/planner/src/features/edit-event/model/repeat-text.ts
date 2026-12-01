import { dowShort, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, countOf, intervalOf, parseLocal, untilOf, weekdaysOf } from '@lc/plan-domain'

const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0]
const A_SUNDAY = parseLocal('2026-11-22T00:00')

/** A weekly rule in words: how often, on which days, and where it ends. */
export function repeatText(rrule: string): string {
  const on = new Set(weekdaysOf(rrule))
  const days = MONDAY_FIRST.filter((day) => on.has(day))
    .map((day) => dowShort(A_SUNDAY + day * DAY))
    .join(', ')
  const weeks = intervalOf(rrule)
  const rule = weeks === 1 ? m.repeat_text_weekly({ days }) : m.repeat_text_every({ weeks, days })
  const until = untilOf(rrule)
  if (until) return m.repeat_text_until({ rule, date: fmtShort(parseLocal(until)) })
  const count = countOf(rrule)
  return count ? m.repeat_text_count({ rule, count }) : rule
}
