import { isCalendarProvider } from '@lc/plan-domain'
import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { publicUrl } from '#/server/public-url'
import { services } from '#/server/services'

/**
 * GET /api/<provider>/callback — where a calendar app's sign-in comes back, for any of its accounts; the planner then
 * opens the connection it reached and says how it went. Only a connection id and a code from a closed list travel in
 * the address: the app's own words, when it gave any, stay on the server.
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
        const [connection, ended] = finished.ok
          ? [finished.value.connection, 'connected']
          : [finished.error.connection, finished.error.failure]
        return Response.redirect(publicUrl(`/?link=${connection}&signin=${ended}`, request), 302)
      },
    },
  },
})
