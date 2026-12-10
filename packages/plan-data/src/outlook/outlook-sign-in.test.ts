import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { LOCAL_ACTOR, createPlanServices, type Result } from '@lc/plan-service'
import { afterAll, beforeAll, expect, test, vi } from 'vitest'

import { outlookConnector } from '.'
import { bundledPlan } from '../fs'
import { localPorts } from '../local'
import { FakeOutlook } from './fake-outlook'

const dir = mkdtempSync(join(tmpdir(), 'lc-outlook-sign-in-'))
const outlook = new FakeOutlook()
const ports = localPorts({ dir, env: {} })
const { plans, calendars } = createPlanServices(ports)
const actor = LOCAL_ACTOR
const CALLBACK = 'http://localhost:3000/api/outlook/callback'

function value<T>(result: Result<T, unknown>): T {
  if (!result.ok) throw new Error(`The call failed: ${JSON.stringify(result.error)}`)
  return result.value
}

beforeAll(async () => {
  vi.stubGlobal('fetch', outlook.fetch)
  writeFileSync(join(dir, 'plan.json'), `${JSON.stringify(bundledPlan, null, 2)}\n`)
  value(await plans.rebuild(actor))
})

afterAll(() => {
  vi.unstubAllGlobals()
  rmSync(dir, { recursive: true, force: true })
})

/** Starts a sign-in with the client and answers with the state Microsoft would send back. */
async function signIn(secret: string): Promise<string> {
  value(await calendars.saveClient(actor, 'outlook', '00000000-aaaa-bbbb-cccc-000000000000', secret))
  const address = new URL(value(await calendars.connectAddress(actor, 'outlook', CALLBACK, null)))
  return address.searchParams.get('state') ?? ''
}

test("Microsoft's sign-in refusals the planner can explain are named by their AADSTS code", () => {
  const of = outlookConnector.signInProblemOf
  const multi = "AADSTS50194: Application 'a'(Mine) is not configured as a multi-tenant application. Usage of …"
  expect(of?.('invalid_request', multi)).toBe('one-directory')
  expect(of?.('invalid_client', 'AADSTS7000215: Invalid client secret provided. Ensure …')).toBe('secret-id')
  expect(of?.('invalid_client', 'AADSTS7000222: The provided client secret keys are expired.')).toBe('secret-expired')
  expect(of?.('invalid_request', 'AADSTS90002: Tenant not found.')).toBeNull()
  expect(of?.('server_error', '')).toBeNull()
})

test('a single-directory app registration, refused on the sign-in page, ends one-directory', async () => {
  const state = await signIn('secret')
  const description =
    "AADSTS50194: Application 'a'(Mine) is not configured as a multi-tenant application.\r\nTrace ID: t"
  expect(
    await calendars.finishConnect(actor, 'outlook', { code: null, state, error: 'invalid_request', description }),
  ).toEqual({ ok: false, error: { failure: 'one-directory', connection: 'outlook' } })
})

test("the secret's ID pasted for the secret is refused at the exchange and ends secret-id", async () => {
  outlook.secret = 'the-value'
  const state = await signIn('the-secret-id')
  expect(
    await calendars.finishConnect(actor, 'outlook', { code: 'code', state, error: null, description: null }),
  ).toEqual({ ok: false, error: { failure: 'secret-id', connection: 'outlook' } })
  expect(value(await calendars.status(actor, 'outlook'))).toMatchObject({ connectedAt: null, signInError: null })

  const again = await signIn('the-value')
  value(await calendars.finishConnect(actor, 'outlook', { code: 'code', state: again, error: null, description: null }))
  expect(value(await calendars.status(actor, 'outlook')).connectedAt).toBeTypeOf('number')
})
