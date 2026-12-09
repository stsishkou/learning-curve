import { parseNotesImport } from '@lc/plan-domain/notes'
import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { respond } from '#/server/respond'
import { services } from '#/server/services'

const unreadable = (err: unknown) =>
  Response.json({ ok: false, problem: { message: err instanceof Error ? err.message : String(err) } }, { status: 422 })

/**
 * POST /api/notes-import — Markdown files, `{ files: [{ name, text }], apply?: true }`. Without `apply` it changes
 * nothing and answers what it would do with each file, `{ ok: true, rows }`; with it, it stores each new or changed
 * one as the note of the session its `uid` names.
 */
export const Route = createFileRoute('/api/notes-import')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: ReturnType<typeof parseNotesImport>
        try {
          body = parseNotesImport(JSON.parse(await request.text()))
        } catch (err) {
          return unreadable(err)
        }
        const { files, apply } = body
        const actor = actorOf()
        const rows = apply
          ? await services.notes.applyImport(actor, files)
          : await services.notes.previewImport(actor, files)
        return respond(rows, (value) => Response.json({ ok: true, rows: value }))
      },
    },
  },
})
