import type { UserId } from '@lc/plan-domain'
import type { PlanShare } from '@lc/plan-domain/ics'

/**
 * The addresses a person gave to others for the calendar of their plan. Each holds a secret, so an implementation
 * keeps them as it keeps passwords: out of the repository and readable by the host alone.
 *
 * In every implementation one person never reads another's, and two changes never lose one another.
 */
export interface ShareStore {
  /** `owner`'s addresses, oldest first; none when there are none or what is stored cannot be read. */
  readonly list: (owner: UserId) => Promise<PlanShare[]>
  /** The address with this secret and whose it is; null for any other key. */
  readonly find: (key: string) => Promise<{ readonly owner: UserId; readonly share: PlanShare } | null>
  /** Replaces `owner`'s addresses by what `change` makes of them. */
  readonly change: (owner: UserId, change: (shares: PlanShare[]) => PlanShare[]) => Promise<PlanShare[]>
}
