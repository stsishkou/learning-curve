import type { FocusSnapshot } from '@lc/plan-domain/focus'
import { createServerFn } from '@tanstack/react-start'

import { actorOf } from './actor'
import { unwrap } from './respond'
import { services } from './services'

/** The shared stopwatch and today's queue as the Focus page first draws them; presses and changes go by `/api/focus`. */
export const getFocus = createServerFn({ method: 'GET' }).handler(async (): Promise<FocusSnapshot> =>
  unwrap(await services.focus.view(actorOf())),
)

/** The planner was opened in a tab or a window: the stopwatch starts while a timer such as the menu-bar app watches. */
export const arriveAtPlanner = createServerFn({ method: 'POST' }).handler(async (): Promise<void> => {
  unwrap(await services.focus.arrive(actorOf()))
})
