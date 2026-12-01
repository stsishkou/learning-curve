import { parseUserId, type UserId } from '@lc/plan-domain'
import { EMPTY_FOCUS, type FocusState } from '@lc/plan-domain/focus'
import { describe, expect, test } from 'vitest'

import type { FocusFeed, FocusStore } from '../../ports'

const stranger = parseUserId('stranger')
const first: FocusState = {
  ...EMPTY_FOCUS,
  revision: 1,
  watch: { uid: 'a', startedAt: 1_000, banked: 0, began: 1_000 },
}

/**
 * The promises every `FocusStore` keeps, as a Vitest suite. An adapter's tests call it with a `make` that builds a
 * fresh, empty, writable store and the `owner` the suite writes for.
 */
export function describeFocusStore(name: string, make: () => Promise<{ store: FocusStore; owner: UserId }>): void {
  describe(name, () => {
    test('there is the empty state at first', async () => {
      const { store, owner } = await make()
      expect(await store.read(owner)).toEqual(EMPTY_FOCUS)
    })

    test('a state written at the stored revision reads back', async () => {
      const { store, owner } = await make()
      expect(await store.write(owner, first, 0)).toEqual({ ok: true, value: undefined })
      expect(await store.read(owner)).toEqual(first)
    })

    test('a write at another revision stores nothing', async () => {
      const { store, owner } = await make()
      await store.write(owner, first, 0)
      expect(await store.write(owner, { ...first, revision: 2, watch: null }, 0)).toEqual({
        ok: false,
        error: 'conflict',
      })
      expect(await store.read(owner)).toEqual(first)
    })

    test('a state read is the reader’s own', async () => {
      const { store, owner } = await make()
      await store.write(owner, first, 0)
      const read = await store.read(owner)
      read.revision = 99
      const again = await store.read(owner)
      expect(again.revision).toBe(1)
    })

    test('another owner has the empty state', async () => {
      const { store, owner } = await make()
      await store.write(owner, first, 0)
      expect(await store.read(stranger)).toEqual(EMPTY_FOCUS)
    })
  })
}

/** The promises every `FocusFeed` keeps, as a Vitest suite; `make` builds a fresh feed. */
export function describeFocusFeed(name: string, make: () => FocusFeed): void {
  const owner = parseUserId('owner')
  describe(name, () => {
    test('a listener hears each publish for its owner once', () => {
      const feed = make()
      let heard = 0
      feed.subscribe(owner, () => (heard += 1))
      feed.publish(owner)
      feed.publish(owner)
      expect(heard).toBe(2)
    })

    test('a listener hears nothing for another owner, nor after it stopped', () => {
      const feed = make()
      let heard = 0
      const stop = feed.subscribe(owner, () => (heard += 1))
      feed.publish(stranger)
      stop()
      stop()
      feed.publish(owner)
      expect(heard).toBe(0)
    })

    test('a listener that throws stops no other', () => {
      const feed = make()
      let heard = 0
      feed.subscribe(owner, () => {
        throw new Error('broken listener')
      })
      feed.subscribe(owner, () => (heard += 1))
      feed.publish(owner)
      expect(heard).toBe(1)
    })
  })
}
