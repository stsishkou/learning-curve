import type { SessionMove, StudyWindow } from '../core/types'

/** Sessions per study day the dialog offers */
export const RHYTHMS = [1 / 3, 1 / 2, 1, 3 / 2, 2, 3] as const

/** `rhythm`: sessions per study day, one of `RHYTHMS`; `deadline`: finish before the calendar's deadline */
export type RebalanceTarget = { mode: 'rhythm'; perDay: number } | { mode: 'deadline' }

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
}

export interface RebalanceResult {
  /** Only the sessions whose slot changes */
  moves: SessionMove[]
  report: RebalanceReport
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
