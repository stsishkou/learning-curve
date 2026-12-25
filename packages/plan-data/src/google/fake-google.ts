// A stand-in for Google's token endpoint and the Calendar API calls the sync makes, as a `fetch` for tests. Every
// change bumps one version: it is the etag of what changed and, as `v<n>`, the sync token of a listing.
type Item = Record<string, unknown>

interface Stored {
  calendar: string
  item: Item
  version: number
}

const API = 'https://www.googleapis.com/calendar/v3'
const isRecord = (value: unknown): value is Item => typeof value === 'object' && value !== null

const json = (status: number, data: unknown = {}) =>
  new Response(status === 204 ? null : JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  })
/**
 * `data` written over `before` as Google does it: a field sent as null is cleared, and on a patch the fields of an
 * object are merged one by one, so a time keeps the form (`date` or `dateTime`) the patch did not name.
 */
function written(before: Item, data: Item): Item {
  const merged = Object.entries(data).map(([key, value]): [string, unknown] => {
    const old = before[key]
    return [key, isRecord(value) && !Array.isArray(value) ? written(isRecord(old) ? old : {}, value) : value]
  })
  return Object.fromEntries(Object.entries({ ...before, ...Object.fromEntries(merged) }).filter(([, v]) => v !== null))
}

const failure = (status: number, reason: string) => json(status, { error: { code: status, errors: [{ reason }] } })

/** A `fields` selector as a tree: each field named, with the fields named inside it, or null for the whole field. */
type Fields = Map<string, Fields | null>

/** Reads `items(id,start,attendees(self)),nextPageToken` from `at`; answers the tree and where it stopped. */
function parseFields(text: string, at = 0): [Fields, number] {
  const fields: Fields = new Map()
  let name = ''
  let i = at
  for (; i < text.length; i += 1) {
    const c = text[i]
    if (c === '(') {
      const [inner, end] = parseFields(text, i + 1)
      fields.set(name.trim(), inner)
      name = ''
      i = end
    } else if (c === ')') break
    else if (c === ',') {
      if (name.trim()) fields.set(name.trim(), null)
      name = ''
    } else name += c
  }
  if (name.trim()) fields.set(name.trim(), null)
  return [fields, i]
}

/** What Google answers when asked for `fields` only: the rest of each object left out. */
function picked(value: unknown, fields: Fields | null): unknown {
  if (fields === null) return value
  if (Array.isArray(value)) return value.map((v) => picked(v, fields))
  if (!isRecord(value)) return value
  return Object.fromEntries(
    [...fields].filter(([key]) => key in value).map(([key, inner]) => [key, picked(value[key], inner)]),
  )
}

const READ_SCOPES = [
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
  'https://www.googleapis.com/auth/calendar.events.readonly',
]
const DAY = 86_400_000
const MINSK = '+03:00'

/** A Google time as an instant; a bare date is its midnight on the plan's clock. */
function instantOf(time: unknown): number {
  if (!isRecord(time)) return Number.NaN
  if (typeof time.date === 'string') return Date.parse(`${time.date}T00:00:00${MINSK}`)
  const at = typeof time.dateTime === 'string' ? time.dateTime : ''
  return Date.parse(/(Z|[+-]\d\d:\d\d)$/.test(at) ? at : `${at}${MINSK}`)
}

/** A Google time moved by `days`, in the form it came in. */
function later(time: unknown, days: number): Item {
  if (!isRecord(time)) return {}
  if (typeof time.date === 'string') {
    return { date: new Date(Date.parse(`${time.date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10) }
  }
  return { dateTime: new Date(instantOf(time) + days * DAY).toISOString() }
}

/** The calendar a person keeps, as the calendar list shows it. */
interface Listed {
  summary: string
  backgroundColor?: string | undefined
  primary?: boolean | undefined
  /** `owner` for the account's own; `reader` for one another person shared */
  accessRole: string
}

export class FakeGoogle {
  version = 0
  /** Calls that change something in the calendar, the app's own */
  writes = 0
  /** Set to make Google refuse the refresh token, as after the person revoked access */
  revoked = false
  /** Set to make every sync token given so far too old */
  expired = false
  /** What the person allowed on Google's page */
  granted = 'https://www.googleapis.com/auth/calendar.app.created'
  /** Set to answer every Calendar call as when the API is off in the Cloud project */
  apiOff = false
  exchanged: Record<string, string> = {}
  /** The account the person signs in with, told in the `id_token` of a sign-in */
  account = 'me@gmail.example'
  readonly calendars = new Map<string, string>()
  readonly stored = new Map<string, Stored>()
  /** The calendars of the person's own list beyond the ones the app made, by id */
  readonly listed = new Map<string, Listed>()
  /** Calendars the app made: the narrow scope reaches these only */
  private readonly madeByApp = new Set<string>()
  private ownMade = 0

  /** A calendar the person has in Google, not made by the app; answers its id. */
  addCalendar(
    summary: string,
    options: Omit<Listed, 'summary' | 'accessRole'> & { shared?: boolean | undefined } = {},
  ): string {
    this.ownMade += 1
    const id = options.primary ? this.account : `own${this.ownMade}@group.calendar.google.com`
    this.calendars.set(id, summary)
    this.listed.set(id, {
      summary,
      backgroundColor: options.backgroundColor,
      primary: options.primary,
      accessRole: options.shared ? 'reader' : 'owner',
    })
    return id
  }

  /** An event the person makes in their own calendar. */
  addEvent(calendar: string, item: Item): string {
    const id = typeof item.id === 'string' ? item.id : `ev${this.version + 1}`
    this.put(calendar, { status: 'confirmed', ...item, id })
    return id
  }

  /** A calendar the person deletes in Google, with its events. */
  dropCalendar(id: string) {
    this.calendars.delete(id)
    this.listed.delete(id)
    for (const [key, stored] of this.stored) if (stored.calendar === id) this.stored.delete(key)
  }

  private canRead(): boolean {
    const granted = this.granted.split(' ')
    return READ_SCOPES.every((scope) => granted.includes(scope))
  }

  /** The event with `id`, as Google has it now. */
  event(id: string): Item | undefined {
    return this.stored.get(id)?.item
  }

  live(): Item[] {
    return [...this.stored.values()].filter((s) => s.item.status !== 'cancelled').map((s) => s.item)
  }

  /** An edit made by the person in Google. */
  edit(id: string, patch: Item) {
    const stored = this.stored.get(id)
    if (!stored) throw new Error(`No event ${id}`)
    this.put(stored.calendar, { ...stored.item, ...patch })
  }

  /** One repeat of a series changed by the person: Google keeps it as an event of its own. */
  repeat(seriesId: string, original: string, patch: Item) {
    const series = this.stored.get(seriesId)
    if (!series) throw new Error(`No series ${seriesId}`)
    const id = `${seriesId}_${original.replaceAll(/[-:]/g, '')}00Z`
    const existing = this.stored.get(id)?.item ?? {
      id,
      recurringEventId: seriesId,
      originalStartTime: original.length === 10 ? { date: original } : { dateTime: `${original}:00+03:00` },
      start: original.length === 10 ? { date: original } : { dateTime: `${original}:00+03:00` },
      summary: series.item.summary,
      status: 'confirmed',
    }
    this.put(series.calendar, { ...existing, ...patch })
    return id
  }

  private put(calendar: string, item: Item) {
    this.version += 1
    const id = String(item.id)
    this.stored.set(id, { calendar, item: { ...item, etag: `"${this.version}"` }, version: this.version })
    return this.stored.get(id)?.item
  }

  readonly fetch = (input: string | URL | Request, init: RequestInit = {}): Promise<Response> =>
    Promise.resolve(this.answer(input, init))

  private answer(input: string | URL | Request, init: RequestInit): Response {
    const url = new URL(input instanceof Request ? input.url : input)
    const method = init.method ?? 'GET'
    const body = typeof init.body === 'string' || init.body instanceof URLSearchParams ? String(init.body) : ''
    if (url.href === 'https://oauth2.googleapis.com/token') return this.token(new URLSearchParams(body))
    if (url.href === 'https://oauth2.googleapis.com/revoke') return json(200)
    if (!url.href.startsWith(API)) return json(404)
    if (this.revoked) return failure(401, 'authError')
    if (this.apiOff) return failure(403, 'accessNotConfigured')
    const headers = new Headers(init.headers)
    if (headers.get('authorization') !== 'Bearer access') return failure(401, 'authError')
    const parsed: unknown = body ? JSON.parse(body) : {}
    const data = isRecord(parsed) ? parsed : {}
    const [, calendar = '', , id = '', action = ''] = url.pathname
      .slice('/calendar/v3/calendars'.length)
      .split('/')
      .map(decodeURIComponent)
    if (url.pathname === '/calendar/v3/users/me/calendarList') return this.calendarList()
    if (method !== 'GET') this.writes += 1
    if (!calendar) return this.newCalendar(data)
    if (!this.calendars.has(calendar)) return failure(404, 'notFound')
    if (!url.pathname.includes('/events')) return this.calendar(method, calendar, data)
    if (!id && method === 'GET' && url.searchParams.get('singleEvents') === 'true') {
      return this.window(calendar, url.searchParams)
    }
    if (!id) return method === 'POST' ? this.insert(calendar, data) : this.list(calendar, url.searchParams)
    const stored = this.stored.get(id)
    if (!stored || stored.calendar !== calendar) return failure(404, 'notFound')
    if (action === 'move') return this.move(stored, url.searchParams.get('destination') ?? '')
    if (method === 'GET') return json(200, stored.item)
    if (method === 'DELETE') {
      if (stored.item.status === 'cancelled') return failure(410, 'deleted')
      this.put(calendar, { ...stored.item, status: 'cancelled' })
      return json(204)
    }
    const ifMatch = headers.get('if-match')
    if (ifMatch && ifMatch !== stored.item.etag) return failure(412, 'conditionNotMet')
    return json(200, this.put(calendar, written(method === 'PUT' ? {} : stored.item, { ...data, id })))
  }

  private token(form: URLSearchParams) {
    if (form.get('grant_type') === 'authorization_code') {
      this.exchanged = Object.fromEntries(form)
      const claims = Buffer.from(JSON.stringify({ email: this.account })).toString('base64url')
      const idToken = `header.${claims}.signature`
      return json(200, {
        access_token: 'access',
        refresh_token: 'refresh',
        expires_in: 3599,
        scope: this.granted,
        id_token: idToken,
      })
    }
    if (this.revoked || form.get('refresh_token') !== 'refresh') return json(400, { error: 'invalid_grant' })
    return json(200, { access_token: 'access', expires_in: 3599 })
  }

  private newCalendar(data: Item) {
    const id = `c${this.calendars.size + 1}@group.calendar.google.com`
    this.calendars.set(id, String(data.summary))
    this.madeByApp.add(id)
    return json(200, { id, summary: data.summary, timeZone: data.timeZone })
  }

  private calendar(method: string, id: string, data: Item) {
    if (method === 'DELETE') {
      this.calendars.delete(id)
      for (const [key, stored] of this.stored) if (stored.calendar === id) this.stored.delete(key)
      return json(204)
    }
    this.calendars.set(id, String(data.summary))
    return json(200, { id, summary: data.summary })
  }

  private insert(calendar: string, data: Item) {
    const id = String(data.id)
    if (this.stored.has(id)) return failure(409, 'duplicate')
    return json(200, this.put(calendar, written({ status: 'confirmed' }, data)))
  }

  private move(stored: Stored, destination: string) {
    if (!this.calendars.has(destination)) return failure(404, 'notFound')
    return json(200, this.put(destination, stored.item))
  }

  /** The person's calendar list: the calendars the app made, owned, and the ones they keep. Needs a read scope. */
  private calendarList() {
    if (!this.canRead()) return failure(403, 'insufficientPermissions')
    const items = [...this.calendars].map(([id, summary]) => {
      const listed = this.listed.get(id)
      return listed ? { id, ...listed } : { id, summary, accessRole: 'owner' }
    })
    return json(200, { items })
  }

  /** One weekly series as each of its repeats, `RRULE:FREQ=WEEKLY` up to its `UNTIL` day; any other event as itself. */
  private instances(item: Item): Item[] {
    const lines: unknown[] = Array.isArray(item.recurrence) ? item.recurrence : []
    const rule = lines.find((line): line is string => typeof line === 'string' && line.startsWith('RRULE:'))
    if (rule === undefined) return [item]
    const until = /UNTIL=(\d{4})(\d{2})(\d{2})/.exec(rule)
    const last = until
      ? Date.parse(`${until[1]}-${until[2]}-${until[3]}T23:59:59${MINSK}`)
      : instantOf(item.start) + 400 * DAY
    const out: Item[] = []
    for (let week = 0; instantOf(later(item.start, week * 7)) <= last; week += 1) {
      const start = later(item.start, week * 7)
      out.push({
        ...item,
        id: `${String(item.id)}_${week}`,
        recurringEventId: item.id,
        recurrence: undefined,
        start,
        end: later(item.end, week * 7),
        originalStartTime: start,
      })
    }
    return out
  }

  /** Every event of a calendar in a stretch, repeats one by one, as `singleEvents` lists them. */
  private window(calendar: string, query: URLSearchParams) {
    if (!this.madeByApp.has(calendar) && !this.canRead()) return failure(403, 'insufficientPermissions')
    const min = Date.parse(query.get('timeMin') ?? '')
    const max = Date.parse(query.get('timeMax') ?? '')
    const items = [...this.stored.values()]
      .filter((s) => s.calendar === calendar && s.item.status !== 'cancelled' && !s.item.recurringEventId)
      .flatMap((s) => this.instances(s.item))
      .filter((item) => instantOf(item.start) < max && instantOf(item.end) > min)
      .toSorted((a, b) => instantOf(a.start) - instantOf(b.start))
    const fields = query.get('fields')
    return json(200, fields ? picked({ items }, parseFields(fields)[0]) : { items })
  }

  private list(calendar: string, query: URLSearchParams) {
    const token = query.get('syncToken')
    if (token && this.expired) return failure(410, 'fullSyncRequired')
    const since = token ? Number(token.slice(1)) : 0
    const all = [...this.stored.values()]
      .filter((s) => s.calendar === calendar && s.version > since)
      .filter((s) => token || query.get('showDeleted') === 'true' || s.item.status !== 'cancelled')
      .toSorted((a, b) => a.version - b.version)
    const size = Number(query.get('maxResults') ?? 250)
    const from = Number(query.get('pageToken') ?? 0)
    const items = all.slice(from, from + size).map((s) => s.item)
    return from + size < all.length
      ? json(200, { items, nextPageToken: String(from + size) })
      : json(200, { items, nextSyncToken: `v${this.version}` })
  }
}
