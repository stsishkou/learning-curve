import type { PlanShare } from '@lc/plan-domain/ics'
import { parseShareId, parseShareInput } from '@lc/plan-service'
import { createServerFn } from '@tanstack/react-start'

import { actorOf } from './actor'
import { unwrap } from './respond'
import { services } from './services'

/** The addresses of the calendar given to others, secrets included: for the plan's owner alone. */
export const getShares = createServerFn({ method: 'GET' }).handler(async (): Promise<PlanShare[]> =>
  unwrap(await services.shares.list(actorOf())),
)

/** Adds an address, or changes what one shows. */
export const saveShare = createServerFn({ method: 'POST' })
  .validator(parseShareInput)
  .handler(async ({ data }): Promise<PlanShare[]> => unwrap(await services.shares.save(actorOf(), data)))

/** Gives an address a new secret; the old one opens nothing from then on. */
export const renewShare = createServerFn({ method: 'POST' })
  .validator(parseShareId)
  .handler(async ({ data }): Promise<PlanShare[]> => unwrap(await services.shares.renew(actorOf(), data)))

export const removeShare = createServerFn({ method: 'POST' })
  .validator(parseShareId)
  .handler(async ({ data }): Promise<PlanShare[]> => unwrap(await services.shares.remove(actorOf(), data)))
