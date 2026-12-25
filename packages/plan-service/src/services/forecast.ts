import { finishOdds, type FinishOdds } from '@lc/plan-domain/insights'

import type { Actor } from '../actor'
import type { PlanFailure } from '../failure'
import { ok, type Result } from '../result'
import type { PlanService } from './plans'

/** The chance of finishing each deadline, over the plan in view. */
export interface ForecastService {
  /**
   * The chance of finishing by its deadline for each course that has one, and the cheapest change that takes a course
   * below 90 % to it (`finishOdds`). `now` is Minsk wall-clock ms; `calendar` keeps one course. Nothing is stored, so
   * a reader may ask too. Answers `signed-out` or `not-found` as the plan's own reads do.
   */
  readonly odds: (actor: Actor, now: number, calendar?: string) => Promise<Result<FinishOdds[], PlanFailure>>
}

/** The forecast service over the plan service. */
export function createForecastService(plans: PlanService): ForecastService {
  return {
    async odds(actor, now, calendar) {
      const read = await plans.read(actor)
      return read.ok ? ok(finishOdds(read.value, now, { calendar })) : read
    },
  }
}
