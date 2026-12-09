import { eventSwitches } from './away'
import { DAY, parseLocal, ymd } from './dates'
import { daysOffFor } from './days'
import { daysOf, occurrences } from './occurrences'
import type { Plan } from './types'

const NO_CALENDARS: ReadonlySet<string> = new Set()
/** How far past the last event a repeat without an end still blocks days */
const AHEAD = 366 * DAY

/**
 * The days without study, `YYYY-MM-DD`: the days set apart for every calendar and every day a busy all-day event
 * covers, in any calendar, unless its switch says study may happen there. Hiding a calendar is a view, so its events block all the same. With `calendar`, the days
 * set apart for that calendar alone count too: a course on pause while the others go on.
 */
export function blockedDays(plan: Plan, calendar?: string): ReadonlySet<string> {
  const blocked = new Set([...plan.meta.holidays, ...(calendar === undefined ? [] : daysOffFor(plan, calendar))])
  // A day set apart is in the holidays already, as its switch says; its drawn event is not counted again.
  const blocking = plan.events.filter((e) => e.away === undefined && eventSwitches(plan, e)?.study === false)
  if (!blocking.length) return blocked
  const from = Math.min(...blocking.map((e) => parseLocal(e.start)))
  const to = Math.max(...plan.events.map((e) => parseLocal(e.end))) + AHEAD
  for (const o of occurrences({ ...plan, events: blocking }, from, to, NO_CALENDARS)) {
    for (const day of daysOf(o)) blocked.add(ymd(day))
  }
  return blocked
}
