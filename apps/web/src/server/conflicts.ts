import type { ConflictOffer } from '@lc/plan-domain/insights'
import { parseConflictKey } from '@lc/plan-service'
import { createServerFn } from '@tanstack/react-start'

import { actorOf } from './actor'
import { unwrap } from './respond'
import { services } from './services'

/** The open sessions an event of the owner's other calendars sits on, with the places they could go. */
export const getConflicts = createServerFn({ method: 'GET' }).handler(async (): Promise<readonly ConflictOffer[]> =>
  unwrap(await services.conflicts.offers(actorOf(), { feed: true })),
)

/** Keeps the answer for one pair: it is not offered or told again. */
export const keepConflict = createServerFn({ method: 'POST' })
  .validator(parseConflictKey)
  .handler(async ({ data }): Promise<void> => unwrap(await services.conflicts.keep(actorOf(), data)))
