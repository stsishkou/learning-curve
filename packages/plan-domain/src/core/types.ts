/** One target calendar in Google Calendar / Outlook. Events are imported into the calendar with the same name. */
export interface PlanCalendar {
  id: string
  name: string
  color: string
  /** true when the calendar does not exist yet and must be created before import */
  isNew: boolean
  note?: string
  /** true for a calendar added in the viewer, not defined in the course content */
  custom?: boolean
  /**
   * true when it was hidden from the list in the viewer: it and its events are out of every view, but still planned,
   * so the weekly budget, the re-balance and the feeds count them
   */
  hidden?: boolean
  /** Labels given in the viewer or by a chat, such as a provider or a program; its sessions carry them too */
  labels?: string[]
}

/** `review` is a short session that goes back to a finished module; it is planned in the viewer, not generated. */
export type EventKind = 'study' | 'lab' | 'quiz' | 'exam' | 'buffer' | 'personal' | 'milestone' | 'review'

/** A single event. Times are Europe/Minsk wall-clock strings: `YYYY-MM-DDTHH:MM`. */
export interface PlanEvent {
  /** Stable id, reused as the ICS UID */
  uid: string
  calendar: string
  title: string
  start: string
  end: string
  description: string
  kind: EventKind
  /** `free` events do not block time (ICS TRANSP:TRANSPARENT) and do not count toward the weekly budget */
  availability: 'busy' | 'free'
  allDay?: boolean
  /** RFC 5545 RRULE without the `RRULE:` prefix, e.g. `FREQ=WEEKLY;BYDAY=TU,TH` */
  rrule?: string
  /** Days a repeating event does not happen, `YYYY-MM-DD`: set by hand in the viewer */
  skip?: string[]
  /** The session is finished: set by hand in the viewer */
  done?: boolean
  /** The session's length was already set to the real pace of its course: forecasts take it as it is */
  paced?: boolean
  /** Minutes the finished session really took, when that was logged; otherwise it counts as planned */
  actual?: number
  /** `actual` was measured by the Focus page's stopwatch, not recalled and typed in */
  measured?: true
  /** When the stopwatch first started on the session, Minsk wall-clock: the real start, which may differ from `start` */
  began?: string
  /** Minutes the stopwatch stood paused between `began` and the finish; absent when it never stood */
  paused?: number
  /** The done session's time ran out before its goal was met: the rest goes on in a later session */
  unfinished?: boolean
  /**
   * The person chose not to do the session: it is no longer open work, but every count of success takes it as missed.
   * Only on a done session
   */
  skipped?: boolean
  /** Minutes the session was first planned with, kept once a change made it longer or shorter */
  estimate?: number
  /** The uid of the session this one was split from */
  from?: string
  /** The uid of the repeating event this one was a repeat of, before it was moved or changed alone */
  series?: string
  /** The day that repeat was on in its series, `YYYY-MM-DD` */
  seriesDay?: string
}

/** Hours of one weekday kept for study */
export interface StudyWindow {
  /** The weekday, 0 = Sunday */
  day: number
  /** `HH:MM` on the half-hour grid; `to` may be `24:00` */
  from: string
  to: string
}

export interface PlanMeta {
  title: string
  version: number
  timezone: string
  generated: string
  weeklyBudgetHours: number
  holidays: string[]
  planEnd: string
  /** The calendar whose deadline the countdown follows; without it, the nearest deadline */
  countdown?: string
  /** The most hours of study in one day; without it, no limit */
  dayLimit?: number
  /**
   * The weekdays and hours kept for study, one window a weekday at most; a weekday not named is not a study day.
   * Without it: Monday to Friday, at the hours the sessions keep (`studyTimeOf`)
   */
  studyTime?: StudyWindow[]
}

/** A week as the person reviewed it: their note, and the week's numbers when the review was saved. */
export interface WeekNote {
  /** Monday of the week, YYYY-MM-DD */
  week: string
  /** One line in the person's words; may be empty */
  note: string
  /** Study hours planned, done as planned, and really spent on the done sessions */
  planned: number
  done: number
  spent: number
  /** Sessions over and not done, the skipped ones included, and of those the skipped ones */
  missed: number
  skipped: number
  /** Module goals of the week, and how many of them were met */
  goals: number
  goalsMet: number
}

export interface Plan {
  meta: PlanMeta
  calendars: PlanCalendar[]
  events: PlanEvent[]
  /** The weeks reviewed so far, in date order */
  weekNotes?: WeekNote[]
}

/** Shape check for a plan read from JSON: the bundled database or a file the user opens. */
export function isPlan(value: unknown): value is Plan {
  if (typeof value !== 'object' || value === null) return false
  return (
    'meta' in value &&
    typeof value.meta === 'object' &&
    value.meta !== null &&
    'calendars' in value &&
    Array.isArray(value.calendars) &&
    'events' in value &&
    Array.isArray(value.events)
  )
}

/** A course session before it gets a date. */
export interface QueueItem {
  title: string
  hours: 1 | 2
  kind: EventKind
  description: string
  availability?: 'busy' | 'free'
}

/** One session in a new slot. Times are Europe/Minsk wall-clock strings. */
export interface SessionMove {
  uid: string
  start: string
  end: string
}
