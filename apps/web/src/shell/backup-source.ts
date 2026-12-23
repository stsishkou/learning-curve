import { isBackupPreview, type BackupPreview } from '@lc/plan-domain'
import type { PlannerBackupSource } from '@lc/planner'

/** The reason a route gave for refusing, as `{ ok: false, problem: { message } }`. */
function reasonOf(body: unknown, status: number): string {
  if (typeof body === 'object' && body !== null && 'problem' in body) {
    const { problem } = body
    if (
      typeof problem === 'object' &&
      problem !== null &&
      'message' in problem &&
      typeof problem.message === 'string'
    ) {
      return problem.message
    }
  }
  return `The server answered ${status}`
}

/** Sends `file` to `/api/backup`: with an empty `query` it only reads it, with `?apply=1` it restores it. */
async function send(file: File, query: string): Promise<BackupPreview> {
  const response = await fetch(`/api/backup${query}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/zip' },
    body: file,
  })
  const body: unknown = await response.json().catch(() => null)
  if (response.ok && typeof body === 'object' && body !== null && 'preview' in body && isBackupPreview(body.preview)) {
    return body.preview
  }
  throw new Error(reasonOf(body, response.status))
}

/** The person's data as a file, over `/api/backup`. */
export const BACKUP: PlannerBackupSource = {
  downloadUrl: '/api/backup',
  preview: (file) => send(file, ''),
  restore: (file) => send(file, '?apply=1'),
  reload: () => window.location.reload(),
}
