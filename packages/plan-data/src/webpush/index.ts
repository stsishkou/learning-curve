// Node-only: the push sender over VAPID and the Web Push encryption, by the `web-push` library.
import type { Agent } from 'node:https'

import type { PushOutcome, PushSender } from '@lc/plan-service'
import { sendNotification } from 'web-push'

/** What a host sets in the environment to turn reminders with the app closed on */
export interface VapidKeys {
  readonly publicKey: string
  readonly privateKey: string
  /** A `mailto:` or `https:` address the push services can reach the host's owner at */
  readonly subject: string
}

/** How long a push service may take to answer before the push counts as failed */
const TIMEOUT_MS = 15_000

const statusOf = (error: unknown): number | null =>
  typeof error === 'object' && error !== null && 'statusCode' in error && typeof error.statusCode === 'number'
    ? error.statusCode
    : null

/** A sender whose messages carry the host's VAPID signature. A 404 or 410 from the push service means gone. */
export function createWebPushSender(keys: VapidKeys, agent?: Agent): PushSender {
  return {
    publicKey: keys.publicKey,
    send: async (device, body, ttl): Promise<PushOutcome> => {
      try {
        await sendNotification(
          { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
          body,
          {
            TTL: ttl,
            urgency: 'high',
            timeout: TIMEOUT_MS,
            ...(agent ? { agent } : {}),
            vapidDetails: { subject: keys.subject, publicKey: keys.publicKey, privateKey: keys.privateKey },
          },
        )
        return 'sent'
      } catch (err) {
        const status = statusOf(err)
        return status === 404 || status === 410 ? 'gone' : 'failed'
      }
    },
  }
}

/**
 * The host's sender from its environment (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`), or null when
 * any is missing or the subject is not a `mailto:` or `https:` address: without them the feature does not exist.
 */
export function webPushFrom(env: Readonly<Record<string, string | undefined>>): PushSender | null {
  const publicKey = env.VAPID_PUBLIC_KEY?.trim()
  const privateKey = env.VAPID_PRIVATE_KEY?.trim()
  const subject = env.VAPID_SUBJECT?.trim()
  if (!publicKey || !privateKey || !subject || !/^(mailto:|https:\/\/)/.test(subject)) return null
  return createWebPushSender({ publicKey, privateKey, subject })
}
