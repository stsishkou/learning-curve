import { parseChange, type PlanView } from '@lc/plan-domain'
import {
  failureMessage,
  parseChanges,
  parseChangesOver,
  parseCursor,
  parseCursorOver,
  parseRoadId,
  parseStepName,
  parseTidyRecipes,
  type PlanRevision,
  type TravelPreview,
} from '@lc/plan-service'
import { createServerFn } from '@tanstack/react-start'

import { actorOf } from './actor'
import { unwrap } from './respond'
import { services } from './services'

/** The plan with what the person may do with it, the events they changed, the trash and the history. */
export const getPlanView = createServerFn({ method: 'GET' }).handler(async (): Promise<PlanView> =>
  unwrap(await services.plans.view(actorOf())),
)

/** Moves whenever the plan on disk changes, whoever changed it; null on a read-only host. */
export const getPlanRevision = createServerFn({ method: 'GET' }).handler(async (): Promise<PlanRevision | null> =>
  unwrap(await services.plans.revision(actorOf())),
)

/** Stores one change as a step of the history; each connected calendar app is sent it in the background. */
export const savePlanChange = createServerFn({ method: 'POST' })
  .validator(parseChange)
  .handler(async ({ data }): Promise<PlanView> => unwrap(await services.plans.apply(actorOf(), [data])))

/** Stores the changes of an update in order, each a step of the history; none when one does not fit. */
export const savePlanChanges = createServerFn({ method: 'POST' })
  .validator(parseChanges)
  .handler(async ({ data }): Promise<PlanView> => unwrap(await services.plans.apply(actorOf(), data)))

/**
 * Stores the changes of a preview over the revision of the plan they were worked out on: `stale`, storing nothing,
 * when the plan was written since. A stale plan is an answer, not an error.
 */
export const savePlanChangesOver = createServerFn({ method: 'POST' })
  .validator(parseChangesOver)
  .handler(async ({ data }): Promise<'stored' | 'stale'> => {
    const saved = await services.plans.apply(actorOf(), data.changes, { over: data.over })
    if (saved.ok) return 'stored'
    if (saved.error.kind === 'stale') return 'stale'
    throw new Error(failureMessage(saved.error))
  })

/** Moves the plan to a point of the history: 0 is before the first change, the number of steps the latest. */
export const travelPlanHistory = createServerFn({ method: 'POST' })
  .validator(parseCursor)
  .handler(async ({ data }): Promise<PlanView> => unwrap(await services.plans.travel(actorOf(), data)))

/**
 * Moves the plan to a point of the history over the revision the move was previewed on: `stale`, storing nothing,
 * when the plan was written since.
 */
export const travelPlanHistoryOver = createServerFn({ method: 'POST' })
  .validator(parseCursorOver)
  .handler(async ({ data }): Promise<'stored' | 'stale'> => {
    const moved = await services.plans.travel(actorOf(), data.cursor, data.over)
    if (moved.ok) return 'stored'
    if (moved.error.kind === 'stale') return 'stale'
    throw new Error(failureMessage(moved.error))
  })

/**
 * What moving the plan to a point of the history would do: the plan there and how it differs from the plan now, with
 * the revision it was worked out on.
 */
export const previewPlanHistory = createServerFn({ method: 'GET' })
  .validator(parseCursor)
  .handler(async ({ data }): Promise<TravelPreview> => unwrap(await services.plans.historyPreview(actorOf(), data)))

/** Tidies the history by the recipes picked; the plan stays as it is, and what goes can be put back. */
export const tidyPlanHistory = createServerFn({ method: 'POST' })
  .validator(parseTidyRecipes)
  .handler(async ({ data }): Promise<PlanView> => unwrap(await services.plans.tidyHistory(actorOf(), data)))

/** Puts the steps of the last tidy back. */
export const putBackPlanHistory = createServerFn({ method: 'POST' }).handler(async (): Promise<PlanView> =>
  unwrap(await services.plans.putBackHistory(actorOf())),
)

/** Names a step of the history a kept point, or takes its name off. */
export const namePlanHistoryStep = createServerFn({ method: 'POST' })
  .validator(parseStepName)
  .handler(async ({ data }): Promise<PlanView> =>
    unwrap(await services.plans.nameHistoryStep(actorOf(), data.index, data.name)),
  )

/** Folds the applied steps after a point of the history into the current one. */
export const foldPlanHistory = createServerFn({ method: 'POST' })
  .validator(parseCursor)
  .handler(async ({ data }): Promise<PlanView> => unwrap(await services.plans.foldHistory(actorOf(), data)))

/** Forgets a road not taken. */
export const forgetPlanRoad = createServerFn({ method: 'POST' })
  .validator(parseRoadId)
  .handler(async ({ data }): Promise<PlanView> => unwrap(await services.plans.forgetRoad(actorOf(), data)))
