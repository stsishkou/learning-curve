import { parseUserId, type UserId } from '@lc/plan-domain'
import { describe, expect, test } from 'vitest'

import type { BackupStore } from '../../ports'

const stranger = parseUserId('stranger')

/**
 * The promises every `BackupStore` keeps, as a Vitest suite. An adapter's tests call it with a `make` that builds a
 * fresh, empty, writable store and the `owner` the suite writes for.
 */
export function describeBackupStore(name: string, make: () => Promise<{ store: BackupStore; owner: UserId }>): void {
  describe(name, () => {
    test('replace leaves exactly the files it is given, and read gives them back', async () => {
      const { store, owner } = await make()
      expect(await store.read(owner)).toEqual({})
      await store.replace(owner, { 'edits.json': '{"a":1}', 'notes.json': '[]', 'library/one.json': '{}' })
      expect(await store.read(owner)).toEqual({ 'edits.json': '{"a":1}', 'notes.json': '[]', 'library/one.json': '{}' })
      await store.replace(owner, { 'edits.json': '{"a":2}' })
      expect(await store.read(owner)).toEqual({ 'edits.json': '{"a":2}' })
      expect(await store.read(stranger)).toEqual({})
    })

    test('a name that is none of a backup’s rejects and leaves every file as it was', async () => {
      const { store, owner } = await make()
      await store.replace(owner, { 'edits.json': '{}' })
      for (const bad of ['local.json', '../edits.json', 'library/../local.json', 'library/UPPER.json']) {
        await expect(store.replace(owner, { 'notes.json': '[]', [bad]: '{}' })).rejects.toThrow()
      }
      expect(await store.read(owner)).toEqual({ 'edits.json': '{}' })
    })
  })
}
