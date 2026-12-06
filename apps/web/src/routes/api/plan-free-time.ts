import type { FreeTimeQuery } from '@lc/plan-domain/protocol'
import { parseFreeTimeQuery } from '@lc/plan-service'
import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { respond } from '#/server/respond'
import { services } from '#/server/services'

const unreadable = (err: unknown) =>
  Response.json({ ok: false, problem: { message: err instanceof Error ? err.message : String(err) } }, { status: 422 })

/**
 * GET /api/plan-free-time — free times for a session, as the planner's Move finds them: `?minutes=<n>` for a new one,
 * or `?uid=<event>` to move an event, each time then with the update that moves it. `from` (a day), `days`, `count`
 * and `hour` narrow it. One time a day, in weeks the session keeps inside the budget; `sooner` passes it. 422 for a
 * query out of range or an event with no single time to move.
 */
export const Route = createFileRoute('/api/plan-free-time')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        let query: FreeTimeQuery
        try {
          query = parseFreeTimeQuery(Object.fromEntries(new URL(request.url).searchParams))
        } catch (err) {
          return unreadable(err)
        }
        return respond(await services.busy.freeTime(actorOf(), query), (report) =>
          Response.json(report, { headers: { 'Cache-Control': 'no-store' } }),
        )
      },
    },
  },
})
