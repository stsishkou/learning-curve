import { parseNoteSave, type NoteSave } from '@lc/plan-domain/notes'
import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { failed, respond, statusOf } from '#/server/respond'
import { services } from '#/server/services'

const MOVED = 'The note was changed elsewhere meanwhile'

const unreadable = (err: unknown) =>
  Response.json({ ok: false, problem: { message: err instanceof Error ? err.message : String(err) } }, { status: 422 })

/**
 * GET /api/notes — every note of the plan's owner and whether the caller may change them: `{ notes, canWrite }`.
 * PUT /api/notes — a whole note, `{ key, markdown, revision }`; answers `{ ok: true, note }` (null once blank text
 * took it away), 409 with the stored `note` when it moved since `revision`, 422 when it cannot be read, 403 for a
 * caller who may not write.
 */
export const Route = createFileRoute('/api/notes')({
  server: {
    handlers: {
      GET: async () =>
        respond(await services.notes.list(actorOf()), (view) =>
          Response.json(view, { headers: { 'Cache-Control': 'no-store' } }),
        ),
      PUT: async ({ request }) => {
        let save: NoteSave
        try {
          save = parseNoteSave(JSON.parse(await request.text()))
        } catch (err) {
          return unreadable(err)
        }
        const actor = actorOf()
        const saved = await services.notes.save(actor, save.key, save.markdown, save.revision)
        if (saved.ok) return Response.json({ ok: true, note: saved.value })
        if (saved.error.kind !== 'conflict') return failed(saved.error)
        // The screen that lost shows what won.
        const current = await services.notes.get(actor, save.key)
        if (!current.ok) return failed(current.error)
        return Response.json(
          { ok: false, problem: { message: MOVED }, note: current.value },
          { status: statusOf(saved.error) },
        )
      },
    },
  },
})
