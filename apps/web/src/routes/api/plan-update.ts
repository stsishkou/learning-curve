import { parseUpdate, reportPreview, updateOutcome, type PlanUpdate } from '@lc/plan-domain/protocol'
import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { failed, respond } from '#/server/respond'
import { revisionOf, tagOf } from '#/server/revision-tag'
import { services } from '#/server/services'

const unreadable = (err: unknown) =>
  Response.json({ ok: false, problem: { message: err instanceof Error ? err.message : String(err) } }, { status: 422 })

/**
 * POST /api/plan-update — takes an update (see `/api/plan-schema`) as JSON, or as the text of a chat answer that
 * holds one. With `?dry=1` it only reports what the update would do, and the plan's `revision` (also its `ETag`):
 * an update that carries it, in the body or as `If-Match`, is stored only on that plan, 409 once it changed.
 * Otherwise it stores it, all or nothing: 422 with the change at fault when it does not fit, 403 on a read-only host.
 * Its steps in the history are marked as an assistant's, which `/api/plan-history` can undo.
 */
export const Route = createFileRoute('/api/plan-update')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const dry = new URL(request.url).searchParams.has('dry')
        let update: PlanUpdate
        try {
          update = parseUpdate(await request.text())
        } catch (err) {
          return unreadable(err)
        }
        const { changes } = update
        const revision = update.revision ?? revisionOf(request.headers.get('If-Match'))
        const actor = actorOf()
        // The stored outcome is told against the plan as it was, as the preview is.
        const before = await services.plans.read(actor)
        if (!before.ok) return failed(before.error)
        const preview = await services.plans.preview(actor, changes)
        if (!preview.ok) return failed(preview.error)
        const report = { ...reportPreview(preview.value), revision: preview.value.revision }
        if (!report.ok) return Response.json(report, { status: 422 })
        if (dry) return Response.json(report, { headers: { ETag: tagOf(report.revision) } })
        return respond(await services.plans.apply(actor, changes, { source: 'assistant', revision }), (view) =>
          Response.json({ ...reportPreview(updateOutcome(before.value, view.plan)), applied: changes.length }),
        )
      },
    },
  },
})
