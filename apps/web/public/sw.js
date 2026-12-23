// The planner's one service worker: it shows a reminder that arrives by Web Push while no tab is open, and opens the
// planner on its session when the notification is pressed. It caches nothing and handles no fetch, so the page, the
// dev server and the stale-build reload behave as if it were not there (docs/specs/phone.md, PH-push-worker).

// The words of a notification, by the language kept with the device; the page's own words are not reachable here.
const STARTS_AT = { ru: 'Начало в', en: 'Starts at', es: 'Empieza a las' }

function readPush(event) {
  try {
    return event.data ? event.data.json() : null
  } catch {
    return null
  }
}

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  const reminder = readPush(event)
  if (!reminder || typeof reminder.title !== 'string') return
  const starts = STARTS_AT[reminder.locale] ?? STARTS_AT.ru
  const body = [`${starts} ${reminder.time}`, reminder.course].filter(Boolean).join(' · ')
  event.waitUntil(
    self.registration.showNotification(reminder.title, {
      body,
      // The same tag as the tab's own notification for this start, so the two replace each other.
      tag: `${reminder.uid}-${reminder.s}`,
      icon: '/icon-192.png',
      data: { uid: reminder.uid, locale: reminder.locale },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const { uid, locale = '' } = event.notification.data ?? {}
  // Every language has its own address prefix, so the planner opens in the language the reminder was sent in.
  const prefix = locale in STARTS_AT ? `/${locale}` : ''
  const target = new URL(`${prefix}/?event=${encodeURIComponent(uid ?? '')}`, self.location.origin).href
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const open = windows.find((client) => new URL(client.url).origin === self.location.origin)
      if (open) {
        try {
          const focused = await open.focus()
          await focused.navigate(target)
          return
        } catch {
          // a page this worker does not control cannot be navigated: open one
        }
      }
      await self.clients.openWindow(target)
    })(),
  )
})
