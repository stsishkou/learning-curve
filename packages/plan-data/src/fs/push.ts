import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

import { parsePushDevices } from '@lc/plan-domain'
import type { PushStore } from '@lc/plan-service'

import { readObject, writeJsonAtomic } from './files'

/**
 * Everyone's devices in one `push.json`, by owner. Never committed: the keys a push is encrypted for are in it.
 *
 * Beyond the port: the file is readable by the host's own user only (mode 0600) and is replaced by a rename. It is
 * read and written in one turn of this process, which is the only writer. A file that cannot be read holds nobody.
 */
export function createFsPush(dir: string): PushStore {
  const file = join(dir, 'push.json')
  const stored = (): Record<string, unknown> => {
    try {
      return readObject(file)
    } catch {
      return {}
    }
  }
  return {
    list: (owner) => Promise.resolve(parsePushDevices(stored()[owner])),
    change: (owner, change) => {
      const all = stored()
      const next = change(parsePushDevices(all[owner]))
      mkdirSync(dir, { recursive: true })
      writeJsonAtomic(file, { ...all, [owner]: next }, 0o600)
      return Promise.resolve(next)
    },
  }
}
