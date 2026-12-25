import type { PlanChange } from '../core/changes'
import { DAY, MOVES_UPDATE, count, hours, list, nullable, object, type Schema } from '../core/json-schema'
import { rebalanceChange } from './change'
import { gainOf, type RebalanceGain } from './gain'
import {
  REPAIRS,
  type CourseReport,
  type RebalanceAnswer,
  type RebalanceOptionKind,
  type RebalancePace,
  type RebalanceRepair,
  type RebalanceReport,
  type RebalanceRequest,
} from './types'

/** A re-balance as a tool or a route answers it: the update to store, what it buys, and the ways to get more. */
export interface RebalanceReply {
  /** The update that stores the re-balance; null when nothing moves, or while a session finds no room */
  update: { changes: PlanChange[] } | null
  gain: RebalanceGain
  report: RebalanceReport
  /** With several courses, each one's report in order of priority; `report` is then the whole */
  courses?: CourseReport[]
  /** For one course, where it would end at each rhythm */
  paces?: RebalancePace[]
  /** The named answers that would do in place of this one: a request with `repair` gives the update of each */
  repairs?: { kind: RebalanceRepair; gain: RebalanceGain; report: RebalanceReport }[]
  options?: {
    kind: RebalanceOptionKind
    ways?: RebalanceOptionKind[] | undefined
    gain: RebalanceGain
    report: RebalanceReport
    request: RebalanceRequest
  }[]
}

export function rebalanceReply(answer: RebalanceAnswer, calendar: string): RebalanceReply {
  const change = rebalanceChange(answer, calendar)
  return {
    update: change ? { changes: [change] } : null,
    gain: gainOf(answer.report),
    report: answer.report,
    ...(answer.courses ? { courses: answer.courses } : {}),
    ...(answer.paces ? { paces: answer.paces } : {}),
    ...(answer.repairs
      ? { repairs: answer.repairs.map(({ kind, report }) => ({ kind, gain: gainOf(report), report })) }
      : {}),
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
    object({
      kind: { const: 'split' },
      title: { type: 'string' },
      hours: hours('The session'),
      longest: hours('The longest sitting'),
      parts: count('Sittings'),
      deadline: nullable(DAY),
    }),
    object({ kind: { const: 'torn-topics' }, count: count('Topics torn'), before: count('Before'), of: count('Of') }),
  ],
}

const REPORT = object(
  {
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
    kept: count("Sessions the request's freeze kept where they are"),
    loose: count('Sessions inside the frozen part that move all the same'),
    causes: {
      type: 'object',
      description: 'Why each moved session left its slot, by uid',
      additionalProperties: {
        enum: [
          'not-study-day',
          'day-off',
          'outside-hours',
          'taken',
          'past',
          'order',
          'day-full',
          'week-full',
          'in-time',
          'lighter-week',
          'lighter-day',
          'sooner',
          'pace',
        ],
      },
    },
    weeks: list(
      object({
        week: DAY,
        left: hours('Budget hours left after everything that stays'),
        free: hours('Hours of its study windows'),
        used: hours('Hours the moving sessions use there'),
      }),
      'The room of each week from the first day to the finish',
    ),
  },
  ['kept', 'loose', 'weeks'],
)

/** `rebalanceReply`, as `rebalance_calendar` answers it. */
export const REBALANCE_REPLY_SCHEMA: Schema = object(
  {
    update: nullable(MOVES_UPDATE),
    gain: GAIN,
    report: REPORT,
    courses: list(
      object({ calendar: { type: 'string' }, report: REPORT }),
      'With several courses, each one in order of priority; `report` is then the whole',
    ),
    paces: list(
      object({
        perDay: { type: 'number', description: 'Sessions a study day' },
        finish: nullable(DAY),
        peakWeek: hours('Study hours of the heaviest week'),
        late: count('Sessions on or after the deadline'),
        unplaced: count('Sessions that found no room'),
      }),
      'For one course, where it would end at each rhythm, worked out without a solve',
    ),
    repairs: list(
      object({ kind: { enum: REPAIRS }, gain: GAIN, report: REPORT }),
      'The named answers that would do in place of this one; ask again with `repair` for the update of one',
    ),
    options: list(
      object(
        {
          kind: { enum: ['over-budget', 'saturday', 'weekend', 'longer-days', 'unfrozen', 'together'] },
          ways: list({ type: 'string' }, 'For `together`: what gives way at once, the mildest first'),
          gain: GAIN,
          report: REPORT,
          request: { type: 'object', description: 'The re-balance request with that room added' },
        },
        ['ways'],
      ),
      'Ways to get more from the re-balance, best first; only when `options` was asked for',
    ),
  },
  ['courses', 'paces', 'repairs', 'options'],
)
