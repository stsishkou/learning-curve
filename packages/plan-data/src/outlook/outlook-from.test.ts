import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { parseLocal } from '@lc/plan-domain'
import { LOCAL_ACTOR, createPlanServices, type Result } from '@lc/plan-service'
import { afterAll, beforeAll, expect, test, vi } from 'vitest'

import { bundledPlan } from '../fs'
import { localPorts } from '../local'
import { FakeOutlook } from './fake-outlook'

const dir = mkdtempSync(join(tmpdir(), 'lc-outlook-from-'))
const outlook = new FakeOutlook()
const ports = localPorts({ dir, env: {} })
const { plans, calendars, others } = createPlanServices(ports)
const actor = LOCAL_ACTOR
const CALLBACK = 'http://localhost:3000/api/outlook/callback'
const WEEK = { from: parseLocal('2026-12-14T00:00'), to: parseLocal('2026-12-21T00:00') }
const at = (wall: string) => ({ dateTime: `${wall}:00.0000000`, timeZone: 'Belarus Standard Time' })

function value<T>(result: Result<T, unknown>): T {
  if (!result.ok) throw new Error(`The call failed: ${JSON.stringify(result.error)}`)
  return result.value
}

const status = async () => value(await calendars.status(actor, 'outlook'))
let main = ''

beforeAll(async () => {
  vi.stubGlobal('fetch', outlook.fetch)
  writeFileSync(join(dir, 'plan.json'), `${JSON.stringify(bundledPlan, null, 2)}\n`)
  value(await plans.rebuild(actor))
  value(await calendars.saveClient(actor, 'outlook', '00000000-aaaa-bbbb-cccc-000000000000', 'secret'))
  main = outlook.addCalendar('Calendar', { color: '#0078d4', main: true })
  outlook.addEvent(main, { subject: 'Стендап', start: at('2026-12-15T10:00'), end: at('2026-12-15T10:30') })
  outlook.addEvent(main, {
    subject: 'Обед',
    start: at('2026-12-15T13:00'),
    end: at('2026-12-15T14:00'),
    showAs: 'free',
  })
  outlook.addCalendar('Boss', { color: '#107c10', shared: true })
})

afterAll(() => {
  vi.unstubAllGlobals()
  rmSync(dir, { recursive: true, force: true })
})

test('Outlook reads with the sign-in it syncs with: the first sign-in lists the account’s own calendars', async () => {
  const address = new URL(value(await calendars.connectAddress(actor, 'outlook', CALLBACK, null)))
  const state = address.searchParams.get('state') ?? ''
  expect(await calendars.finishConnect(actor, 'outlook', { code: 'c', state, error: null, description: null })).toEqual(
    {
      ok: true,
      value: { connection: 'outlook' },
    },
  )
  expect(await status()).toMatchObject({
    reads: true,
    accountCalendars: [{ id: main, name: 'Calendar', color: '#0078d4', main: true }],
  })
})

test('a shown calendar blocks with its busy events; a free one is drawn and takes no time', async () => {
  value(await calendars.saveChoices(actor, 'outlook', { calendars: {}, sendNew: true, shown: [main] }))
  const shown = value(await others.shown(actor, WEEK.from, WEEK.to))
  expect(shown.events.map((e) => [e.title, e.free ?? false])).toEqual([
    ['Стендап', false],
    ['Обед', true],
  ])
  // The planner's copies are made beside it, and never offered as the person's own.
  value(await calendars.sync(actor, 'outlook'))
  const { calendars: copies, accountCalendars } = await status()
  expect(copies).toBeGreaterThan(0)
  expect(accountCalendars.map((c) => c.name)).toEqual(['Calendar'])
})
