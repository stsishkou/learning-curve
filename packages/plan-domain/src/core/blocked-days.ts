import { DAY, parseLocal, ymd } from './dates'
import { daysOf, occurrences } from './occurrences'
import type { Plan } from './types'

const NO_CALENDARS: ReadonlySet<string> = new Set()
/** How far past the last event a repeat without an end still blocks days */
const AHEAD = 366 * DAY

/**
 * The days without study, `YYYY-MM-DD`: the plan's holidays and every day a busy all-day event covers, in any
 * calendar. Hiding a calendar is a view, so its events block all the same.
 */
export function blockedDays(plan: Plan): ReadonlySet<string> {
  const blocked = new Set(plan.meta.holidays)
  const blocking = plan.events.filter((e) => e.allDay && e.availability === 'busy')
  if (!blocking.length) return blocked
  const from = Math.min(...blocking.map((e) => parseLocal(e.start)))
  const to = Math.max(...plan.events.map((e) => parseLocal(e.end))) + AHEAD
  for (const o of occurrences({ ...plan, events: blocking }, from, to, NO_CALENDARS)) {
    for (const day of daysOf(o)) blocked.add(ymd(day))
  }
  return blocked
}
