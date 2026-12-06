import { nowMinsk } from '@lc/plan-domain'
import { quickUpdate, reportPreview, updateOutcome, type QuickUpdate } from '@lc/plan-domain/protocol'
import { parseQuickLine } from '@lc/plan-service'
import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { failed, respond, unreadable } from '#/server/respond'
import { services } from '#/server/services'

/**
 * POST /api/plan-quick — adds the event one typed line describes, as the command palette reads it: "Dentist tomorrow
 * 14:00 30 min" (Russian, English or Spanish words). The body is the line as plain text, or JSON
 * `{ "text", "calendar" }`; without a calendar it goes into the person's own. With `?dry=1` it only reports what it
 * would add, and `event`, how the line was read. 422 when the line has no title or no time.
 */
export const Route = createFileRoute('/api/plan-quick')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const dry = new URL(request.url).searchParams.has('dry')
        const actor = actorOf()
        const before = await services.plans.read(actor)
        if (!before.ok) return failed(before.error)
        let quick: QuickUpdate
        try {
          const line = parseQuickLine(await request.text(), request.headers.get('Content-Type'))
          quick = quickUpdate(before.value, line.text, nowMinsk(), line.calendar)
        } catch (err) {
          return unreadable(err)
        }
        const { event, changes } = quick
        const preview = await services.plans.preview(actor, changes)
        if (!preview.ok) return failed(preview.error)
        const report = { ...reportPreview(preview.value), revision: preview.value.revision, event }
        if (!report.ok) return Response.json(report, { status: 422 })
        if (dry) return Response.json(report)
        // The person typed the line, so the step is theirs, held to the plan the preview read.
        return respond(await services.plans.apply(actor, changes, { revision: preview.value.revision }), (view) =>
          Response.json({ ...reportPreview(updateOutcome(before.value, view.plan)), applied: 1, event }),
        )
      },
    },
  },
})
