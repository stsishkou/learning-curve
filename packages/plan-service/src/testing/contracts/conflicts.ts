import { parseUserId, type UserId } from '@lc/plan-domain'
import { EMPTY_CONFLICTS, type ConflictState } from '@lc/plan-domain/insights'
import { describe, expect, test } from 'vitest'

import type { ConflictStore } from '../../ports'

const stranger = parseUserId('stranger')
const state: ConflictState = {
  kept: [{ key: 'a@1~2-3', until: 1 }],
  told: [{ key: 'b@4~5-6', until: 4 }],
  seeded: true,
  offers: [{ id: 'one', key: 'a@1~2-3', uid: 'a', from: 1, to: { s: 7, e: 8 }, until: 1 }],
}

/**
 * The promises every `ConflictStore` keeps, as a Vitest suite. An adapter's tests call it with a `make` that builds a
 * fresh, empty, writable store and the `owner` the suite writes for.
 */
export function describeConflictStore(
  name: string,
  make: () => Promise<{ store: ConflictStore; owner: UserId }>,
): void {
  describe(name, () => {
    test('a state is read back whole, changed from what was stored, and each person’s is their own', async () => {
      const { store, owner } = await make()
      expect(await store.read(owner)).toEqual(EMPTY_CONFLICTS)
      await store.change(owner, () => state)
      const next = await store.change(owner, (mine) => ({ ...mine, offers: [] }))
      expect(next).toEqual({ ...state, offers: [] })
      expect(await store.read(owner)).toEqual(next)
      expect(await store.read(stranger)).toEqual(EMPTY_CONFLICTS)
    })
  })
}
