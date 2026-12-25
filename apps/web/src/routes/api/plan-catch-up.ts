import { nowMinsk } from '@lc/plan-domain'
import { catchUpReport } from '@lc/plan-domain/protocol'
import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { respond } from '#/server/respond'
import { services } from '#/server/services'

/**
 * GET /api/plan-catch-up — whether the plan is on track, then each way to bring it back in line as Catch-up offers
 * it: the update that does it (to send to `/api/plan-update`), the sessions it finds no room for, the outlook it
 * gives and how that differs from the plan as it stands. Nothing is stored.
 */
export const Route = createFileRoute('/api/plan-catch-up')({
  server: {
    handlers: {
      GET: async () =>
        respond(await services.plans.read(actorOf()), (plan) =>
          Response.json(catchUpReport(plan, nowMinsk()), { headers: { 'Cache-Control': 'no-store' } }),
        ),
    },
  },
})
