import { toMinsk, ymd, type Plan, type PlanChange, type PlanView } from '@lc/plan-domain'
import {
  whatIfReport,
  whatIfScenario,
  type LeftOut,
  type WhatIfLever,
  type WhatIfReport,
} from '@lc/plan-domain/insights'

import type { Actor } from '../actor'
import type { PlanFailure } from '../failure'
import type { PlanPorts, PlanRevision } from '../ports'
import { fail, ok, type Result } from '../result'
import { openPlan } from './place'
import type { PlanService } from './plans'
import { takenFrom } from './taken'

/** A scenario worked out over the plan as it is, with nothing stored. */
export interface WhatIfAnswer {
  /** The finish and chance of each course now and then */
  readonly report: WhatIfReport
  /** The levers that could not be made of what the plan has, and why */
  readonly left: readonly LeftOut[]
  /** The changes that would make the scenario real, in order: what Keep stores */
  readonly changes: readonly PlanChange[]
  /** The plan the changes give, for the timeline to draw */
  readonly after: Plan
  /** The revision of the plan it was worked out on: Keep is made over it */
  readonly over: PlanRevision
}

/** What-if: levers over the plan, worked out and drawn before anything is kept. */
export interface WhatIfService {
  /**
   * Works out what the levers would do (`whatIfScenario`, `whatIfReport`), around the busy time of the owner's other
   * calendars as a re-balance is: nothing is stored, so a reader may ask too.
   * Answers `signed-out` or `not-found` as the plan's own reads do.
   */
  readonly explore: (actor: Actor, levers: readonly WhatIfLever[]) => Promise<Result<WhatIfAnswer, PlanFailure>>
  /**
   * Stores the scenario's changes as one step of the history, named `name`: they are stored in order, folded into one
   * step and the step is named a kept point. With `over`, a plan written since answers `stale`, storing nothing; a
   * scenario with nothing to store answers `invalid`. A name that cannot be kept (all twenty points have one) does not
   * undo the step.
   */
  readonly keep: (
    actor: Actor,
    levers: readonly WhatIfLever[],
    name: string,
    over?: PlanRevision,
  ) => Promise<Result<PlanView, PlanFailure>>
}

/** The what-if service over the ports and the plan service. */
export function createWhatIfService(ports: PlanPorts, plans: PlanService): WhatIfService {
  async function scenarioOf(actor: Actor, levers: readonly WhatIfLever[]) {
    const opened = await openPlan(ports, actor)
    if (!opened.ok) return opened
    const { plan, base, edits, revision } = opened.value.stored
    const now = toMinsk(ports.clock.now())
    const { id, owner } = opened.value.stored
    const busy = await takenFrom(ports, { id, owner, access: opened.value.access }, ymd(now))
    return ok({ plan, now, revision, scenario: whatIfScenario(plan, levers, now, { base, edits, busy }) })
  }

  return {
    explore: async (actor, levers) => {
      const worked = await scenarioOf(actor, levers)
      if (!worked.ok) return worked
      const { plan, now, revision, scenario } = worked.value
      return ok({
        report: whatIfReport(plan, scenario.after, levers, now),
        left: scenario.left,
        changes: scenario.changes,
        after: scenario.after,
        over: revision,
      })
    },

    keep: async (actor, levers, name, over) => {
      const worked = await scenarioOf(actor, levers)
      if (!worked.ok) return worked
      if (over !== undefined && worked.value.revision !== over) return fail({ kind: 'stale' })
      const { changes } = worked.value.scenario
      if (!changes.length) return fail({ kind: 'invalid', index: 0, message: 'The scenario changes nothing' })
      const stored = await plans.apply(actor, changes, { over: worked.value.revision })
      if (!stored.ok) return stored
      const first = stored.value.history.cursor - changes.length
      const folded = changes.length > 1 ? await plans.foldHistory(actor, first) : stored
      if (!folded.ok) return folded
      const named = await plans.nameHistoryStep(actor, folded.value.history.cursor - 1, name)
      return named.ok ? named : folded
    },
  }
}
