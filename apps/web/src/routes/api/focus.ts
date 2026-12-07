import { parseFocusCommand, type FocusCommand } from '@lc/plan-domain/focus'
import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { failed, respond, statusOf } from '#/server/respond'
import { services } from '#/server/services'

/** The service's own words for a conflict are about the plan */
const MOVED = 'The stopwatch was changed elsewhere meanwhile'

const unreadable = (err: unknown) =>
  Response.json({ ok: false, problem: { message: err instanceof Error ? err.message : String(err) } }, { status: 422 })

/**
 * GET /api/focus — the shared stopwatch and today's queue, everything a screen draws (`FOCUS_SNAPSHOT_SCHEMA`).
 * POST /api/focus — one press (`FOCUS_COMMAND_SCHEMA`); answers `{ ok: true, snapshot, finished?, confirm? }`,
 * 409 with the current `snapshot` when the stopwatch moved since the revision the press names, 422 when it cannot
 * be read, 403 for a caller who may not command.
 */
export const Route = createFileRoute('/api/focus')({
  server: {
    handlers: {
      GET: async () =>
        respond(await services.focus.view(actorOf()), (snapshot) =>
          Response.json(snapshot, { headers: { 'Cache-Control': 'no-store' } }),
        ),
      POST: async ({ request }) => {
        let command: FocusCommand
        try {
          command = parseFocusCommand(JSON.parse(await request.text()))
        } catch (err) {
          return unreadable(err)
        }
        const actor = actorOf()
        const reply = await services.focus.command(actor, command)
        if (reply.ok) return Response.json({ ok: true, ...reply.value })
        if (reply.error.kind !== 'conflict') return failed(reply.error)
        // The screen that lost shows what won without asking again.
        const current = await services.focus.view(actor)
        if (!current.ok) return failed(current.error)
        return Response.json(
          { ok: false, problem: { message: MOVED }, snapshot: current.value },
          { status: statusOf(reply.error) },
        )
      },
    },
  },
})
