import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { eventStream, sse } from '#/server/event-stream'
import { failed } from '#/server/respond'
import { services } from '#/server/services'

/**
 * GET /api/focus/events — server-sent events: a `focus` event holding the snapshot, at once and after every change
 * of the stopwatch or the plan, and a comment line as a heartbeat. The stream ends when the caller goes away.
 */
export const Route = createFileRoute('/api/focus_/events')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const actor = actorOf()
        const first = await services.focus.view(actor)
        if (!first.ok) return failed(first.error)
        return eventStream(request, sse('focus', first.value), async (send) => {
          const watching = await services.focus.watch(actor, (snapshot) => send(sse('focus', snapshot)))
          return watching.ok ? watching.value : null
        })
      },
    },
  },
})
