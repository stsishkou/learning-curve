import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { eventStream, sse } from '#/server/event-stream'
import { failed } from '#/server/respond'
import { services } from '#/server/services'

/**
 * GET /api/focus/events — server-sent events: a `focus` event holding the snapshot, at once and after every change
 * of the stopwatch or the plan, and a comment line as a heartbeat. The stream ends when the caller goes away.
 * `?as=timer` marks the caller as a timer by itself, as the menu-bar app is: while one listens, opening the planner
 * starts the stopwatch.
 */
export const Route = createFileRoute('/api/focus_/events')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const actor = actorOf()
        const first = await services.focus.view(actor)
        if (!first.ok) return failed(first.error)
        const timer = new URL(request.url).searchParams.get('as') === 'timer'
        return eventStream(request, sse('focus', first.value), async (send) => {
          const watching = await services.focus.watch(actor, (snapshot) => send(sse('focus', snapshot)), { timer })
          return watching.ok ? watching.value : null
        })
      },
    },
  },
})
