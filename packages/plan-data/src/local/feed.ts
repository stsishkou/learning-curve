import type { UserId } from '@lc/plan-domain'
import type { FocusFeed } from '@lc/plan-service'

/** A feed for a host that is one process: listeners are held in memory and told in the order they subscribed. */
export function createProcessFeed(): FocusFeed {
  const listeners = new Map<UserId, Set<() => void>>()
  return {
    publish: (owner) => {
      for (const listener of listeners.get(owner) ?? []) {
        try {
          listener()
        } catch {
          // one listener's failure is not another's
        }
      }
    },
    subscribe: (owner, listener) => {
      const mine = listeners.get(owner) ?? new Set<() => void>()
      listeners.set(owner, mine)
      // A wrapper, so the same function subscribed twice is two listeners.
      const own = () => listener()
      mine.add(own)
      return () => void mine.delete(own)
    },
  }
}
