import type { Plan, StudyWindow } from '@lc/plan-domain'
import { lateNights } from '@lc/plan-domain/insights'
import type { RebalanceRepair, RebalanceReport } from '@lc/plan-domain/rebalance'

import type { FreezeChoice } from './use-freeze'

/** Everything a re-balance is asked with, so that an answer put aside can be asked for again */
export interface Settings<Rhythm extends string = string> {
  from: string
  deadline: string
  aim: 'rhythm' | 'finish'
  rhythm: Rhythm
  finishBy: string | null
  /** The day «Finish by» shows, chosen or followed */
  finish: string
  windows: StudyWindow[]
  keepOutside: boolean
  overBudget: boolean
  freeze: FreezeChoice
  /** The answer taken: the one asked for, or a named one beside it */
  how: RebalanceRepair | 'search'
  ownOrder: string[] | null
  deadlines: Record<string, string>
  paces: Record<string, number>
}

/** What two answers are told apart by; less is better in each */
export interface Outcome {
  /** The day of the last session, `YYYY-MM-DD` */
  finish: string | null
  /** Hours of the heaviest week */
  peak: number
  late: number
  /** Nights with study past midnight */
  nights: number
  unplaced: number
  moved: number
}

/** An answer put aside: what it was asked with, on which plan, and what it brings */
export interface Aside<Rhythm extends string = string> {
  settings: Settings<Rhythm>
  /** Its request, as JSON */
  asked: string
  plan: Plan
  outcome: Outcome
}

/** What an answer brings: its report, and the nights of the plan it leads to. */
export const outcomeOfAnswer = (report: RebalanceReport, after: Plan, from: number): Outcome => ({
  finish: report.finish,
  peak: report.peakWeek,
  late: report.late,
  nights: lateNights(after, from),
  unplaced: report.unplaced,
  moved: report.moved,
})

/** The plan as it stands, by the same measures. */
export const outcomeNow = (report: RebalanceReport, plan: Plan, from: number): Outcome => ({
  finish: report.finishBefore,
  peak: report.peakWeekBefore,
  late: report.lateBefore,
  nights: lateNights(plan, from),
  unplaced: 0,
  moved: 0,
})
