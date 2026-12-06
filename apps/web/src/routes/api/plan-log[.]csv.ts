import { nowMinsk } from '@lc/plan-domain'
import { sessionLog, sessionLogCsv } from '@lc/plan-domain/insights'
import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { respond } from '#/server/respond'
import { services } from '#/server/services'

/**
 * GET /api/plan-log.csv — every session as a CSV row, in time order: its day and start, course, title, kind, planned
 * and logged minutes, whether the stopwatch measured them, and its status (done, skipped, missed or planned).
 */
export const Route = createFileRoute('/api/plan-log.csv')({
  server: {
    handlers: {
      GET: async () =>
        respond(await services.plans.read(actorOf()), (plan) => {
          const now = nowMinsk()
          return new Response(sessionLogCsv(sessionLog(plan, now)), {
            headers: {
              'Content-Type': 'text/csv; charset=utf-8',
              'Content-Disposition': `attachment; filename="study-log-${new Date(now).toISOString().slice(0, 10)}.csv"`,
              'Cache-Control': 'no-store',
            },
          })
        }),
    },
  },
})
