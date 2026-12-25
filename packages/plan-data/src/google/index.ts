// Node-only: Google Calendar as a calendar app the plan is kept in, behind the `CalendarConnector` port.
import { toMinsk } from '@lc/plan-domain'
import {
  accountCalendarOfGoogle,
  accountEventOfGoogle,
  GOOGLE_READ_SCOPES,
  GOOGLE_READ_SIGN_IN_SCOPE,
  GOOGLE_SCOPE,
  GOOGLE_SIGN_IN_SCOPE,
  googleBody,
  googleEventId,
  googleTime,
  remoteOfGoogle,
} from '@lc/plan-domain/sync'
import type { AccountReader, CalendarAdapter, CalendarConnector } from '@lc/plan-service'

import { GoogleApiError, GoogleCalendarApi } from './api'

function googleAdapter(api: GoogleCalendarApi, timeZone: string): CalendarAdapter {
  return {
    insertCalendar: (name) => api.insertCalendar(name, timeZone),
    renameCalendar: (id, name) => api.patchCalendar(id, name),
    deleteCalendar: (id) => api.deleteCalendar(id),
    readCalendar: async (row) => {
      let listing = await api.listEvents(row.id, row.cursor)
      if (listing === 'gone') listing = await api.listEvents(row.id)
      // Deleted in Google, or in another account than the one connected now.
      if (typeof listing === 'string') return 'missing'
      return {
        events: listing.items.flatMap((item) => remoteOfGoogle(item) ?? []),
        cursor: listing.syncToken || undefined,
      }
    },
    getEvent: async (_uid, row) => {
      const item = await api.getEvent(row.calendar, row.id)
      return item && remoteOfGoogle(item)
    },
    insertEvent: async (calendar, uid, written) => {
      const body = googleBody(uid, written, timeZone)
      const event = await api.insertEvent(calendar, body)
      return { id: body.id, etag: event.etag ?? '' }
    },
    patchEvent: async (uid, row, written) => {
      // A patch leaves out what it does not name: an event that stopped repeating must say so.
      const body = { recurrence: [], ...googleBody(uid, written, timeZone) }
      const patched = await api.patchEvent(row.calendar, row.id, body, row.etag)
      return typeof patched === 'string' ? patched : { id: row.id, etag: patched.etag ?? '' }
    },
    moveEvent: async (_uid, row, to) => {
      const moved = await api.moveEvent(row.calendar, row.id, to)
      return moved === 'missing' ? moved : { id: row.id, etag: moved.etag ?? '' }
    },
    deleteEvent: (calendar, id) => api.deleteEvent(calendar, id),
    restoreRepeat: async (row, source, slot) => {
      await api.patchEvent(row.calendar, source, {
        status: 'confirmed',
        start: googleTime(slot.start, timeZone),
        end: googleTime(slot.end, timeZone),
      })
      return 'done'
    },
  }
}

/** A plan wall-clock moment as the instant Google takes, RFC 3339 in UTC. */
const instantOf = (wall: number) => new Date(wall - toMinsk(0)).toISOString()

/** The account's own calendars and their events, through the read scopes of the second sign-in. */
function googleReader(api: GoogleCalendarApi): AccountReader {
  return {
    calendars: async () => {
      const entries = await api.listCalendars()
      return entries.flatMap((entry) => accountCalendarOfGoogle(entry) ?? [])
    },
    events: async (id, from, to) => {
      const items = await api.listWindow(id, instantOf(from), instantOf(to))
      if (items === 'missing') return items
      return items
        .flatMap((item) => accountEventOfGoogle(item) ?? [])
        .filter((event) => event.s < to && event.e > from)
        .toSorted((a, b) => a.s - b.s)
    },
  }
}

/**
 * The `email` of the `id_token` Google gave with the sign-in's tokens. It came straight from Google's token endpoint
 * over TLS, so its signature needs no check (OpenID Connect Core 3.1.3.7).
 */
function emailOf(idToken: string | null): string | null {
  const payload = idToken?.split('.')[1]
  if (!payload) return null
  try {
    const claims: unknown = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    const email = typeof claims === 'object' && claims !== null && 'email' in claims ? claims.email : null
    return typeof email === 'string' && email ? email : null
  } catch {
    return null
  }
}

/**
 * Google Calendar through its REST API, signed in with the person's own OAuth client and the narrow scope that
 * reaches only the calendars the app made; a second sign-in adds the scopes that read the account's own calendars.
 * Event ids follow from the plan's uids.
 */
export const googleConnector: CalendarConnector = {
  provider: 'google',
  auth: {
    authorize: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    revoke: 'https://oauth2.googleapis.com/revoke',
    scope: GOOGLE_SIGN_IN_SCOPE,
    // Asking for consent every time makes Google hand out a refresh token every time.
    page: { access_type: 'offline', prompt: 'consent' },
    scopeOnToken: false,
    granted: (scope) => scope.split(' ').includes(GOOGLE_SCOPE),
    readScope: GOOGLE_READ_SIGN_IN_SCOPE,
    reads: (scope) => GOOGLE_READ_SCOPES.every((asked) => scope.split(' ').includes(asked)),
  },
  adapter: (token, timeZone) => googleAdapter(new GoogleCalendarApi(token), timeZone),
  reader: (token) => googleReader(new GoogleCalendarApi(token)),
  problemOf: (err) => {
    if (!(err instanceof GoogleApiError)) return null
    if (err.reason === 'accessNotConfigured' || err.reason === 'SERVICE_DISABLED') return 'api-off'
    if (err.reason === 'insufficientPermissions' || err.reason === 'ACCESS_TOKEN_SCOPE_INSUFFICIENT') return 'scope'
    return null
  },
  idOf: googleEventId,
  accountOf: ({ idToken }) => Promise.resolve(emailOf(idToken)),
}
