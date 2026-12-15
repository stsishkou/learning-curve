import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { itemAt } from '@lc/plan-domain/fixtures'
import { DEFAULT_PLAN, LOCAL_ACTOR, createPlanServices, type Result } from '@lc/plan-service'
import { afterAll, beforeAll, expect, test, vi } from 'vitest'

import { bundledPlan } from '../fs'
import { localPorts } from '../local'
import { FakeOutlook } from './fake-outlook'

const dir = mkdtempSync(join(tmpdir(), 'lc-outlook-calendars-'))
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
async function planEvents() {
  const { events } = await readPlan()
  return events
}
/** The events Outlook holds in calendar `id` */
const inCalendar = (id: string) => [...outlook.stored.values()].filter((s) => s.calendar === id)

async function connect() {
  const address = new URL(value(await calendars.connectAddress(actor, 'outlook', 'http://localhost/cb', null)))
  const state = address.searchParams.get('state') ?? ''
  return value(await calendars.finishConnect(actor, 'outlook', { code: 'code', state, error: null, description: null }))
}

beforeAll(async () => {
  vi.stubGlobal('fetch', outlook.fetch)
  writeFileSync(join(dir, 'plan.json'), `${JSON.stringify(bundledPlan, null, 2)}\n`)
  value(await plans.rebuild(actor))
  value(await calendars.saveClient(actor, 'outlook', '00000000-aaaa-bbbb-cccc-000000000000', 'secret'))
  await connect()
})

afterAll(() => {
  vi.unstubAllGlobals()
  rmSync(dir, { recursive: true, force: true })
})

test('a calendar name Outlook already has stops the round with that name; the calendars made before stay', async () => {
  const plan = await readPlan()
  const taken = itemAt(plan.calendars, 2).name
  outlook.calendars.set('own-1', taken)

  // The first round, when the choice of the new connection is saved.
  const stopped = value(await calendars.saveChoices(actor, 'outlook', { calendars: {}, sendNew: true, shown: [] }))
  expect(stopped).toMatchObject({ error: 'name-taken', errorCalendar: taken })
  expect(stopped.calendars).toBeGreaterThan(0)
  // The planner never writes into a calendar it did not make.
  expect(inCalendar('own-1')).toEqual([])

  // The person removes their own calendar: the plan does not change, the next round makes the plan's calendar,
  // and none of the others twice.
  outlook.calendars.delete('own-1')
  expect(await sync()).toMatchObject({ error: null, errorCalendar: null, calendars: plan.calendars.length })
  expect(names().toSorted()).toEqual(plan.calendars.map((c) => c.name).toSorted())
  expect(await planEvents()).toEqual(plan.events)
})

test('a calendar the planner made, deleted in Outlook, is made again by the next round with its events', async () => {
  const plan = await readPlan()
  const calendar = itemAt(plan.calendars, 0)
  const kept = await ports.syncState.calendarSync(DEFAULT_PLAN, 'outlook')
  outlook.removeCalendar(kept.calendars[calendar.id]?.id ?? '')

  expect(await sync()).toMatchObject({ error: null, calendars: plan.calendars.length, events: plan.events.length })
  expect(names().filter((name) => name === calendar.name)).toHaveLength(1)
  expect(outlook.live()).toHaveLength(plan.events.length)
  expect(await planEvents()).toEqual(plan.events)
})

test('disconnecting leaves the plan and the calendars in Outlook as they are; connecting again picks them up', async () => {
  const plan = await readPlan()
  const before = names()
  expect(value(await calendars.disconnect(actor, 'outlook')).connectedAt).toBeNull()
  expect(names()).toEqual(before)
  expect(await planEvents()).toEqual(plan.events)

  // The same account, signed in again as a new one, is the same connection with its choice.
  expect(await connect()).toEqual({ connection: 'outlook' })
  const writes = outlook.writes
  expect(await sync()).toMatchObject({ error: null, calendars: plan.calendars.length })
  expect(names()).toEqual(before)
  expect(outlook.writes).toBe(writes)
})

test('renaming a plan calendar to a name Outlook already has stops the round with the new name', async () => {
  const plan = await readPlan()
  const calendar = itemAt(plan.calendars, 0)
  outlook.calendars.set('own-2', 'Work')
  value(await plans.apply(actor, [{ type: 'calendar.save', id: calendar.id, name: 'Work', color: calendar.color }]))
  expect(await sync()).toMatchObject({ error: 'name-taken', errorCalendar: 'Work' })
})
