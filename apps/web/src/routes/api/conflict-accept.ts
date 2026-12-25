import { parseOfferId } from '@lc/plan-service'
import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { respond } from '#/server/respond'
import { services } from '#/server/services'

/**
 * POST /api/conflict-accept — `{ offer }`, the one-time id a notification of a conflict holds. The session moves to
 * the place the notification offered only if it is still where it was and that place is still the one offered.
 * Answers `{ ok: true, moved: false }` when it did not move, or `{ ok: true, moved: true, title, s, e }`, `s` and `e`
 * the new place in Minsk wall-clock ms; 422 when the body is not an offer.
 */
export const Route = createFileRoute('/api/conflict-accept')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let offer: string
        try {
          offer = parseOfferId(JSON.parse(await request.text()))
        } catch (err) {
          return Response.json(
            { ok: false, problem: { message: err instanceof Error ? err.message : String(err) } },
            { status: 422 },
          )
        }
        return respond(await services.conflicts.accept(actorOf(), offer), (accepted) =>
          Response.json({ ok: true, ...accepted }),
        )
      },
    },
  },
})
