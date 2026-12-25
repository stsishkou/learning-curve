import { planWritten } from '@lc/plan-domain/protocol'
import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { eventStream, sse } from '#/server/event-stream'
import { failed } from '#/server/respond'
import { services } from '#/server/services'

/**
 * GET /api/plan/events — server-sent events: a `plan` event at once and after every write of the plan, here or by
 * the MCP server, holding its `revision` (the `ETag` of `GET /api/plan`), the history's `cursor` and `total`, and
 * `latest`, the change an undo would take back, with its `source`. A comment line is the heartbeat. Read the plan
 * again on an event whose revision is not the one you hold.
 */
export const Route = createFileRoute('/api/plan_/events')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const actor = actorOf()
        // Read before the view, and watched from: a write after it is told, even one made before the watch began.
        const revision = await services.plans.revision(actor)
        if (!revision.ok) return failed(revision.error)
        const view = await services.plans.view(actor)
        if (!view.ok) return failed(view.error)
        return eventStream(request, sse('plan', planWritten(revision.value, view.value.history)), async (send) => {
          const watching = await services.plans.watch(actor, (written) => send(sse('plan', written)), revision.value)
          return watching.ok ? watching.value : null
        })
      },
    },
  },
})
