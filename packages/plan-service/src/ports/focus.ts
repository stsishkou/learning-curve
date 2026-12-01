import type { UserId } from '@lc/plan-domain'
import type { FocusState } from '@lc/plan-domain/focus'

import type { Result } from '../result'

/**
 * Where each person's stopwatch, rhythm and place in it are kept. A JSON file in phase 1.
 *
 * In every implementation one person never reads another's state, a value read is the caller's own, and a write
 * whose `expected` is not the stored revision stores nothing: of two writers who read the same state, one wins.
 */
export interface FocusStore {
  /** `owner`'s state; `EMPTY_FOCUS` when none is stored or what is stored cannot be read. */
  readonly read: (owner: UserId) => Promise<FocusState>
  /** Stores `next` when the stored revision is `expected`, else fails with `'conflict'` and stores nothing. */
  readonly write: (owner: UserId, next: FocusState, expected: number) => Promise<Result<void, 'conflict'>>
}

/**
 * Tells whoever shows a person's stopwatch that it, or the plan behind it, changed. In-process for a host that is
 * one process; a host of several instances puts a shared channel here.
 *
 * In every implementation a listener hears each publish for its owner once, in order, and none for another owner or
 * after it unsubscribed. A listener that throws stops no other.
 */
export interface FocusFeed {
  readonly publish: (owner: UserId) => void
  /** Listens for `owner`; the answer stops it and may be called more than once. */
  readonly subscribe: (owner: UserId, listener: () => void) => () => void
}
