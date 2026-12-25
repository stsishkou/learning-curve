import { historyMove, historyReport, historyStepTarget } from '@lc/plan-domain/protocol'
import { parseHistoryQuery, parseHistoryTravel } from '@lc/plan-service'
import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { failed, respond, unreadable } from '#/server/respond'
import { services } from '#/server/services'

/**
 * GET /api/plan-history — the changes stored in the plan, oldest first, and `cursor`, how many are applied. Each step
 * names its `source` when it was not made in the planner: a calendar app, or `assistant`. `?since=<ISO instant>`
 * keeps the steps made after it, `?last=<n>` the newest n (20 by default), `?changes=1` gives each change in full.
 *
 * POST /api/plan-history — `{ "to": <step>, "revision": <revision read> }` moves the plan to a step of its history,
 * as undo and redo do: 0 is before the first change. 412 when the plan was written since `revision` was read, 422 for
 * a step the history does not hold. Answers the steps it moved over and what that did to the plan's events.
 */
export const Route = createFileRoute('/api/plan-history')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const view = await services.plans.view(actorOf())
        if (!view.ok) return failed(view.error)
        try {
          const query = parseHistoryQuery(Object.fromEntries(new URL(request.url).searchParams))
          return Response.json(historyReport(view.value.history, view.value.revision ?? null, query), {
            headers: { 'Cache-Control': 'no-store' },
          })
        } catch (err) {
          return unreadable(err)
        }
      },
      POST: async ({ request }) => {
        let move: { to: number; over: string }
        try {
          move = parseHistoryTravel(await request.json())
        } catch (err) {
          return unreadable(err)
        }
        const actor = actorOf()
        const was = await services.plans.view(actor)
        if (!was.ok) return failed(was.error)
        try {
          historyStepTarget(was.value.history, move.to - was.value.history.cursor)
        } catch (err) {
          return unreadable(err)
        }
        return respond(await services.plans.travel(actor, move.to, move.over), (view) =>
          Response.json(
            historyMove(was.value.plan, view.plan, view.history, view.revision ?? null, was.value.history.cursor),
          ),
        )
      },
    },
  },
})
