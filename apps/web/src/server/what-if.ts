import { parseWhatIf, parseWhatIfKeep, type WhatIfAnswer } from '@lc/plan-service'
import { createServerFn } from '@tanstack/react-start'

import { actorOf } from './actor'
import { storedOrStale, unwrap } from './respond'
import { services } from './services'

/** Works a what-if out over the plan in view: its finishes now and then and the plan it gives. Stores nothing. */
export const exploreWhatIf = createServerFn({ method: 'POST' })
  .validator(parseWhatIf)
  .handler(async ({ data }): Promise<WhatIfAnswer> => unwrap(await services.whatIf.explore(actorOf(), data)))

/**
 * Keeps a what-if as one named step of the history, over the revision it was worked out on: `stale`, storing nothing,
 * when the plan was written since.
 */
export const keepWhatIf = createServerFn({ method: 'POST' })
  .validator(parseWhatIfKeep)
  .handler(async ({ data }): Promise<'stored' | 'stale'> =>
    storedOrStale(await services.whatIf.keep(actorOf(), data.levers, data.name, data.over)),
  )
