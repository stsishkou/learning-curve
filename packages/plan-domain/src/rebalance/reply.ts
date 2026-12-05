import type { PlanChange } from '../core/changes'
import { DAY, MOVES_UPDATE, count, hours, list, nullable, object, type Schema } from '../core/json-schema'
import { rebalanceChange } from './change'
import { gainOf, type RebalanceGain } from './gain'
import type { RebalanceAnswer, RebalanceOptionKind, RebalanceReport, RebalanceRequest } from './types'

/** A re-balance as a tool or a route answers it: the update to store, what it buys, and the ways to get more. */
export interface RebalanceReply {
  /** The update that stores the re-balance; null when nothing moves, or while a session finds no room */
  update: { changes: PlanChange[] } | null
  gain: RebalanceGain
  report: RebalanceReport
  options?: { kind: RebalanceOptionKind; gain: RebalanceGain; report: RebalanceReport; request: RebalanceRequest }[]
}

export function rebalanceReply(answer: RebalanceAnswer, calendar: string): RebalanceReply {
  const change = rebalanceChange(answer, calendar)
  return {
    update: change ? { changes: [change] } : null,
    gain: gainOf(answer.report),
    report: answer.report,
    ...(answer.options
      ? { options: answer.options.map((option) => ({ ...option, gain: gainOf(option.report) })) }
      : {}),
  }
}

const GAIN = object({
  kind: {
    enum: ['nothing', 'none', 'change'],
    description:
      '`nothing`: no session moves. `none`: sessions would move only to even out the pace, and nothing gets better. `change`: anything else, better or worse',
  },
  days: nullable({ type: 'integer', description: 'Days the finish moves by: below 0 sooner, above 0 later' }),
  peak: hours('Hours the heaviest week changes by: below 0 lighter'),
})

const REASON: Schema = {
  anyOf: [
    object({ kind: { const: 'nothing-to-move' } }),
    object({ kind: { const: 'full-weeks' }, from: DAY, to: DAY }),
    object({ kind: { const: 'days-off' }, days: list(DAY) }),
    object({ kind: { const: 'day-limit' }, hours: hours('The day limit'), days: list(DAY) }),
    object({
      kind: { const: 'late' },
      placed: count('Sessions placed'),
      total: count('Sessions to place'),
      deadline: DAY,
    }),
    object({ kind: { const: 'no-lab-block' }, title: { type: 'string' } }),
    object({ kind: { const: 'limit' } }),
    object({ kind: { const: 'not-proven' }, gap: { type: 'number' } }),
  ],
}

const REPORT = object({
  finish: nullable(DAY),
  finishBefore: nullable(DAY),
  deadline: nullable(DAY),
  peakWeek: hours('Study hours of the heaviest week after the re-balance'),
  peakWeekBefore: hours('Study hours of the heaviest week as the plan stands'),
  peakDay: hours("Hours of the calendar's heaviest day"),
  overWeeks: list(object({ week: DAY, hours: hours('Study hours of the week') }), 'Weeks over the budget'),
  moved: count('Sessions that move'),
  late: count('Sessions on or after the deadline after the re-balance'),
  lateBefore: count('Sessions on or after the deadline now'),
  unplaced: count('Sessions that found no room'),
  provenBest: { type: 'boolean', description: 'The solver proved nothing better exists' },
  reasons: list(REASON, 'The binding facts behind the result'),
  causes: {
    type: 'object',
    description: 'Why each moved session left its slot, by uid',
    additionalProperties: { enum: ['not-study-day', 'day-off', 'outside-hours', 'taken', 'past', 'pace'] },
  },
})

/** `rebalanceReply`, as `rebalance_calendar` answers it. */
export const REBALANCE_REPLY_SCHEMA: Schema = object(
  {
    update: nullable(MOVES_UPDATE),
    gain: GAIN,
    report: REPORT,
    options: list(
      object({
        kind: { enum: ['over-budget', 'saturday', 'weekend', 'longer-days'] },
        gain: GAIN,
        report: REPORT,
        request: { type: 'object', description: 'The re-balance request with that room added' },
      }),
      'Ways to get more from the re-balance, best first; only when `options` was asked for',
    ),
  },
  ['options'],
)
