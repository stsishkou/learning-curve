import { parseUserId, type UserId } from '@lc/plan-domain'
import type { PlanShare } from '@lc/plan-domain/ics'
import { describe, expect, test } from 'vitest'

import type { ShareStore } from '../../ports'

const stranger = parseUserId('stranger')
const share = (id: string): PlanShare => ({
  id,
  key: `key-${id}`,
  name: 'Me',
  study: 'busy',
  personal: 'kind',
  locale: 'en',
  created: 1,
})

/**
 * The promises every `ShareStore` keeps, as a Vitest suite. An adapter's tests call it with a `make` that builds a
 * fresh, empty, writable store and the `owner` the suite writes for.
 */
export function describeShareStore(name: string, make: () => Promise<{ store: ShareStore; owner: UserId }>): void {
  describe(name, () => {
    test('what is added is listed in order, found by its secret alone, and gone once removed', async () => {
      const { store, owner } = await make()
      expect(await store.list(owner)).toEqual([])
      await store.change(owner, () => [share('a')])
      expect(await store.change(owner, (mine) => [...mine, share('b')])).toEqual([share('a'), share('b')])
      expect(await store.list(owner)).toEqual([share('a'), share('b')])
      expect(await store.find('key-b')).toEqual({ owner, share: share('b') })
      expect(await store.find('b')).toBeNull()
      expect(await store.list(stranger)).toEqual([])
      await store.change(owner, (mine) => mine.filter((one) => one.id !== 'b'))
      expect(await store.find('key-b')).toBeNull()
    })

    test('each person’s addresses are their own', async () => {
      const { store, owner } = await make()
      await store.change(owner, () => [share('a')])
      await store.change(stranger, () => [share('b')])
      expect(await store.list(owner)).toEqual([share('a')])
      expect(await store.find('key-b')).toEqual({ owner: stranger, share: share('b') })
    })
  })
}
