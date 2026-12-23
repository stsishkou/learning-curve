import { parseUserId, type PushDevice, type UserId } from '@lc/plan-domain'
import { describe, expect, test } from 'vitest'

import type { PushSender, PushStore } from '../../ports'

const stranger = parseUserId('stranger')
const device = (name: string): PushDevice => ({
  endpoint: `https://push.example/${name}`,
  p256dh: `p256dh-${name}`,
  auth: `auth-${name}`,
  locale: 'en',
  lead: 10,
  sent: [],
  created: 1,
})

/**
 * The promises every `PushStore` keeps, as a Vitest suite. An adapter's tests call it with a `make` that builds a
 * fresh, empty, writable store and the `owner` the suite writes for.
 */
export function describePushStore(name: string, make: () => Promise<{ store: PushStore; owner: UserId }>): void {
  describe(name, () => {
    test('a device is listed in order, changed in place and gone once removed', async () => {
      const { store, owner } = await make()
      expect(await store.list(owner)).toEqual([])
      await store.change(owner, () => [device('a')])
      expect(await store.change(owner, (mine) => [...mine, device('b')])).toEqual([device('a'), device('b')])
      await store.change(owner, (mine) => mine.map((one) => ({ ...one, sent: ['x-1'] })))
      const marked = await store.list(owner)
      expect(marked.map((one) => one.sent)).toEqual([['x-1'], ['x-1']])
      await store.change(owner, (mine) => mine.filter((one) => one.endpoint !== device('a').endpoint))
      expect(await store.list(owner)).toEqual([{ ...device('b'), sent: ['x-1'] }])
    })

    test('each person’s devices are their own', async () => {
      const { store, owner } = await make()
      await store.change(owner, () => [device('a')])
      await store.change(stranger, () => [device('b')])
      expect(await store.list(owner)).toEqual([device('a')])
      expect(await store.list(stranger)).toEqual([device('b')])
    })
  })
}

/**
 * The promises every `PushSender` keeps. `make` builds a sender and the addresses of three push services: one that
 * takes the message, one that says the device is gone (404 or 410) and one that fails; `target` is a device whose keys
 * the sender can encrypt for, at the given address.
 */
export function describePushSender(
  name: string,
  make: () => Promise<{
    sender: PushSender
    target: (endpoint: string) => Pick<PushDevice, 'endpoint' | 'p256dh' | 'auth'>
    endpoints: { taken: string; gone: string; failing: string }
  }>,
): void {
  describe(name, () => {
    test('the push service’s answer is told apart as sent, gone or failed, and nothing throws', async () => {
      const { sender, target, endpoints } = await make()
      expect(sender.publicKey).not.toBe('')
      expect(await sender.send(target(endpoints.taken), '{}', 60)).toBe('sent')
      expect(await sender.send(target(endpoints.gone), '{}', 60)).toBe('gone')
      expect(await sender.send(target(endpoints.failing), '{}', 60)).toBe('failed')
    })
  })
}
