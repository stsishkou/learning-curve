import { toMinsk, ymd } from '@lc/plan-domain'
import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { BACKUP_MAX_BYTES, inputOf, zipOf } from '#/server/backup-zip'
import { failed, respond } from '#/server/respond'
import { services } from '#/server/services'

const unreadable = (message: string) => Response.json({ ok: false, problem: { message } }, { status: 422 })

/**
 * GET /api/backup — everything a person would need to move or recover their data (plan, edits, history, notes, plan
 * files, stopwatch) in one zip with a manifest; never a calendar sign-in or an address given to others.
 *
 * POST /api/backup — a zip from GET, as the body. Without `?apply=1` it changes nothing and answers what restoring it
 * would do to each file, `{ ok: true, preview }`; with it, it leaves the data exactly as the zip held it, whole or not
 * at all, and answers the same.
 */
export const Route = createFileRoute('/api/backup')({
  server: {
    handlers: {
      GET: async () => {
        const exported = await services.backup.export(actorOf())
        if (!exported.ok) return failed(exported.error)
        const body = await zipOf(exported.value)
        const day = ymd(toMinsk(Date.parse(exported.value.manifest.created)))
        return new Response(body, {
          headers: {
            'Content-Type': 'application/zip',
            'Content-Disposition': `attachment; filename="learning-curve-backup-${day}.zip"`,
            'Cache-Control': 'no-store',
          },
        })
      },
      POST: async ({ request }) => {
        const declared = Number(request.headers.get('content-length') ?? 0)
        if (declared > BACKUP_MAX_BYTES) return unreadable('The file is too large for a backup')
        const input = await inputOf(await request.arrayBuffer())
        if (typeof input === 'string') return unreadable(input)
        const apply = new URL(request.url).searchParams.get('apply') === '1'
        const actor = actorOf()
        const result = apply ? await services.backup.restore(actor, input) : await services.backup.preview(actor, input)
        return respond(result, (preview) => Response.json({ ok: true, preview }))
      },
    },
  },
})
