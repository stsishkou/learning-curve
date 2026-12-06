import { fmtDuration } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import type { Reminder } from '@lc/plan-domain'

/** How many minutes before a start a reminder may come */
export const REMINDER_LEADS = [5, 10, 15, 30, 60] as const

/** The reminders an event's form offers, minutes before its start; 0 is at the start */
export const EVENT_REMINDERS = [0, 5, 10, 15, 30, 60, 120, 1440] as const

const MINUTE = 60_000

/** An event's reminder in words: none, at the start, or how long before */
export const reminderText = (reminder: Reminder): string =>
  reminder === 'off'
    ? m.reminder_none()
    : reminder === 0
      ? m.reminder_at_start()
      : m.reminder_before({ time: fmtDuration(reminder * MINUTE) })
