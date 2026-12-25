import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

import { parseConflictState } from '@lc/plan-domain/insights'
import type { ConflictStore } from '@lc/plan-service'

import { readObject, writeJsonAtomic } from './files'

/**
 * Everyone's conflict answers and offers in one `conflicts.json`, by owner. Never committed: an offer's id is a
 * capability that moves a session.
 *
 * Beyond the port: the file is readable by the host's own user only (mode 0600) and is replaced by a rename. It is
 * read and written in one turn of this process, which is the only writer. A file that cannot be read holds nothing.
 */
export function createFsConflicts(dir: string): ConflictStore {
  const file = join(dir, 'conflicts.json')
  const stored = (): Record<string, unknown> => {
    try {
      return readObject(file)
    } catch {
      return {}
    }
  }
  return {
    read: (owner) => Promise.resolve(parseConflictState(stored()[owner])),
    change: (owner, change) => {
      const all = stored()
      const next = change(parseConflictState(all[owner]))
      mkdirSync(dir, { recursive: true })
      writeJsonAtomic(file, { ...all, [owner]: next }, 0o600)
      return Promise.resolve(next)
    },
  }
}
