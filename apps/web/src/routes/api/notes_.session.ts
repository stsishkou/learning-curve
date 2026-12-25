import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { respond } from '#/server/respond'
import { services } from '#/server/services'

/**
 * GET /api/notes/session?uid=… — the note of the session `uid` belongs to, from any of its sittings:
 * `{ key, title, note }`, `note` null while nothing is written; 404 when `uid` is no session.
 */
export const Route = createFileRoute('/api/notes_/session')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const uid = new URL(request.url).searchParams.get('uid') ?? ''
        return respond(await services.notes.session(actorOf(), uid), (view) =>
          Response.json(view, { headers: { 'Cache-Control': 'no-store' } }),
        )
      },
    },
  },
})
