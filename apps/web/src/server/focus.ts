import type { FocusSnapshot } from '@lc/plan-domain/focus'
import { createServerFn } from '@tanstack/react-start'

import { actorOf } from './actor'
import { unwrap } from './respond'
import { services } from './services'

/** The shared stopwatch and today's queue as the Focus page first draws them; presses and changes go by `/api/focus`. */
export const getFocus = createServerFn({ method: 'GET' }).handler(async (): Promise<FocusSnapshot> =>
  unwrap(await services.focus.view(actorOf())),
)
