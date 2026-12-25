// The planner's one service worker: it shows a reminder, or a meeting that landed on a session, that arrives by Web
// Push while no tab is open, and opens the planner on it when the notification is pressed. It caches nothing and
// handles no fetch event, so the page, the dev server and the stale-build reload behave as if it were not there
// (docs/specs/phone.md, PH-push-worker; docs/specs/conflicts.md, CF-push-worker).

// The words of a notification, by the language kept with the device; the page's own words are not reachable here.
const STARTS_AT = { ru: 'Начало в', en: 'Starts at', es: 'Empieza a las' }
const LANDED = {
  ru: 'Встреча пришлась на это занятие',
  en: 'A meeting landed on this session',
  es: 'Una reunión cayó sobre esta sesión',
}
const MOVE_TO = { ru: 'Перенести на', en: 'Move to', es: 'Pasar a' }
const ACCEPT = { ru: 'Перенести', en: 'Accept', es: 'Aceptar' }
const MOVED = { ru: 'Перенесено на', en: 'Moved to', es: 'Movida a' }
const SEE = {
  ru: 'Открой планер, чтобы выбрать время',
  en: 'Open the planner to choose a time',
  es: 'Abre el planificador para elegir',
}

const wording = (words, locale) => words[locale] ?? words.ru
const prefixOf = (locale) => (locale in STARTS_AT ? `/${locale}` : '')

function readPush(event) {
  try {
    return event.data ? event.data.json() : null
  } catch {
    return null
  }
}

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

function showConflict(push) {
  const place = push.to
    ? `${wording(MOVE_TO, push.locale)} ${push.to.day.slice(5)} ${push.to.time}?`
    : wording(SEE, push.locale)
  // An Accept button only where the platform has action buttons and the notification holds an offer; the id is all
  // the worker will ever post.
  const canAct = Boolean(push.offer) && 'actions' in Notification.prototype
  return self.registration.showNotification(push.title, {
    body: `${wording(LANDED, push.locale)} · ${place}`,
    tag: `conflict-${push.uid}-${push.s}`,
    icon: '/icon-192.png',
    data: { uid: push.uid, locale: push.locale, offer: push.offer ?? null, conflict: true },
    ...(canAct ? { actions: [{ action: 'accept', title: wording(ACCEPT, push.locale) }] } : {}),
  })
}

self.addEventListener('push', (event) => {
  const reminder = readPush(event)
  if (!reminder || typeof reminder.title !== 'string') return
  if (reminder.kind === 'conflict') {
    event.waitUntil(showConflict(reminder))
    return
  }
  const starts = wording(STARTS_AT, reminder.locale)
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

async function openPlanner(target) {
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
}

/** Presses the offer by its id alone; the server moves the session only if it is still where it was. */
async function accept(data, tag) {
  try {
    const answer = await fetch('/api/conflict-accept', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ offer: data.offer }),
    })
    const done = answer.ok ? await answer.json() : null
    if (done?.moved === true) {
      const at = new Date(done.s)
      const pad = (n) => String(n).padStart(2, '0')
      await self.registration.showNotification(done.title, {
        body: `${wording(MOVED, data.locale)} ${pad(at.getUTCMonth() + 1)}-${pad(at.getUTCDate())} ${pad(at.getUTCHours())}:${pad(at.getUTCMinutes())}`,
        tag,
        icon: '/icon-192.png',
        data: { uid: data.uid, locale: data.locale },
      })
      return true
    }
  } catch {
    // offline or refused: the app is the place to decide
  }
  return false
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const data = event.notification.data ?? {}
  const { uid, locale = '' } = data
  // Every language has its own address prefix, so the planner opens in the language the notification was sent in.
  const prefix = prefixOf(locale)
  const query = data.conflict ? `conflict=${encodeURIComponent(uid ?? '')}` : `event=${encodeURIComponent(uid ?? '')}`
  const target = new URL(`${prefix}/?${query}`, self.location.origin).href
  event.waitUntil(
    (async () => {
      if (data.conflict && event.action === 'accept' && data.offer && (await accept(data, event.notification.tag)))
        return
      await openPlanner(target)
    })(),
  )
})
