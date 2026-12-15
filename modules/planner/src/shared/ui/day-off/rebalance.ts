import {
  applyChange,
  applyEdits,
  deadlineOf,
  emptyEdits,
  type Plan,
  type SessionMove,
  type SessionSplit,
} from '@lc/plan-domain'
import {
  currentRhythm,
  nearestRhythm,
  studyTimeOf,
  type MoveCause,
  type RebalanceAnswer,
  type RebalanceReport,
  type RebalanceRequest,
} from '@lc/plan-domain/rebalance'

/** The host's re-balance of one calendar. `options`: the ways to get more are worked out too, several times slower */
export type Rebalance = (plan: Plan, request: RebalanceRequest, options?: boolean) => Promise<RebalanceAnswer>

/** What a re-balance from a new day off does to one course */
export interface CourseCost {
  calendar: string
  moved: number
  /** The day of its last session after, and now; null without one */
  finish: string | null
  finishBefore: string | null
  deadline: string | null
  /** Sessions on or after the deadline after, and now */
  late: number
  lateBefore: number
  /** It goes faster than its pace now to keep its deadline */
  quicker: boolean
}

export type AroundOutcome =
  | {
      kind: 'ready'
      moves: SessionMove[]
      /** The sessions put in sittings, never in `moves` */
      splits: SessionSplit[]
      courses: CourseCost[]
      causes: Record<string, MoveCause>
      /** Each course's report, in turn: its room and its reasons */
      reports: RebalanceReport[]
    }
  | { kind: 'no-room'; unplaced: number }

/**
 * The re-balance of `calendar` a new day off asks for: from that day at the course's pace now, or towards its
 * deadline, with the plan's study time and the budget kept, and "into my hours" when the plan keeps study hours, as
 * Reschedule opens.
 */
function requestFor(plan: Plan, calendar: string, from: string, deadline: string | null): RebalanceRequest {
  const due = deadlineOf(plan, calendar)
  const pace = currentRhythm(plan, calendar, from)
  return {
    calendar,
    from,
    deadline: deadline ?? (due !== null && due > from ? due : undefined),
    target:
      deadline === null ? { mode: 'rhythm', perDay: pace === null ? 1 : nearestRhythm(pace) } : { mode: 'deadline' },
    overBudget: false,
    windows: studyTimeOf(plan),
    ...(plan.meta.studyTime?.length ? { intoHours: true } : {}),
  }
}

/** `plan` with a re-balance's moves and its sittings, each split as `event.split` splits it. */
export function withAnswer(plan: Plan, moves: readonly SessionMove[], splits: readonly SessionSplit[] = []): Plan {
  const by = new Map(moves.map((move) => [move.uid, move]))
  const moved = {
    ...plan,
    events: plan.events.map((e) => {
      const move = by.get(e.uid)
      return move ? { ...e, start: move.start, end: move.end } : e
    }),
  }
  if (!splits.length) return moved
  const edits = splits.reduce(
    (sofar, { uid, parts }) => applyChange(moved, sofar, { type: 'event.split', uid, parts }),
    emptyEdits(),
  )
  return applyEdits(moved, edits).plan
}

/** What a change that sets the days apart carries to keep the re-balance: its moves and its sittings, as found. */
export function followOf({ moves, splits }: Extract<AroundOutcome, { kind: 'ready' }>): {
  moves?: SessionMove[]
  splits?: SessionSplit[]
} {
  return { ...(moves.length ? { moves } : {}), ...(splits.length ? { splits } : {}) }
}

/**
 * Re-balances each of `calendars` from `from` on `plan`, the plan with the new days set apart, one after another (the
 * host solves one at a time): each course at its pace, and, when that leaves more sessions late than now, towards its
 * deadline instead if that leaves fewer. Each course is asked on the plan with the moves and sittings of the ones
 * before it.
 * `onStep` is told the index of each course as its turn starts. One course without room for every session leaves
 * nothing to keep. Once `cancelled` says so, nothing more is asked and the answer is null.
 */
export async function rebalanceAround(
  rebalance: Rebalance,
  plan: Plan,
  calendars: readonly string[],
  from: string,
  { onStep, cancelled }: { onStep?: (index: number) => void; cancelled?: () => boolean } = {},
): Promise<AroundOutcome | null> {
  let current = plan
  const moves: SessionMove[] = []
  const splits: SessionSplit[] = []
  const courses: CourseCost[] = []
  const causes: Record<string, MoveCause> = {}
  const reports: RebalanceReport[] = []
  for (const [index, calendar] of calendars.entries()) {
    if (cancelled?.()) return null
    onStep?.(index)
    // One after another on purpose: each course is asked on the plan with the moves before it, and the host drops a
    // request still waiting when a newer one comes.
    // oxlint-disable-next-line no-await-in-loop
    let answer = await rebalance(current, requestFor(current, calendar, from, null))
    let quicker = false
    const { deadline, late, lateBefore } = answer.report
    if (answer.report.unplaced === 0 && deadline !== null && deadline > from && late > lateBefore) {
      if (cancelled?.()) return null
      // oxlint-disable-next-line no-await-in-loop
      const faster = await rebalance(current, requestFor(current, calendar, from, deadline))
      if (faster.report.unplaced === 0 && faster.report.late < late) {
        answer = faster
        quicker = true
      }
    }
    const { report } = answer
    if (report.unplaced > 0) return { kind: 'no-room', unplaced: report.unplaced }
    const sittings = answer.splits ?? []
    moves.push(...answer.moves)
    splits.push(...sittings)
    Object.assign(causes, report.causes)
    reports.push(report)
    current = withAnswer(current, answer.moves, sittings)
    courses.push({
      calendar,
      moved: answer.moves.length + sittings.length,
      finish: report.finish,
      finishBefore: report.finishBefore,
      deadline: report.deadline,
      late: report.late,
      lateBefore: report.lateBefore,
      quicker,
    })
  }
  return { kind: 'ready', moves, splits, courses, causes, reports }
}
