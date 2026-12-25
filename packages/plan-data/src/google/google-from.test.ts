import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { parseLocal } from '@lc/plan-domain'
import { GOOGLE_READ_SCOPES, GOOGLE_READ_SIGN_IN_SCOPE, GOOGLE_SIGN_IN_SCOPE } from '@lc/plan-domain/sync'
import { DEFAULT_PLAN, LOCAL_ACTOR, createPlanServices, type Result } from '@lc/plan-service'
import { afterAll, beforeAll, expect, test, vi } from 'vitest'

import { bundledPlan } from '../fs'
import { localPorts } from '../local'
import { FakeGoogle } from './fake-google'

const dir = mkdtempSync(join(tmpdir(), 'lc-google-from-'))
const google = new FakeGoogle()
const ports = localPorts({ dir, env: {} })
const { plans, calendars, others } = createPlanServices(ports)
const actor = LOCAL_ACTOR
const CALLBACK = 'http://localhost:3000/api/google/callback'
const WEEK = { from: parseLocal('2026-12-14T00:00'), to: parseLocal('2026-12-21T00:00') }

function value<T>(result: Result<T, unknown>): T {
  if (!result.ok) throw new Error(`The call failed: ${JSON.stringify(result.error)}`)
  return result.value
}

/** Signs in through Google's page, which grants `granted`, from an address asked for with `reads`. */
async function signIn(reads: boolean, granted: string) {
  const address = new URL(value(await calendars.connectAddress(actor, 'google', CALLBACK, 'google', reads)))
  google.granted = granted
  const state = address.searchParams.get('state') ?? ''
  return {
    address,
    end: await calendars.finishConnect(actor, 'google', { code: 'c', state, error: null, description: null }),
  }
}

const status = async () => value(await calendars.status(actor, 'google'))

beforeAll(async () => {
  vi.stubGlobal('fetch', google.fetch)
  writeFileSync(join(dir, 'plan.json'), `${JSON.stringify(bundledPlan, null, 2)}\n`)
  value(await plans.rebuild(actor))
  value(await calendars.saveClient(actor, 'google', 'client.apps.googleusercontent.com', 'secret'))
  const main = google.addCalendar('me@gmail.example', { backgroundColor: '#039be5', primary: true })
  google.addEvent(main, {
    summary: 'Стоматолог',
    start: { dateTime: '2026-12-15T10:00:00+03:00' },
    end: { dateTime: '2026-12-15T11:00:00+03:00' },
  })
  google.addCalendar('Boss', { backgroundColor: '#0b8043', shared: true })
})

afterAll(() => {
  vi.unstubAllGlobals()
  rmSync(dir, { recursive: true, force: true })
})

test('a connection signed in to sync only cannot read: it offers the second sign-in, not a list', async () => {
  const { end } = await signIn(false, GOOGLE_SIGN_IN_SCOPE)
  expect(end.ok).toBe(true)
  value(await calendars.saveChoices(actor, 'google', { calendars: {}, sendNew: true, shown: ['me@gmail.example'] }))
  expect(await status()).toMatchObject({ reads: false, accountCalendars: [], choices: { shown: [] }, readAt: null })
})

test('the second sign-in asks to read; unticked on Google’s page, it ends no-read and syncing goes on', async () => {
  const { address, end } = await signIn(true, GOOGLE_SIGN_IN_SCOPE)
  expect((address.searchParams.get('scope') ?? '').split(' ')).toEqual(expect.arrayContaining([...GOOGLE_READ_SCOPES]))
  expect(end).toEqual({ ok: false, error: { failure: 'no-read', connection: 'google' } })
  const after = await status()
  expect(after.connectedAt).not.toBeNull()
  expect(after.reads).toBe(false)
})

test('allowed, it lists the account’s own calendars, without the planner’s copies or what others shared', async () => {
  const { end } = await signIn(true, GOOGLE_READ_SIGN_IN_SCOPE)
  expect(end).toEqual({ ok: true, value: { connection: 'google' } })
  value(await calendars.sync(actor, 'google'))
  const { calendars: copies, accountCalendars } = await status()
  expect(copies).toBeGreaterThan(0)
  expect(accountCalendars).toEqual([{ id: 'me@gmail.example', name: 'me@gmail.example', color: '#039be5', main: true }])
  // Every later sign-in asks to read too, so signing in again never loses it.
  const again = new URL(value(await calendars.connectAddress(actor, 'google', CALLBACK, 'google')))
  expect(again.searchParams.get('scope')).toBe(GOOGLE_READ_SIGN_IN_SCOPE)
})

test('a shown calendar’s events are kept in the plan’s folder and drawn as another calendar, read-only', async () => {
  value(await calendars.saveChoices(actor, 'google', { calendars: {}, sendNew: true, shown: ['me@gmail.example'] }))
  expect(readFileSync(join(dir, 'account-calendars.json'), 'utf8')).toMatch(/^\{\n {2}"google": \{/)
  const writes = google.writes
  const shown = value(await others.shown(actor, WEEK.from, WEEK.to))
  expect(shown.calendars.map((c) => c.name)).toEqual(['me@gmail.example'])
  expect(shown.events).toMatchObject([{ title: 'Стоматолог', s: parseLocal('2026-12-15T10:00') }])
  expect(google.writes).toBe(writes)
  expect(await ports.syncState.accountRead(DEFAULT_PLAN, 'google')).toMatchObject({ error: undefined, failed: [] })
})
