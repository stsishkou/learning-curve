import type { PlanChange } from '../core/changes'
import { DAY as DAY_MS, ymd } from '../core/dates'
import { nextDeadline } from '../core/deadlines'
import { DAY, MOVES_UPDATE, count, hours, list, nullable, object, text, type Schema } from '../core/json-schema'
import type { Plan } from '../core/types'
import { catchUpOptions, type CatchUpOption, type CatchUpScenario, type PlanOutlook } from '../insights'

/** What a plan promises from today on, as a tool or a route reports it. */
export interface OutlookReport {
  /** Open sessions that are already over */
  missed: number
  /** The day of the last open session; null when nothing is left */
  finish: string | null
  /** The nearest deadline: its course, its day and План к цели, the days to spare before it (below 0 late) */
  deadline: { calendar: string; day: string; margin: number | null } | null
  /** Study hours of the heaviest week from this one on, and how many weeks are over the weekly budget */
  peakWeek: number
  overWeeks: number
}

export interface CatchUpReportOption {
  id: CatchUpScenario['id']
  /** What the option does, in a sentence to read to the person */
  what: string
  /** The update that does it, for `preview_update` and `apply_update` */
  update: { changes: PlanChange[] }
  /** Sessions it moves */
  moved: number
  /** Missed sessions it found no room for, in date order */
  unplaced: { uid: string; title: string; start: string }[]
  outlook: OutlookReport
  /** How its outlook differs from the plan as it stands: days, sessions and hours, below 0 fewer or sooner */
  buys: { missed: number; finishDays: number | null; marginDays: number | null; peakWeek: number; overWeeks: number }
}

/** Catch-up as a tool or a route answers it: the verdict on the plan as it stands, then the ways back. */
export interface CatchUpReport {
  today: string
  /** The plan as it stands; `onTrack` when nothing is missed, the nearest deadline holds and no week is over budget */
  asIs: OutlookReport & { onTrack: boolean }
  options: CatchUpReportOption[]
}

const WHAT: Record<CatchUpScenario['id'], string> = {
  push: 'Every open session slides to a later study day: the weekly load stays and the plan ends later.',
  squeeze:
    'Only the missed sessions move, into the Saturday buffers and an extra hour after the sessions of the coming days: the plan ends when it did and those weeks get heavier.',
  pace: 'Every session ahead gets the length it really takes at the pace of its course so far; the days stay.',
}

const days = (from: number | null, to: number | null) =>
  from === null || to === null ? null : Math.round((to - from) / DAY_MS)
const less = (a: number | null, b: number | null) => (a === null || b === null ? null : b - a)

/** Catch-up for a tool or a route: whether the plan is on track, and each scenario with its update and its price. */
export function catchUpReport(plan: Plan, now: number): CatchUpReport {
  const deadline = nextDeadline(plan, now)
  const outlook = (o: PlanOutlook): OutlookReport => ({
    missed: o.missed,
    finish: o.finish === null ? null : ymd(o.finish),
    deadline: deadline && { ...deadline, margin: o.deadlineMargin },
    peakWeek: o.peakWeek,
    overWeeks: o.overWeeks,
  })
  const { asIs, scenarios } = catchUpOptions(plan, now)
  const option = (scenario: CatchUpOption): CatchUpReportOption => ({
    id: scenario.id,
    what: WHAT[scenario.id],
    update: { changes: [{ type: 'events.move', moves: scenario.moves, ...(scenario.paced ? { paced: true } : {}) }] },
    moved: scenario.moves.length,
    unplaced: scenario.unplaced.flatMap((uid) => {
      const event = plan.events.find((e) => e.uid === uid)
      return event ? [{ uid, title: event.title, start: event.start }] : []
    }),
    outlook: outlook(scenario.outlook),
    buys: {
      missed: scenario.outlook.missed - asIs.missed,
      finishDays: days(asIs.finish, scenario.outlook.finish),
      marginDays: less(asIs.deadlineMargin, scenario.outlook.deadlineMargin),
      peakWeek: scenario.outlook.peakWeek - asIs.peakWeek,
      overWeeks: scenario.outlook.overWeeks - asIs.overWeeks,
    },
  })
  const margin = asIs.deadlineMargin
  return {
    today: ymd(now),
    asIs: { ...outlook(asIs), onTrack: asIs.missed === 0 && (margin === null || margin >= 0) && asIs.overWeeks === 0 },
    options: scenarios.map(option),
  }
}

const OUTLOOK: Record<string, Schema> = {
  missed: count('Open sessions that are already over'),
  finish: nullable(DAY),
  deadline: nullable(
    object({
      calendar: { type: 'string' },
      day: DAY,
      margin: nullable({ type: 'integer', description: 'Days to spare before the deadline; below 0 late' }),
    }),
  ),
  peakWeek: hours('Study hours of the heaviest week from this one on'),
  overWeeks: count('Weeks over the weekly budget'),
}

const delta = (description: string): Schema => ({ type: 'number', description })

/** `catchUpReport`, as `get_catch_up` and `GET /api/plan-catch-up` answer it. */
export const CATCH_UP_RESULT_SCHEMA: Schema = object({
  today: DAY,
  asIs: object({
    ...OUTLOOK,
    onTrack: { type: 'boolean', description: 'Nothing missed, the nearest deadline holds and no week is over budget' },
  }),
  options: list(
    object({
      id: { enum: ['push', 'squeeze', 'pace'] },
      what: text('What it does, in a sentence to read to the person'),
      update: MOVES_UPDATE,
      moved: count('Sessions it moves'),
      unplaced: list(object({ uid: { type: 'string' }, title: { type: 'string' }, start: { type: 'string' } })),
      outlook: object(OUTLOOK),
      buys: object({
        missed: delta('Missed sessions, against the plan as it stands'),
        finishDays: nullable(delta('Days the finish moves: below 0 sooner')),
        marginDays: nullable(delta('Days of margin before the nearest deadline gained, below 0 lost')),
        peakWeek: delta('Hours the heaviest week changes by'),
        overWeeks: delta('Weeks over budget, against the plan as it stands'),
      }),
    }),
    'The ways back in line; empty when the plan is on track',
  ),
})
