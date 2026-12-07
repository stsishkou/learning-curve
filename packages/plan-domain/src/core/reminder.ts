import type { PlanEvent } from './types'

/** The longest a reminder comes before a start: a week, in minutes */
export const REMINDER_MAX = 7 * 24 * 60

/** An event's own reminder: minutes before its start (0 is at the start), or `off` for none */
export type Reminder = number | 'off'

export const isReminder = (value: unknown): value is Reminder =>
  value === 'off' || (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= REMINDER_MAX)

/**
 * Minutes before its start at which an event reminds, or null when it does not: its own choice when it has one, else
 * `usual`, the person's lead for every event (null where reminders by default are off). A day without hours has no
 * start to remind before.
 */
export function reminderLead(event: Pick<PlanEvent, 'reminder' | 'allDay'>, usual: number | null): number | null {
  if (event.allDay || event.reminder === 'off') return null
  return event.reminder ?? usual
}
