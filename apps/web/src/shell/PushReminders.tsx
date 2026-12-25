import { m } from '@lc/i18n/messages'
import { getLocale } from '@lc/i18n/runtime'
import { Button } from '@lc/ui'
import { useEffect, useState } from 'react'

import { getPushStatus, removePush, savePush } from '#/server/push'

import { applicationServerKey, browserCanPush, WORKER_URL } from './push-subscription'

type Phase = 'checking' | 'absent' | 'unsupported' | 'off' | 'working' | 'on' | 'denied' | 'failed'

/**
 * Reminders that reach this device with the app closed: shown only where the host has VAPID keys and the person may
 * edit. The permission is asked on the press that turns them on, as an iPhone requires; the worker is registered on
 * that press too, so a webview or browser that never presses never has one. `lead` is this browser's usual lead and is
 * kept with the device, as the language is.
 */
export function PushReminders({ lead }: { lead: number }) {
  const [phase, setPhase] = useState<Phase>('checking')
  const [publicKey, setPublicKey] = useState('')
  const locale = getLocale()

  useEffect(() => {
    const watch = new AbortController()
    const settle = (next: Phase) => {
      if (!watch.signal.aborted) setPhase(next)
    }
    void (async () => {
      try {
        const status = await getPushStatus({ data: null })
        if (status.publicKey === null) {
          settle('absent')
          return
        }
        setPublicKey(status.publicKey)
        if (!browserCanPush()) {
          settle('unsupported')
          return
        }
        const registration = await navigator.serviceWorker.getRegistration(WORKER_URL)
        const subscription = await registration?.pushManager.getSubscription()
        const kept = subscription ? await getPushStatus({ data: subscription.endpoint }) : null
        settle(kept?.stored ? 'on' : 'off')
      } catch {
        settle('absent')
      }
    })()
    return () => watch.abort()
  }, [])

  // The lead or the language changed in Settings: the server keeps the ones the device was turned on with.
  useEffect(() => {
    if (phase !== 'on') return
    void (async () => {
      const registration = await navigator.serviceWorker.getRegistration(WORKER_URL)
      const subscription = await registration?.pushManager.getSubscription()
      const json = subscription?.toJSON()
      const { endpoint } = json ?? {}
      const { p256dh, auth } = json?.keys ?? {}
      if (endpoint && p256dh && auth) await savePush({ data: { endpoint, p256dh, auth, locale, lead } })
    })()
  }, [phase, lead, locale])

  async function turnOn() {
    // A browser's first subscription waits for its push service: 25 seconds in a new Chrome profile.
    setPhase('working')
    try {
      if ((await Notification.requestPermission()) !== 'granted') {
        setPhase('denied')
        return
      }
      const registration = await navigator.serviceWorker.register(WORKER_URL)
      await navigator.serviceWorker.ready
      const key = applicationServerKey(publicKey)
      const subscribe = () => registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
      // A subscription made for other keys is replaced.
      let subscription: PushSubscription
      try {
        subscription = await subscribe()
      } catch {
        const stale = await registration.pushManager.getSubscription()
        await stale?.unsubscribe()
        subscription = await subscribe()
      }
      const { endpoint, keys } = subscription.toJSON()
      if (!endpoint || !keys?.p256dh || !keys.auth) {
        setPhase('failed')
        return
      }
      await savePush({ data: { endpoint, p256dh: keys.p256dh, auth: keys.auth, locale, lead } })
      setPhase('on')
    } catch {
      setPhase('failed')
    }
  }

  async function turnOff() {
    try {
      const registration = await navigator.serviceWorker.getRegistration(WORKER_URL)
      const subscription = await registration?.pushManager.getSubscription()
      if (subscription) {
        await removePush({ data: subscription.endpoint })
        await subscription.unsubscribe()
      }
      setPhase('off')
    } catch {
      setPhase('failed')
    }
  }

  if (phase === 'checking' || phase === 'absent') return null
  const say =
    phase === 'on'
      ? m.push_on()
      : phase === 'working'
        ? m.push_working()
        : phase === 'denied'
          ? m.push_denied()
          : phase === 'unsupported'
            ? m.push_unsupported()
            : phase === 'failed'
              ? m.push_failed()
              : ''
  return (
    <section aria-labelledby="push-title" className="grid gap-2 text-[0.84375rem]">
      <h4 id="push-title" className="font-medium">
        {m.push_title()}
      </h4>
      <p className="text-[0.78125rem] text-pretty text-muted">{m.push_hint()}</p>
      {phase !== 'unsupported' && (
        <div>
          <Button
            type="button"
            disabled={phase === 'working'}
            onClick={() => void (phase === 'on' ? turnOff() : turnOn())}
          >
            {phase === 'on' ? m.push_turn_off() : m.push_turn_on()}
          </Button>
        </div>
      )}
      <p
        role="status"
        className={phase === 'on' ? 'text-done-ink' : phase === 'working' ? 'text-muted' : 'text-today-ink'}
      >
        {say}
      </p>
    </section>
  )
}
