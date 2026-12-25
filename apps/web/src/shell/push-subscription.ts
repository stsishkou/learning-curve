/** Where the one service worker is served from, with the planner's whole origin as its scope */
export const WORKER_URL = '/sw.js'

/** Whether this browser can hold a push subscription: an iPhone's only once the planner is on the Home Screen. */
export const browserCanPush = (): boolean =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/** The VAPID public key as the bytes `subscribe` takes. */
export function applicationServerKey(publicKey: string): Uint8Array<ArrayBuffer> {
  const binary = atob(publicKey.replaceAll('-', '+').replaceAll('_', '/'))
  return Uint8Array.from(binary, (char) => char.codePointAt(0) ?? 0)
}
