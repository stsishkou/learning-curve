import { solveLp } from '@lc/plan-data/highs'
import { LOCAL_ACTOR, createPlanServices, type PlanServices } from '@lc/plan-service'
import { createMemoryPorts, type MemoryPortsOptions } from '@lc/plan-service/testing'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { expect, test } from 'vitest'

import { createMcpServer } from './server'

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

async function connected(
  options: MemoryPortsOptions = {},
  services: PlanServices = createPlanServices(createMemoryPorts(options)),
): Promise<Client> {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
  await createMcpServer(services, LOCAL_ACTOR).connect(serverSide)
  const client = new Client({ name: 'test', version: '1' })
  await client.connect(clientSide)
  return client
}

test('the same tools as before', async () => {
  const client = await connected()
  const { tools } = await client.listTools()
  expect(tools.map((t) => t.name)).toEqual([
    'get_guide',
    'get_plan',
    'get_accuracy',
    'get_notes',
    'preview_update',
    'apply_update',
    'rebalance_calendar',
  ])
})

test('apply_update on a read-only host is refused with the reason', async () => {
  const client = await connected({ writable: false })
  const answer = await client.callTool({
    name: 'apply_update',
    arguments: { changes: [{ type: 'plan.rename', title: 'X' }] },
  })
  expect(answer.isError).toBe(true)
  expect(JSON.stringify(answer.content)).toContain('The plan is read-only here')
})

test('get_notes reads the notes, of every session, of a calendar or of one session', async () => {
  const services = createPlanServices(createMemoryPorts())
  const appended = await services.notes.append(LOCAL_ACTOR, 'certs-016@learning-curve', 'next', 'start at §4', {
    locale: 'en',
  })
  expect(appended.ok).toBe(true)
  const client = await connected({}, services)
  const all = await client.callTool({ name: 'get_notes', arguments: {} })
  const every = JSON.stringify(all.content)
  expect(every).toContain('start at §4')
  expect(every).toContain('Деплой агентов ADK (2/3)')
  const other = await client.callTool({ name: 'get_notes', arguments: { calendar: 'nothing' } })
  expect(JSON.stringify(other.content)).not.toContain('start at §4')
  const one = await client.callTool({ name: 'get_notes', arguments: { uid: 'certs-016@learning-curve' } })
  expect(JSON.stringify(one.content)).toContain('## Next')
})

test('rebalance_calendar with further courses answers one update naming them all, and a report per course', async () => {
  const client = await connected({ solve: solveLp, now: Date.parse('2027-01-04T05:00:00Z') })
  const answer = await client.callTool({
    name: 'rebalance_calendar',
    arguments: {
      calendar: 'hfllm',
      from: '2027-01-04',
      mode: 'rhythm',
      perDay: 2,
      also: [{ calendar: 'hfagents', mode: 'rhythm', perDay: 1 }],
    },
  })
  expect(answer.isError).toBeFalsy()
  const text = Array.isArray(answer.content)
    ? answer.content.map((c: unknown) => (isRecord(c) && typeof c.text === 'string' ? c.text : '')).join('')
    : ''
  const body: unknown = JSON.parse(text)
  expect(body).toMatchObject({
    courses: [{ calendar: 'hfllm' }, { calendar: 'hfagents' }],
    update: { changes: [{ type: 'events.move', calendar: 'hfllm', calendars: ['hfllm', 'hfagents'] }] },
  })
}, 60_000)
