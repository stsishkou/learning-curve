import { rebalanceReply, type RebalanceRequest } from '@lc/plan-domain/rebalance'
import { parseRebalanceArgs } from '@lc/plan-service'
import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { failed, respond, unreadable } from '#/server/respond'
import { services } from '#/server/services'

/**
 * POST /api/plan-rebalance — works out new days and times for the sessions of one calendar, as the
 * `rebalance_calendar` tool does and from the same arguments as JSON: `calendar`, `from`, `mode` ("rhythm" with
 * `perDay`, or "deadline" with an optional `deadline`), `overBudget`, `hoursFrom`, `hoursTo`, `days`, `keepOutside`,
 * and `options: true` for the ways to finish sooner. Nothing is stored: the answer's `update`, null when nothing
 * moves, goes to `/api/plan-update`; `gain` says what it buys. 422 for a request the plan cannot take.
 */
export const Route = createFileRoute('/api/plan-rebalance')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const actor = actorOf()
        const plan = await services.plans.read(actor)
        if (!plan.ok) return failed(plan.error)
        let args: unknown
        let asked: RebalanceRequest
        try {
          args = await request.json()
          asked = parseRebalanceArgs(args, plan.value)
        } catch (err) {
          return unreadable(err)
        }
        const options = typeof args === 'object' && args !== null && 'options' in args && args.options === true
        return respond(await services.rebalance.rebalance(actor, plan.value, asked, options), (answer) =>
          Response.json(rebalanceReply(answer, asked.calendar)),
        )
      },
    },
  },
})
