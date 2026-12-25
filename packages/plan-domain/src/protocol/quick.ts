import { PlanChangeError, type NewEvent, type PlanChange } from '../core/changes'
import { parseQuickEvent } from '../core/quick-event'
import type { Plan } from '../core/types'

/** The calendar a line goes into when it names none: the person's own, as a reminder or an appointment is. */
const OWN_CALENDAR = 'personal'

/** A line read as an event, and the update that adds it. */
export interface QuickUpdate {
  event: NewEvent
  changes: PlanChange[]
}

/**
 * The update that adds the event one typed line describes, as the planner's command palette reads it: a title and a
 * time, and a day and a length when given ("Read the paper tomorrow 14:00 1.5h"). It goes into `calendar`, or the
 * person's own calendar when none is named (the first calendar of a plan without one). Throws a `PlanChangeError`
 * when the line has no title or no time, or names a calendar the plan does not have.
 */
export function quickUpdate(plan: Plan, text: string, now: number, calendar?: string): QuickUpdate {
  const quick = parseQuickEvent(text, now)
  if (!quick) throw new PlanChangeError('Give a title and a time, such as "Read the paper tomorrow 14:00 1h"')
  const into = calendar
    ? plan.calendars.find((c) => c.id === calendar)
    : (plan.calendars.find((c) => c.id === OWN_CALENDAR) ?? plan.calendars.at(0))
  if (!into) throw new PlanChangeError(calendar ? `Unknown calendar "${calendar}"` : 'The plan has no calendar')
  const event: NewEvent = { calendar: into.id, ...quick, description: '', availability: 'busy' }
  return { event, changes: [{ type: 'event.add', event }] }
}
