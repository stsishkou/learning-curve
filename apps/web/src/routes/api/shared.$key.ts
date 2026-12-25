import { shareWords } from '@lc/i18n/share-words'
import { sharedICS } from '@lc/plan-domain/ics'
import { createFileRoute } from '@tanstack/react-router'

import { icsResponse } from '#/server/ics-response'
import { failed } from '#/server/respond'
import { services } from '#/server/services'

/**
 * GET /api/shared/:key — the calendar behind an address given to somebody else, as `<key>.ics`. It asks for no
 * sign-in: the secret in the address is what opens it, and it serves only what its owner chose to show. The one
 * path a proxy may leave open to calendar apps.
 */
export const Route = createFileRoute('/api/shared/$key')({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const opened = await services.shares.open(params.key.replace(/\.ics$/, ''))
        if (!opened.ok) return failed(opened.error)
        const { plan, share, uids, revisions } = opened.value
        return icsResponse(request, sharedICS(plan, share, shareWords(share.locale), uids, revisions), {
          'X-Robots-Tag': 'noindex',
        })
      },
    },
  },
})
