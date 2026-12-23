import { hm } from './dates'
import { occurrences, type Occurrence } from './occurrences'
import type { Plan, PlanEvent } from './types'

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

/**
 * The wall-clock ms at which an occurrence reminds, or null when it does not: a done session, a day without hours and
 * an event with its reminder off have none. The tab and the server both ask this, so they cannot disagree.
 */
export function reminderAt(
  o: Pick<Occurrence, 'reminder' | 'allDay' | 'done' | 's'>,
  usual: number | null,
): number | null {
  if (o.done) return null
  const lead = reminderLead(o, usual)
  return lead === null ? null : o.s - lead * 60_000
}

/** The longest an occurrence can start after the moment it reminds: a week, the reminder's own limit */
const LOOKAHEAD = REMINDER_MAX * 60_000

/**
 * What is due at `now` (wall-clock ms): each timed occurrence whose reminder time has come and whose start has not,
 * soonest start first. A reminder is due from its time until the start, so a server that was down at that time still
 * sends it while the session is ahead.
 */
export function dueReminders(plan: Plan, now: number, usual: number | null): Occurrence[] {
  return occurrences(plan, now, now + LOOKAHEAD + 1, new Set()).filter((o) => {
    const at = reminderAt(o, usual)
    return at !== null && at <= now && now < o.s
  })
}

/** What a reminder says to a worker, which shows it in the language kept with the device */
export interface ReminderPush {
  readonly title: string
  /** `HH:MM`, Minsk */
  readonly time: string
  readonly course: string
  readonly locale: string
  readonly uid: string
  /** The occurrence's start, wall-clock ms: with the uid it is the notification's tag */
  readonly s: number
}

/** The key of a reminder: one per session start, as the tab's notification tag is */
export const reminderKey = (o: Pick<Occurrence, 'uid' | 's'>): string => `${o.uid}-${o.s}`

export function reminderPush(plan: Plan, o: Occurrence, locale: string): ReminderPush {
  return {
    title: o.title,
    time: hm(o.s),
    course: plan.calendars.find((c) => c.id === o.calendar)?.name ?? '',
    locale,
    uid: o.uid,
    s: o.s,
  }
}

/** A browser's push subscription as one device of the person, with what the server needs to remind it */
export interface PushDevice {
  readonly endpoint: string
  readonly p256dh: string
  readonly auth: string
  readonly locale: string
  /** The device's usual lead, minutes before a start (the tab's Settings choice) */
  readonly lead: number
  /** Keys of the reminders already sent to it */
  readonly sent: readonly string[]
  readonly created: number
}

/** The devices read from a store: a row that is not one is left out. */
export function parsePushDevices(value: unknown): PushDevice[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((row: unknown): PushDevice[] => {
    if (typeof row !== 'object' || row === null) return []
    const { endpoint, p256dh, auth, locale, lead, sent, created }: Record<string, unknown> = { ...row }
    if (typeof endpoint !== 'string' || typeof p256dh !== 'string' || typeof auth !== 'string') return []
    if (!endpoint || !p256dh || !auth) return []
    return [
      {
        endpoint,
        p256dh,
        auth,
        locale: typeof locale === 'string' ? locale : 'ru',
        lead: isReminder(lead) && lead !== 'off' ? lead : 5,
        sent: Array.isArray(sent) ? sent.filter((key): key is string => typeof key === 'string') : [],
        created: typeof created === 'number' ? created : 0,
      },
    ]
  })
}
