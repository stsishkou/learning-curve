import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import type { CalendarProvider } from '@lc/plan-domain'
import { choicesOf, LEGACY_CHOICES } from '@lc/plan-domain/sync'
import { DEFAULT_PLAN, LOCAL_OWNER, type CalendarConnector } from '@lc/plan-service'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { createFsCalendarAccounts } from './calendar-accounts'
import { createFsSyncState } from './sync-state'

const TOKEN = 'https://app.example/token'
const CALLBACK = 'http://localhost:3000/api/outlook/callback'

/** `<account>+read` signs that account in with the reading scope granted too. */
function grant(code: string, n: number) {
  const account = code.replace(/\+read$/, '')
  return Response.json({
    access_token: `access-${account}`,
    refresh_token: `refresh-${account}-${n}`,
    expires_in: 3599,
    scope: code.endsWith('+read') ? 'calendars read' : 'calendars',
  })
}

/**
 * An app whose token endpoint hands out `access-<account>` for the code `code-<account>` and turns each refresh token
 * `refresh-<account>-<n>` into the next one; the code `code-anonymous` reaches an account the app does not name.
 */
function tokenEndpoint(input: string | URL | Request, init: RequestInit = {}): Promise<Response> {
  const url = input instanceof Request ? input.url : String(input)
  if (url !== TOKEN) return Promise.resolve(Response.json({}, { status: 404 }))
  const form = new URLSearchParams(
    typeof init.body === 'string' || init.body instanceof URLSearchParams ? String(init.body) : '',
  )
  if (form.get('grant_type') === 'authorization_code') {
    return Promise.resolve(grant((form.get('code') ?? '').slice('code-'.length), 1))
  }
  const [, account = '', n = '0'] = /^refresh-(.+)-(\d+)$/.exec(form.get('refresh_token') ?? '') ?? []
  if (!account) return Promise.resolve(Response.json({ error: 'invalid_grant' }, { status: 400 }))
  return Promise.resolve(grant(account, Number(n) + 1))
}

const connector = (provider: CalendarProvider): CalendarConnector => ({
  provider,
  auth: {
    authorize: 'https://app.example/authorize',
    token: TOKEN,
    scope: 'calendars',
    page: {},
    scopeOnToken: false,
    granted: () => true,
    readScope: 'calendars read',
    reads: (scope) => scope.split(' ').includes('read'),
  },
  adapter: () => {
    throw new Error('No calendars in this test')
  },
  reader: () => {
    throw new Error('No calendars in this test')
  },
  problemOf: () => null,
  accountOf: ({ access }) => Promise.resolve(access === 'access-anonymous' ? null : access.slice('access-'.length)),
})

let dir = ''
const local = () => join(dir, 'local.json')
const accounts = () => createFsCalendarAccounts(dir, { google: connector('google'), outlook: connector('outlook') }, {})

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'lc-calendar-accounts-'))
  vi.stubGlobal('fetch', tokenEndpoint)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

/** `local.json` as it was before connections: one account under the app's name, with a sign-in left unfinished. */
const TODAY = {
  busyFeed: 'https://x.example/a.ics',
  outlook: {
    clientId: 'id',
    clientSecret: 'secret',
    refreshToken: 'refresh-me-1',
    connectedAt: 5,
    pending: { state: 'old', verifier: 'v', redirect: CALLBACK, at: 1 },
  },
}

/** Signs `account` in from a sign-in started for `connection`, or for a new account when null. */
async function signInAs(account: string, connection: string | null = null) {
  const { signIn } = accounts()
  const address = new URL(await signIn.connectAddress('outlook', CALLBACK, connection, false))
  return signIn.finishConnect('outlook', `code-${account}`, address.searchParams.get('state') ?? '')
}

test("today's files load as the connection `outlook`, which keeps syncing everything and learns its address", async () => {
  writeFileSync(local(), JSON.stringify(TODAY))
  const sync = {
    calendars: { cal: { id: 'c-1', summary: 'AI Journey' } },
    events: {},
    inbox: [],
    lastRound: 9,
    error: 'offline',
    errorCalendar: null,
  }
  writeFileSync(join(dir, 'sync.json'), JSON.stringify({ feed: { revisions: {} }, outlook: sync }))
  const { signIn, tokens } = accounts()
  expect(await signIn.connections()).toEqual([
    { id: 'outlook', provider: 'outlook', account: null, connectedAt: 5, reads: false },
  ])
  const part = await createFsSyncState(dir, {}).calendarSync(DEFAULT_PLAN, 'outlook')
  expect(part).toMatchObject({ calendars: sync.calendars, lastRound: 9, error: 'offline' })
  expect(choicesOf(part)).toEqual(LEGACY_CHOICES)

  expect(await tokens.token(LOCAL_OWNER, 'outlook', false)).toBe('access-me')
  expect(await signIn.connections()).toEqual([
    { id: 'outlook', provider: 'outlook', account: 'me', connectedAt: 5, reads: false },
  ])
  const { refreshToken: _moved, connectedAt: _since, ...client } = TODAY.outlook
  expect(JSON.parse(readFileSync(local(), 'utf8'))).toEqual({
    busyFeed: TODAY.busyFeed,
    outlook: client,
    connections: {
      outlook: { provider: 'outlook', account: 'me', refreshToken: 'refresh-me-2', connectedAt: 5, scope: 'calendars' },
    },
  })
})

test('a second account of one app is a connection of its own; the same account signed in again is the same one', async () => {
  writeFileSync(local(), JSON.stringify(TODAY))
  const work = await signInAs('work@example.com')
  expect(work).toMatchObject({ provider: 'outlook', account: 'work@example.com' })
  expect(work.id).toMatch(/^outlook-[0-9a-f]{8}$/)
  expect(work.connectedAt).toBeTypeOf('number')
  // The account from before connections is found by the address it is asked for.
  expect(await signInAs('me')).toMatchObject({ id: 'outlook', account: 'me' })
  expect(await signInAs('Work@Example.com')).toMatchObject({ id: work.id })
  const all = await accounts().signIn.connections()
  expect(all.map((c) => c.id)).toEqual(['outlook', work.id])
})

test('disconnecting keeps the connection and its address, and signing that account in brings it back', async () => {
  writeFileSync(local(), JSON.stringify({ outlook: { clientId: 'id', clientSecret: 'secret' } }))
  const work = await signInAs('work@example.com')
  const { signIn, tokens } = accounts()
  await signIn.disconnect(work.id)
  expect(await signIn.connections()).toEqual([{ ...work, connectedAt: null }])
  expect(JSON.stringify(JSON.parse(readFileSync(local(), 'utf8')))).not.toContain('refresh-work')
  await expect(tokens.token(LOCAL_OWNER, work.id, false)).rejects.toMatchObject({ reason: 'reconnect' })
  expect(await signInAs('work@example.com')).toMatchObject({ id: work.id, account: 'work@example.com' })
})

test('a sign-in started for a connection comes back to it, unless another known account signs in there', async () => {
  writeFileSync(local(), JSON.stringify({ outlook: { clientId: 'id', clientSecret: 'secret' } }))
  const me = await signInAs('me')
  expect(me.id).toBe('outlook')
  const { signIn } = accounts()
  const state =
    new URL(await signIn.connectAddress('outlook', CALLBACK, 'outlook', false)).searchParams.get('state') ?? ''
  expect(await signIn.pending('outlook', state)).toEqual({ connection: 'outlook', reads: false })
  expect(await signIn.pending('outlook', 'never-started')).toBeNull()
  expect(await signIn.pending('google', state)).toBeNull()
  // An address the app does not tell keeps the connection, and its address.
  expect(await signInAs('anonymous', 'outlook')).toMatchObject({ id: 'outlook', account: 'me' })
  const other = await signInAs('other', 'outlook')
  expect(other.id).not.toBe('outlook')
  const all = await accounts().signIn.connections()
  expect(all.map((c) => c.account)).toEqual(['me', 'other'])
})

test('a sign-in that reads asks for the reading scope and keeps what was granted; that connection asks again', async () => {
  writeFileSync(local(), JSON.stringify({ google: { clientId: 'id', clientSecret: 'secret' } }))
  const { signIn } = accounts()
  const plain = await signIn.finishConnect(
    'google',
    'code-me',
    new URL(await signIn.connectAddress('google', CALLBACK, null, false)).searchParams.get('state') ?? '',
  )
  expect(plain).toMatchObject({ id: 'google', reads: false })

  const asking = new URL(await signIn.connectAddress('google', CALLBACK, 'google', true))
  expect(asking.searchParams.get('scope')).toBe('calendars read')
  const state = asking.searchParams.get('state') ?? ''
  expect(await signIn.pending('google', state)).toEqual({ connection: 'google', reads: true })
  // The person allowed reading on the app's page: the same account, now with the scope that reads.
  const reading = await signIn.finishConnect('google', 'code-me+read', state)
  expect(reading).toMatchObject({ id: 'google', reads: true })
  expect(JSON.parse(readFileSync(local(), 'utf8'))).toMatchObject({
    connections: { google: { scope: 'calendars read' } },
  })

  // Signing in again for any reason asks for reading too, so it is never lost.
  const again = new URL(await signIn.connectAddress('google', CALLBACK, 'google', false))
  expect(again.searchParams.get('scope')).toBe('calendars read')
})
