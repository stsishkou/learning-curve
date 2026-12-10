import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { itemAt } from '@lc/plan-domain/fixtures'
import { LOCAL_ACTOR, createPlanServices, type Result } from '@lc/plan-service'
import { afterAll, beforeAll, expect, test, vi } from 'vitest'

import { bundledPlan } from '../fs'
import { localPorts } from '../local'
import { FakeOutlook } from './fake-outlook'

const dir = mkdtempSync(join(tmpdir(), 'lc-outlook-names-'))
const outlook = new FakeOutlook()
const ports = localPorts({ dir, env: {} })
const { plans, calendars } = createPlanServices(ports)
const actor = LOCAL_ACTOR

function value<T>(result: Result<T, unknown>): T {
  if (!result.ok) throw new Error(`The call failed: ${JSON.stringify(result.error)}`)
  return result.value
}

const readPlan = async () => value(await plans.read(actor))
const sync = async () => value(await calendars.sync(actor, 'outlook'))
const names = () => [...outlook.calendars.values()]

beforeAll(async () => {
  vi.stubGlobal('fetch', outlook.fetch)
  writeFileSync(join(dir, 'plan.json'), `${JSON.stringify(bundledPlan, null, 2)}\n`)
  value(await plans.rebuild(actor))
  value(await calendars.saveClient(actor, 'outlook', '00000000-aaaa-bbbb-cccc-000000000000', 'secret'))
  const address = new URL(value(await calendars.connectAddress(actor, 'outlook', 'http://localhost/cb')))
  value(
    await calendars.finishConnect(actor, 'outlook', {
      code: 'code',
      state: address.searchParams.get('state') ?? '',
      error: null,
      description: null,
    }),
  )
})

afterAll(() => {
  vi.unstubAllGlobals()
  rmSync(dir, { recursive: true, force: true })
})

test('a calendar name Outlook already has stops the round with that name; the calendars made before stay', async () => {
  const plan = await readPlan()
  const taken = itemAt(plan.calendars, 2).name
  outlook.calendars.set('own-1', taken)

  const stopped = await sync()
  expect(stopped).toMatchObject({ error: 'name-taken', errorCalendar: taken })
  expect(stopped.calendars).toBeGreaterThan(0)

  // The person removes their own calendar; the next round makes the plan's, and none of the others twice.
  outlook.calendars.delete('own-1')
  expect(await sync()).toMatchObject({ error: null, errorCalendar: null, calendars: plan.calendars.length })
  expect(names().toSorted()).toEqual(plan.calendars.map((c) => c.name).toSorted())
})

test('renaming a plan calendar to a name Outlook already has stops the round with the new name', async () => {
  const plan = await readPlan()
  const calendar = itemAt(plan.calendars, 0)
  outlook.calendars.set('own-2', 'Work')
  value(await plans.apply(actor, [{ type: 'calendar.save', id: calendar.id, name: 'Work', color: calendar.color }]))
  expect(await sync()).toMatchObject({ error: 'name-taken', errorCalendar: 'Work' })
})
