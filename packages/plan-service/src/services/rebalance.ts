import { toMinsk, type Plan } from '@lc/plan-domain'
import { planRebalance, rebalanceOptions, type RebalanceAnswer, type RebalanceRequest } from '@lc/plan-domain/rebalance'

import type { Actor } from '../actor'
import type { PlanFailure } from '../failure'
import type { PlanPorts } from '../ports'
import { newestOnly } from '../queue'
import { ok, type Result } from '../result'
import { placeOf } from './place'
import { takenFrom } from './taken'

/**
 * Re-balances one calendar of the plan in view, or several in one room, around the busy time of its owner's own calendar
 * and of the account calendars the owner shows beside the plan.
 */
export interface RebalanceService {
  /**
   * Works out where the sessions of `request.calendar` (and of `request.also`) would go; nothing is stored, so a reader may ask too, and the
   * dialog applies the moves as an ordinary change. One request at a time: a solve takes the server's thread. A
   * request still waiting when a newer one comes is dropped and rejects with `Superseded`, since the dialog keeps
   * only the newest answer. Answers `signed-out` or `not-found` as the plan's own reads do.
   *
   * With `withOptions` the answer also lists the ways to get more from the re-balance (weeks over the budget, weekend
   * days, longer days), each solved: several solves instead of one.
   */
  readonly rebalance: (
    actor: Actor,
    plan: Plan,
    request: RebalanceRequest,
    withOptions?: boolean,
  ) => Promise<Result<RebalanceAnswer, PlanFailure>>
}

/** The re-balance service over `ports`. */
export function createRebalanceService(ports: PlanPorts): RebalanceService {
  const queue = newestOnly()

  return {
    rebalance: (actor, plan, request, withOptions = false) => {
      const now = toMinsk(ports.clock.now())
      return queue(async (): Promise<Result<RebalanceAnswer, PlanFailure>> => {
        const place = await placeOf(ports, actor)
        if (!place.ok) return place
        const busy = await takenFrom(ports, place.value, request.from)
        const result = await planRebalance(plan, request, now, busy, ports.solve)
        if (!withOptions) return ok(result)
        return ok({ ...result, options: await rebalanceOptions(plan, request, result.report, now, busy, ports.solve) })
      })
    },
  }
}
