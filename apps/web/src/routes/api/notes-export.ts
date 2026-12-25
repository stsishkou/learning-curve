import { createFileRoute } from '@tanstack/react-router'
import JSZip from 'jszip'

import { actorOf } from '#/server/actor'
import { failed } from '#/server/respond'
import { services } from '#/server/services'

/**
 * GET /api/notes-export — every note as a Markdown file with front matter, a folder per course, in one archive that
 * Obsidian or any Markdown app opens as it is.
 */
export const Route = createFileRoute('/api/notes-export')({
  server: {
    handlers: {
      GET: async () => {
        const files = await services.notes.exportFiles(actorOf())
        if (!files.ok) return failed(files.error)
        const zip = new JSZip()
        for (const file of files.value) zip.file(file.path, file.text)
        const body = await zip.generateAsync({ type: 'arraybuffer' })
        const day = new Date().toISOString().slice(0, 10)
        return new Response(body, {
          headers: {
            'Content-Type': 'application/zip',
            'Content-Disposition': `attachment; filename="session-notes-${day}.zip"`,
          },
        })
      },
    },
  },
})
