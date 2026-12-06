import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { failed, respond } from '#/server/respond'
import { tagOf } from '#/server/revision-tag'
import { services } from '#/server/services'

/**
 * GET /api/plan — the plan database as JSON. Where the plan can be written its `ETag` is the plan's revision, which
 * `If-None-Match` answers 304 to and `POST /api/plan-update` takes as `If-Match`.
 */
export const Route = createFileRoute('/api/plan')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const actor = actorOf()
        // Read before the plan: a write in between leaves the older tag, which an apply that sends it is refused on.
        const revision = await services.plans.revision(actor)
        if (!revision.ok) return failed(revision.error)
        const tag = revision.value === null ? null : tagOf(revision.value)
        const headers: Record<string, string> = { 'Cache-Control': 'no-store', ...(tag ? { ETag: tag } : {}) }
        if (tag && request.headers.get('If-None-Match') === tag) return new Response(null, { status: 304, headers })
        return respond(await services.plans.read(actor), (plan) => Response.json(plan, { headers }))
      },
    },
  },
})
