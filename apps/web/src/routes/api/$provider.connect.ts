import { isCalendarProvider, isConnectionId } from '@lc/plan-domain'
import { failureMessage } from '@lc/plan-service'
import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { publicUrl } from '#/server/public-url'
import { statusOf } from '#/server/respond'
import { services } from '#/server/services'

/**
 * GET /api/<provider>/connect[?connection=<id>][&read=1] — sends the browser to the calendar app's sign-in, for that
 * connection or, without one, for an account not connected yet; `read=1` asks to read the account's own calendars
 * too. It comes back to `/api/<provider>/callback` on the
 * address the planner was opened at: the redirect URI the planner asks to register on the person's own client, one
 * for every account of the app.
 */
export const Route = createFileRoute('/api/$provider/connect')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const { provider } = params
        if (!isCalendarProvider(provider)) return new Response('Unknown calendar app', { status: 404 })
        const query = new URL(request.url).searchParams
        const asked = query.get('connection')
        const connection = isConnectionId(asked) ? asked : null
        const reads = query.get('read') === '1'
        const callback = publicUrl(`/api/${provider}/callback`, request)
        try {
          const address = await services.calendars.connectAddress(actorOf(), provider, callback, connection, reads)
          if (!address.ok) return new Response(failureMessage(address.error), { status: statusOf(address.error) })
          return Response.redirect(address.value, 302)
        } catch {
          // It rejects when no client is known for the app: the planner then says the sign-in failed.
          return Response.redirect(publicUrl(`/?link=${connection ?? provider}&signin=failed`, request), 302)
        }
      },
    },
  },
})
