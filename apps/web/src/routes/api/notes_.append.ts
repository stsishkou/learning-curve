import { parseNoteAppend, type NoteAppend } from '@lc/plan-domain/notes'
import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { respond } from '#/server/respond'
import { services } from '#/server/services'

const unreadable = (err: unknown) =>
  Response.json({ ok: false, problem: { message: err instanceof Error ? err.message : String(err) } }, { status: 422 })

/**
 * POST /api/notes/append — one line for a session's note, `{ uid, section, text, title?, locale? }`, from any sitting
 * of it; the server adds it to the note as stored. Answers `{ ok: true, note }`; 404 when `uid` is no session, 422
 * when the line cannot be read, 403 for a caller who may not write.
 */
export const Route = createFileRoute('/api/notes_/append')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let line: NoteAppend
        try {
          line = parseNoteAppend(JSON.parse(await request.text()))
        } catch (err) {
          return unreadable(err)
        }
        const { uid, section, text, title, locale } = line
        return respond(await services.notes.append(actorOf(), uid, section, text, { title, locale }), (note) =>
          Response.json({ ok: true, note }),
        )
      },
    },
  },
})
