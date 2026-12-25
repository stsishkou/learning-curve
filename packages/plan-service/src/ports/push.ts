import type { PushDevice, UserId } from '@lc/plan-domain'

/**
 * The devices that asked for reminders with the app closed, as each person's list. They hold the keys a push is
 * encrypted for, so an implementation keeps them as it keeps passwords.
 *
 * In every implementation one person never reads another's devices, and two changes never lose one another.
 */
export interface PushStore {
  /** `owner`'s devices, oldest first; none when there are none or what is stored cannot be read. */
  readonly list: (owner: UserId) => Promise<PushDevice[]>
  /** Replaces `owner`'s devices by what `change` makes of them. */
  readonly change: (owner: UserId, change: (devices: PushDevice[]) => PushDevice[]) => Promise<PushDevice[]>
}

/** What the push service made of one message: it took it, the device is gone for good, or it may work later */
export type PushOutcome = 'sent' | 'gone' | 'failed'

/**
 * Sends a message to one device through its push service. Present on a host that has VAPID keys and absent on one
 * that has none, where the feature does not exist.
 */
export interface PushSender {
  /** The application server key a browser subscribes with, base64url */
  readonly publicKey: string
  /** `ttl` is seconds the push service may hold the message while the device is off. Never throws. */
  readonly send: (
    device: Pick<PushDevice, 'endpoint' | 'p256dh' | 'auth'>,
    body: string,
    ttl: number,
  ) => Promise<PushOutcome>
}
