import type { SessionSplit } from '../core/changes'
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
  /**
   * The near part that stays as it is: `today`, the sessions still ahead on today's study day; `week`, those up to
   * the Sunday of this week. Of each course it holds the sessions at its head only, so the order of the course is
   * kept; a session whose slot is at fault is not held. Absent: nothing is held
   */
  freeze?: RebalanceFreeze | undefined
  /**
   * A named answer in place of the one the targets ask for. `slide`, by rule: each course keeps the days its sessions ahead stand on and its
   * open sessions take them in order, so a session not marked takes the next one's day and the course ends later.
   * The targets, the deadlines and `freeze` shape nothing; the report still measures against the deadlines.
   * `soonest`, by rule: every session on the first day it fits, several courses in turn, each in proportion to its
   * hours left. `fewest-moves`, searched: every course with a date meets it, and then as few sessions as can be leave
   * their day; the rhythms shape nothing
   */
  repair?: RebalanceRepair | undefined
}

export const REPAIRS = ['slide', 'soonest', 'fewest-moves'] as const
export type RebalanceRepair = (typeof REPAIRS)[number]

export type RebalanceFreeze = 'today' | 'week'

/** What is wrong with the slot a session has: not a study day, a day off, outside the study hours, taken, past */
export type SlotFault = 'not-study-day' | 'day-off' | 'outside-hours' | 'taken' | 'past'

/**
 * Why a session left the slot it had: a fault of the slot, or, the slot being sound, what would break were the
 * session put back on its day alone. `order`: it would stand out of its course's order. `day-full`, `week-full`: the
 * day or the week has no room for it now. `in-time`: it would be after its date. `lighter-week`, `lighter-day`: the
 * week or the day would be the heaviest. `sooner`: nothing would break, and the course, which cannot meet its date,
 * ends earlier for the move. `pace`: nothing would break, the rhythm asked for the move.
 */
export type MoveCause =
  | SlotFault
  | 'order'
  | 'day-full'
  | 'week-full'
  | 'in-time'
  | 'lighter-week'
  | 'lighter-day'
  | 'sooner'
  | 'pace'

const FAULTS: ReadonlySet<MoveCause> = new Set<SlotFault>([
  'not-study-day',
  'day-off',
  'outside-hours',
  'taken',
  'past',
])

/** True when a moved session's slot had nothing wrong with it. */
export const soundSlot = (cause: MoveCause): boolean => !FAULTS.has(cause)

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
  /**
   * Of the course's `of` topics that take several sessions, `count` have two parts four or more calendar days apart
   * (a weekend alone is three); `before` had with the sessions where they stand now
   */
  | { kind: 'torn-topics'; count: number; before: number; of: number }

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
  /** Sessions the request's `freeze` kept where they are; absent when it kept none */
  kept?: number | undefined
  /**
   * Sessions inside the frozen part that move all the same: one before them in their course is missed or stands in
   * a slot at fault, and the order of a course is kept. Absent when there is none
   */
  loose?: number | undefined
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
  /**
   * The named answers that would do in place of this one, each whole: every session has room in it, and its moves are
   * not those of this answer or of another in the list. The fewest moves is not among them, as it is a search of its
   * own: a request has to name it. Absent when none applies
   */
  repairs?: RepairOffer[] | undefined
  /** For a request of one course: where it would end at each rhythm, worked out without a solve */
  paces?: RebalancePace[] | undefined
}

/** One rhythm of a course as a plan to expect: its last day, the heaviest week and what the deadline leaves out */
export interface RebalancePace {
  /** Sessions per study day, one of `RHYTHMS` */
  perDay: number
  finish: string | null
  /** Hours of the heaviest week, everything that counts */
  peakWeek: number
  /** Sessions on or after the course's deadline; 0 without one */
  late: number
  unplaced: number
}

/**
 * A way to give a course more room than the request has: weeks over the budget, Saturday as a study day, the whole
 * weekend, an hour more on every study day, nothing held by `freeze`, or several of these at once (`ways`)
 */
export type RebalanceOptionKind = 'over-budget' | 'saturday' | 'weekend' | 'longer-days' | 'unfrozen' | 'together'

export interface RebalanceOption {
  kind: RebalanceOptionKind
  /** For `together`: what gives way, the mildest first */
  ways?: RebalanceOptionKind[] | undefined
  /** The request with that room added: asking it gives the moves behind `report` */
  request: RebalanceRequest
  report: RebalanceReport
}

/** A named answer beside the one asked for: the request that gives it, and the answer itself */
export interface RepairOffer extends Omit<RebalanceResult, 'repairs' | 'paces'> {
  kind: RebalanceRepair
  request: RebalanceRequest
}

/** A re-balance and, when they were asked for, the ways to get more from it, best first */
export interface RebalanceAnswer extends RebalanceResult {
  options?: RebalanceOption[]
}
