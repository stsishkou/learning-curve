import type { AwayDefaults, CoursePause, DayEntry, DayKind } from './days'

/** One target calendar in Google Calendar / Outlook. Events are imported into the calendar with the same name. */
export interface PlanCalendar {
  id: string
  name: string
  /**
   * The course's name in the titles a feed or another calendar gets, such as `HF LLM`; the calendar's name when
   * not given. In the plan itself a session's title is its topic alone.
   */
  short?: string
  color: string
  /** true when the calendar does not exist yet and must be created before import */
  isNew: boolean
  note?: string
  /** true for a calendar added in the viewer, not defined in the course content */
  custom?: boolean
  /** true for «Личное», the calendar of time away every plan has: never removed or hidden (`isSystemCalendar`) */
  system?: true
  /** The days the course is paused, by first day: its sessions stay off them while the other courses go on */
  pauses?: CoursePause[]
  /**
   * true when it was hidden from the list in the viewer: it and its events are out of every view, but still planned,
   * so the weekly budget, the re-balance and the feeds count them
   */
  hidden?: boolean
  /**
   * The day (`YYYY-MM-DD`) the person set the course aside without finishing it: its open sessions are out of the plan
   * until it is picked up again (`calendar.aside`). Only set in the viewer's edits, never by a course's content.
   */
  aside?: string
  /** Labels given in the viewer or by a chat, such as a provider or a program; its sessions carry them too */
  labels?: string[]
  /**
   * The planned finish, `YYYY-MM-DD`: the day the course is meant to be done by. Not a deadline: no rule checks it,
   * and a re-plan does not move it, so the slip a re-plan absorbs stays in view.
   */
  finish?: string
  /**
   * The calendar's deadline is an exam: the material is meant to end `margin` days before it, and the days between
   * hold the course's recall sessions (EXAM-aim). Only `calendar.exam` writes it, and only with a deadline.
   */
  exam?: { margin: number }
}

/** `review` is a short session that goes back to a finished module; it is planned in the viewer, not generated. */
export type EventKind = 'study' | 'lab' | 'quiz' | 'exam' | 'buffer' | 'personal' | 'milestone' | 'review' | 'routine'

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
  /** A routine only: its hours count toward the week's planned hours (`counts` is false or absent for the gym) */
  counts?: boolean
  /** The session's length was already set to the real pace of its course: forecasts take it as it is */
  paced?: boolean
  /**
   * Minutes of the course's own stated length this session covers, before any pace and the rounding to whole hours:
   * the pace is measured and forecast against it, so a session planned at a pace is not counted at it twice
   */
  stated?: number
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
  /** The day the session stood on before it was taken ahead and worked on earlier, `YYYY-MM-DD` */
  pulled?: string
  /**
   * The event's own reminder: minutes before its start, or `off` for none. Absent, it takes the lead the person keeps
   * for every event
   */
  reminder?: number | 'off'
  /**
   * A goal drafted for the session, by an agent first, waiting for the person: not the goal until `goal.decide` keeps
   * it as the `Done:` line of the description. Only `goal.draft` and `goal.decide` write it
   */
  goalDraft?: string
  /**
   * The kind of the day set apart this event shows: an entry for every calendar is drawn as an all-day event of
   * «Личное» with the uid `away-<id>@learning-curve`. Change it with `day.save` and `day.remove`; a patch or a removal
   * of the event changes the entry
   */
  /** Time away only: its own "counts as a day off", over its kind's */
  dayOff?: boolean
  /** Time away only: its own "study may happen here", over its kind's */
  study?: boolean
  away?: DayKind
}

/** One stretch of a weekday kept for study; a weekday may keep several, with a gap between each two */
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
  /** The days without study in every calendar, `YYYY-MM-DD`, sorted: read it through `blockedDays` */
  holidays: string[]
  /** The days set apart, once one was set in the viewer: `dayEntries` reads them for any plan */
  days?: DayEntry[]
  planEnd: string
  /** The calendar whose deadline the countdown follows; without it, the nearest deadline */
  countdown?: string
  /** Course ids in order of priority once one was set; read it through `queueOrder` */
  queue?: string[]
  /** The most hours of study in one day; without it, no limit */
  dayLimit?: number
  /**
   * The weekdays and hours kept for study, one window or several a weekday; a weekday not named is not a study day.
   * Without it: Monday to Friday, at the hours the sessions keep (`studyTimeOf`)
   */
  studyTime?: StudyWindow[]
  /** The switches of each kind of time away, as changed in Settings */
  away?: AwayDefaults
  /** Progress says facts and no verdicts: no lateness, no forecast against a target (`docs/specs/progress.md`) */
  quiet?: true
  /** The free-slot placer orders slots by the person's good hours (`docs/specs/good-hours.md`); off when absent */
  goodHours?: true
  /** The week streak as the person set it: `off` hides it, `paused` are the Mondays `YYYY-MM-DD` of weeks it rests */
  streak?: StreakSettings
  /** The weeks the person lowered, by Monday `YYYY-MM-DD`: read a week's hours through `weekBudget` (CAP-week-fraction) */
  weekCapacity?: Record<string, WeekCapacity>
}

/** A week's capacity set by the person: a share of what the week would hold, or its hours, never above it */
export type WeekCapacity = { share: number } | { hours: number }

export interface StreakSettings {
  off?: true
  paused?: string[]
}

/** A week as the person reviewed it: their note, and the week's numbers when the review was saved. */
export interface WeekNote {
  /** Monday of the week, YYYY-MM-DD */
  week: string
  /** A few lines in the person's words, at most `NOTE_MAX` characters; may be empty */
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

/** Hours of sessions a week planned, by calendar id */
export type WeekPlan = Record<string, number>

export interface Plan {
  meta: PlanMeta
  calendars: PlanCalendar[]
  events: PlanEvent[]
  /** The weeks reviewed so far, in date order */
  weekNotes?: WeekNote[]
  /** The plan of each begun week a change has altered since, as it stood at its Monday 00:00, by Monday `YYYY-MM-DD` */
  weekPlans?: Record<string, WeekPlan>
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

/** One day of study, in minutes */
export interface ProgressDay {
  /** `YYYY-MM-DD` */
  day: string
  /** The sessions the day holds, the ones taken ahead from a later day among them */
  planned: number
  /** Of those, the ones done, at their planned length */
  done: number
  /** Of the done ones, those taken ahead: work the day's own plan did not ask for */
  pulled: number
}

/**
 * How the person stands against the plan today: what a screen that shows only the day needs to say whether the day
 * is done, how the last two weeks went and where that leads. Minutes, and days as `YYYY-MM-DD`.
 */
export interface StudyProgress {
  /** Today's sessions: planned, done at their planned length, really spent on the done, and done ones taken ahead */
  today: { planned: number; done: number; spent: number; pulled: number }
  /** This week from Monday: planned, done, and what a week may hold */
  week: { planned: number; done: number; budget: number }
  /** The most a day may hold; null without a limit */
  dayLimit: number | null
  /** Real time per planned time of the logged sessions; null until enough are logged to say */
  pace: number | null
  /** Study days in a row with something done */
  streak: number
  /** Weeks in a row that met their bar, a spare week keeping the run (`docs/specs/rewards.md`) */
  weeks: number
  /** The day of the last planned session, and the day the work runs out at this pace; null when nothing is left */
  planned: string | null
  finish: string | null
  /** The share of its work each week ahead does in `finish` once it comes from the worked weeks; null while it is all */
  weekShare: number | null
  /** The last two weeks of days, today last */
  days: ProgressDay[]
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
  /** For a repeat: the day of the one occurrence that moves, which leaves its series; `YYYY-MM-DD` */
  day?: string
}
