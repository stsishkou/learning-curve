import type { UserId } from '@lc/plan-domain'
import type { ConflictState } from '@lc/plan-domain/insights'

/**
 * What the server keeps of each person's conflicts between a session and an event of their other calendars: the
 * pairs they answered Keep to, the pairs a notification went out for, and the offers a notification's Accept holds
 * under a one-time id. The ids are capabilities, so an implementation keeps them as it keeps passwords.
 *
 * In every implementation one person never reads another's state, and two changes never lose one another.
 */
export interface ConflictStore {
  /** `owner`'s state; empty when there is none or what is stored cannot be read. */
  readonly read: (owner: UserId) => Promise<ConflictState>
  /** Replaces `owner`'s state by what `change` makes of it, and answers the new state. */
  readonly change: (owner: UserId, change: (state: ConflictState) => ConflictState) => Promise<ConflictState>
}
