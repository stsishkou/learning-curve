import { isCalendarProvider } from '@lc/plan-domain'
import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { publicUrl } from '#/server/public-url'
import { services } from '#/server/services'

/**
 * GET /api/<provider>/callback — where a calendar app's sign-in comes back; the planner then says how it went. Only a
 * code from a closed list travels in the address: the app's own words, when it gave any, stay on the server.
 */
export const Route = createFileRoute('/api/$provider/callback')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const { provider } = params
        if (!isCalendarProvider(provider)) return new Response('Unknown calendar app', { status: 404 })
        const query = new URL(request.url).searchParams
        const finished = await services.calendars.finishConnect(actorOf(), provider, {
          code: query.get('code'),
          state: query.get('state') ?? '',
          error: query.get('error'),
          description: query.get('error_description'),
        })
        const ended = finished.ok ? 'connected' : finished.error
        return Response.redirect(publicUrl(`/?link=${provider}&signin=${ended}`, request), 302)
      },
    },
  },
})
