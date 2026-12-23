import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

import { parseUserId } from '@lc/plan-domain'
import { parseShares } from '@lc/plan-domain/ics'
import type { ShareStore } from '@lc/plan-service'

import { readObject, writeJsonAtomic } from './files'

/**
 * Everyone's shared addresses in one `shares.json`, by owner: an address is looked up by its secret before anybody
 * knows whose it is. Never committed, since the secrets are in it.
 *
 * Beyond the port: the file is readable by the host's own user only (mode 0600) and is replaced by a rename. It is
 * read and written in one turn of this process, which is the only writer. A file that cannot be read shares nothing.
 */
export function createFsShares(dir: string): ShareStore {
  const file = join(dir, 'shares.json')
  const stored = (): Record<string, unknown> => {
    try {
      return readObject(file)
    } catch {
      return {}
    }
  }
  return {
    list: (owner) => Promise.resolve(parseShares(stored()[owner])),
    find: (key) => {
      for (const [owner, shares] of Object.entries(stored())) {
        const share = parseShares(shares).find((one) => one.key === key)
        if (share) return Promise.resolve({ owner: parseUserId(owner), share })
      }
      return Promise.resolve(null)
    },
    change: (owner, change) => {
      const all = stored()
      const next = change(parseShares(all[owner]))
      mkdirSync(dir, { recursive: true })
      writeJsonAtomic(file, { ...all, [owner]: next }, 0o600)
      return Promise.resolve(next)
    },
  }
}
