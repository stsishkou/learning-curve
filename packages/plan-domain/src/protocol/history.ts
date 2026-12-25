import { PlanChangeError, type PlanChange } from '../core/changes'
import type { HistoryStep, HistoryView, StepSource } from '../core/history'
import { count, list, nullable, object, text, type Schema } from '../core/json-schema'
import type { Plan } from '../core/types'
import { PREVIEW_RESULT_SCHEMA } from './results'
import { reportPreview, updateOutcome } from './update'

/** Steps a history report lists when it is not told how many */
export const HISTORY_LAST = 20

export interface HistoryQuery {
  /** Only the steps made after this moment, an ISO date and time */
  since?: string | undefined
  /** At most this many of the newest steps */
  last?: number | undefined
  /** Each step with its change in full, as an update would carry it */
  changes?: boolean | undefined
}

/** One step of the history as a tool or a route lists it. */
export interface ReportedStep {
  /** Its place in the history from 1: the cursor at which it is the latest change applied */
  step: number
  /** When it was made, an ISO instant */
  at: string
  kind: PlanChange['type']
  /** The event or calendar it touched, as it was named then; empty when it touched neither */
  subject: string
  source?: StepSource
  /** Changes made before it that the history no longer lists: undoing it takes them back too */
  folded?: number
  /** Undone: redo brings it back, and a new change drops it */
  undone: boolean
  change?: PlanChange
}

/** The history as a tool or a route answers it: where the plan stands in it, and its newest steps. */
export interface HistoryReport {
  /** How many steps are applied. Undo moves it back and redo forward */
  cursor: number
  /** The revision of the plan this was read at: send it with an undo or a redo, which it holds to this history */
  revision: string | null
  /** Steps the history holds; it keeps the newest 100 */
  total: number
  /** Oldest first */
  steps: ReportedStep[]
}

const reported = (step: HistoryStep, index: number, cursor: number, changes: boolean): ReportedStep => ({
  step: index + 1,
  at: step.at,
  kind: step.change.type,
  subject: step.subject,
  ...(step.source ? { source: step.source } : {}),
  ...(step.folded ? { folded: step.folded } : {}),
  undone: index + 1 > cursor,
  ...(changes ? { change: step.change } : {}),
})

/** The history for a tool or a route: its newest `last` steps, made after `since`. */
export function historyReport(history: HistoryView, revision: string | null, query: HistoryQuery = {}): HistoryReport {
  const since = query.since === undefined ? null : Date.parse(query.since)
  if (Number.isNaN(since)) throw new PlanChangeError('since must be an ISO date and time, such as 2026-12-06T09:00:00Z')
  const last = query.last ?? HISTORY_LAST
  const steps = history.steps
    .map((step, index) => reported(step, index, history.cursor, query.changes === true))
    .filter((step) => since === null || Date.parse(step.at) > since)
  return {
    cursor: history.cursor,
    revision,
    total: history.steps.length,
    steps: steps.slice(Math.max(0, steps.length - last)),
  }
}

/** A write of the plan as a stream tells of it: where the plan and its history stand after it. */
export interface PlanWritten {
  /** The revision of the plan, as a preview answers it and `GET /api/plan` tags it; null where it cannot be written */
  revision: string | null
  cursor: number
  total: number
  /** The latest change applied, the one an undo takes back; null at the start of the history */
  latest: ReportedStep | null
}

/** Where the plan at `revision` and its history stand, for a stream to tell. */
export function planWritten(revision: string | null, history: HistoryView): PlanWritten {
  const step = history.cursor > 0 ? history.steps.at(history.cursor - 1) : undefined
  return {
    revision,
    cursor: history.cursor,
    total: history.steps.length,
    latest: step ? reported(step, history.cursor - 1, history.cursor, false) : null,
  }
}

/** An undo or a redo as a tool or a route answers it: the steps it moved over and what that did to the plan. */
export interface HistoryMove extends HistoryReport {
  effect: ReturnType<typeof reportPreview>
}

/** What moving from cursor `from` of the history to where `history` stands did to `before`, which became `after`. */
export function historyMove(
  before: Plan,
  after: Plan,
  history: HistoryView,
  revision: string | null,
  from: number,
): HistoryMove {
  const [low, high] = from < history.cursor ? [from, history.cursor] : [history.cursor, from]
  return {
    cursor: history.cursor,
    revision,
    total: history.steps.length,
    steps: history.steps.map((step, index) => reported(step, index, history.cursor, false)).slice(low, high),
    effect: reportPreview(updateOutcome(before, after)),
  }
}

/**
 * The step an undo (`steps` below 0) or a redo (above 0) of that many steps moves the history to. Throws a
 * `PlanChangeError` when the history has no such step.
 */
export function historyStepTarget(history: HistoryView, steps: number): number {
  const to = history.cursor + steps
  if (to < 0) throw new PlanChangeError('Nothing to undo: the plan is at the start of its history')
  if (to > history.steps.length) {
    throw new PlanChangeError(`Nothing to redo past step ${history.steps.length}, the latest change`)
  }
  return to
}

const STEP = object(
  {
    step: {
      type: 'integer',
      minimum: 1,
      description: 'Its place in the history: the cursor at which it is the latest change applied',
    },
    at: text('When it was made, an ISO instant'),
    kind: text('The type of the change'),
    subject: text('The event or calendar it touched, as it was named then; empty when it touched neither'),
    source: text(
      'Where it was made when not by the person in the planner: the id of a calendar connection, or assistant for an AI assistant',
    ),
    folded: count('Changes before it the history no longer lists; undoing it takes them back too'),
    undone: { type: 'boolean', description: 'Undone: redo brings it back, and a new change drops it' },
    change: { type: 'object', description: 'The change in full, as an update carries it' },
  },
  ['source', 'folded', 'change'],
)

const HISTORY_PROPERTIES: Record<string, Schema> = {
  cursor: count('How many steps are applied. Undo moves it back and redo forward'),
  revision: nullable(
    text(
      'The revision of the plan this was read at: send it with undo_changes or redo_changes, which it holds to this',
    ),
  ),
  total: count('Steps the history holds; it keeps the newest 100'),
  steps: list(STEP, 'Oldest first'),
}

/** `historyReport`, as `get_history` and `GET /api/plan-history` answer it. */
export const HISTORY_RESULT_SCHEMA: Schema = object(HISTORY_PROPERTIES)

/** `historyMove`, as `undo_changes`, `redo_changes` and `POST /api/plan-history` answer it. */
export const HISTORY_MOVE_SCHEMA: Schema = object({ ...HISTORY_PROPERTIES, effect: PREVIEW_RESULT_SCHEMA })
