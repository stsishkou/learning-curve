import type { PlanChange } from '@lc/plan-domain'
import type { MoveCause, RebalanceAnswer, RebalanceReason, RebalanceReport } from '@lc/plan-domain/rebalance'

import type { AroundOutcome } from '../day-off/rebalance'

/** What a re-plan does to one course: its moves, its finish and what is late, before and after */
export interface CoursePrice {
  calendar: string
  moved: number
  /** The day of its last session after, and now, `YYYY-MM-DD` */
  finish: string | null
  finishBefore: string | null
  deadline: string | null
  late: number
  lateBefore: number
}

/** What a form worked out about the change it would store: each course's price, the reasons and the causes */
export interface ChangePrice {
  courses: CoursePrice[]
  /** The binding facts, each once */
  reasons: RebalanceReason[]
  /** Why each moved session left its slot, by uid */
  causes: Record<string, MoveCause>
  /** The reports behind it, for each week's room: one for a re-balance, one per course for the day-off ask */
  reports: RebalanceReport[]
}

/**
 * Where a shown change came from: the form that opens again on **Изменить**, or the History window, which
 * **Отбросить** goes back to with its point still picked
 */
export type ShownSource =
  | 'reschedule'
  | 'days-off'
  | 'day-off-ask'
  | 'history'
  | 'start-again'
  | 'return'
  | 'into-hours'

/**
 * Changes a form would store, drawn on the calendar before they are; `price` is absent for a move. A move along the
 * history stores none: its **Применить** moves the plan to the point.
 */
export interface ShownChange {
  changes: PlanChange[]
  price: ChangePrice | null
  source: ShownSource
}

const courseOf = (calendar: string, report: RebalanceReport): CoursePrice => ({
  calendar,
  moved: report.moved,
  finish: report.finish,
  finishBefore: report.finishBefore,
  deadline: report.deadline,
  late: report.late,
  lateBefore: report.lateBefore,
})

/** The price of a re-balance answer: one course led by `lead`, or every course of several in order of priority. */
export function priceOfAnswer(answer: RebalanceAnswer, lead: string): ChangePrice {
  const { report } = answer
  return {
    courses: answer.courses?.map((c) => courseOf(c.calendar, c.report)) ?? [courseOf(lead, report)],
    reasons: report.reasons,
    causes: report.causes,
    reports: [report],
  }
}

/** The price of the re-balance a new day off asks for: each course re-balanced in turn, every reason once. */
export function priceOfAround(outcome: Extract<AroundOutcome, { kind: 'ready' }>): ChangePrice {
  const reasons = new Map(
    outcome.reports.flatMap((r) => r.reasons).map((reason) => [JSON.stringify(reason), reason] as const),
  )
  return {
    courses: outcome.courses.map(({ calendar, moved, finish, finishBefore, deadline, late, lateBefore }) => ({
      calendar,
      moved,
      finish,
      finishBefore,
      deadline,
      late,
      lateBefore,
    })),
    reasons: [...reasons.values()],
    causes: outcome.causes,
    reports: outcome.reports,
  }
}
