import type { SessionMove, StudyWindow } from '../core/types'

/** Sessions per study day the dialog offers */
export const RHYTHMS = [1 / 3, 1 / 2, 1, 3 / 2, 2, 3] as const

/** `rhythm`: sessions per study day, one of `RHYTHMS`; `deadline`: finish before the calendar's deadline */
export type RebalanceTarget = { mode: 'rhythm'; perDay: number } | { mode: 'deadline' }

/** A course re-balanced after the first one of a request: its calendar, its target and its typed deadline */
export interface RebalanceCourse {
  calendar: string
  target: RebalanceTarget
  /** The deadline typed for it, YYYY-MM-DD; absent: the calendar's own deadline, if any */
  deadline?: string | undefined
}

export interface RebalanceRequest {
  calendar: string
  /** First day that may change, YYYY-MM-DD */
  from: string
  /** The deadline typed in the dialog, YYYY-MM-DD; absent: the calendar's own deadline, if any */
  deadline?: string | undefined
  target: RebalanceTarget
  /** Weeks may go over the weekly budget; otherwise the budget is hard */
  overBudget: boolean
  /**
   * The weekdays sessions may go on and the hours of each: the plan's study time, unless the request names other
   * days or hours for this one re-balance. A weekday without a window takes no session
   */
  windows: StudyWindow[]
  /**
   * Sessions outside the study hours move into them: the hours are the person's own, not a guess from where the
   * sessions stand. Absent: such a session may keep its slot, as one put there by hand
   */
  intoHours?: boolean
  /**
   * The courses re-balanced together with `calendar`, in order of priority after it. They share the first day, the
   * study time, the budget and one room; each keeps its own target and deadline. Absent or empty: one course
   */
  also?: RebalanceCourse[] | undefined
}

/**
 * Why a session left the slot it had: the slot is on a weekday that is not a study day, on a day off, outside the
 * study hours, under something else, already past, or, with nothing wrong with the slot, the pace asked for it
 */
export type MoveCause = 'not-study-day' | 'day-off' | 'outside-hours' | 'taken' | 'past' | 'pace'

/** A binding fact behind the result, for the report to put in plain words */
export type RebalanceReason =
  | { kind: 'nothing-to-move' }
  | { kind: 'full-weeks'; from: string; to: string }
  | { kind: 'days-off'; days: string[] }
  | { kind: 'day-limit'; hours: number; days: string[] }
  | { kind: 'late'; placed: number; total: number; deadline: string }
  | { kind: 'no-lab-block'; title: string }
  | { kind: 'limit' }
  | { kind: 'not-proven'; gap: number }
  /** A session no free run before the deadline holds whole goes in `parts` sittings of at most `longest` hours */
  | { kind: 'split'; title: string; hours: number; longest: number; parts: number; deadline: string | null }

export interface RebalanceReport {
  /** Day of the last session after the re-balance, and before it */
  finish: string | null
  finishBefore: string | null
  deadline: string | null
  /** Hours of the heaviest week (all study) and of the calendar's heaviest day */
  peakWeek: number
  /** Hours of the heaviest week with the sessions where they stand now */
  peakWeekBefore: number
  peakDay: number
  overWeeks: { week: string; hours: number }[]
  moved: number
  late: number
  /** Sessions that stand on or after the deadline now */
  lateBefore: number
  unplaced: number
  provenBest: boolean
  reasons: RebalanceReason[]
  /** Why each moved session left its slot, by uid */
  causes: Record<string, MoveCause>
  /** The room of each week from the first day to the finish, in order: what the moving sessions had and used */
  weeks?: RoomWeek[] | undefined
}

/**
 * One week of a re-balance's room, `week` its Monday: the budget hours `left` after everything that stays, the `free`
 * hours of its study windows (the day limit, days off and busy time taken out), and the hours the moving sessions
 * `used` there after the re-balance
 */
export interface RoomWeek {
  week: string
  left: number
  free: number
  used: number
}

/** One course of a re-balance of several, and its report in the shared result */
export interface CourseReport {
  calendar: string
  report: RebalanceReport
}

export interface RebalanceResult {
  /** Only the sessions whose slot changes, of every course */
  moves: SessionMove[]
  /** The report of the one course, or of the whole when there are several */
  report: RebalanceReport
  /** With several courses, each one's report, in order of priority */
  courses?: CourseReport[] | undefined
  /** Sessions split into sittings, as `event.split` splits them: the first part keeps the uid. Never in `moves` */
  splits?: SessionSplit[] | undefined
}

export interface SessionSplit {
  uid: string
  parts: { start: string; end: string }[]
}

/**
 * A way to give a course more room than the request has: weeks over the budget, Saturday as a study day, the whole
 * weekend, an hour more on every study day
 */
export type RebalanceOptionKind = 'over-budget' | 'saturday' | 'weekend' | 'longer-days'

export interface RebalanceOption {
  kind: RebalanceOptionKind
  /** The request with that room added: asking it gives the moves behind `report` */
  request: RebalanceRequest
  report: RebalanceReport
}

/** A re-balance and, when they were asked for, the ways to get more from it, best first */
export interface RebalanceAnswer extends RebalanceResult {
  options?: RebalanceOption[]
}
