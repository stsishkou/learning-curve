import { DAY, parseLocal } from '../core/dates'
import type { RebalanceReport } from './types'

const EPSILON = 1e-6

/**
 * What a re-balance buys against the plan as it stands. `nothing`: no session moves. `none`: sessions would move, yet
 * the course ends the same day, no week gets lighter, nothing stops being late and no moved session had anything
 * wrong with its slot, so they would move only to even out the pace. `change`: anything else, better or worse.
 */
export interface RebalanceGain {
  kind: 'nothing' | 'none' | 'change'
  /** Days the finish moves by: below 0 sooner, above 0 later; null when either finish is not known */
  days: number | null
  /** Hours the heaviest week changes by: below 0 lighter */
  peak: number
}

/** The gain of the re-balance `report` describes. */
export function gainOf(report: RebalanceReport): RebalanceGain {
  const { finish, finishBefore } = report
  const days =
    finish === null || finishBefore === null
      ? null
      : Math.round((parseLocal(`${finish}T00:00`) - parseLocal(`${finishBefore}T00:00`)) / DAY)
  const peak = report.peakWeek - report.peakWeekBefore
  const fits = report.unplaced === 0
  const same =
    days === 0 &&
    peak > -EPSILON &&
    report.late >= report.lateBefore &&
    Object.values(report.causes).every((cause) => cause === 'pace')
  const kind = fits && report.moved === 0 ? 'nothing' : fits && same ? 'none' : 'change'
  return { kind, days, peak: Math.abs(peak) < EPSILON ? 0 : peak }
}
