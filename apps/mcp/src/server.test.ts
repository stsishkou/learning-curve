import { LOCAL_ACTOR, createPlanServices, type PlanServices } from '@lc/plan-service'
import { createMemoryPorts, type MemoryPortsOptions } from '@lc/plan-service/testing'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { expect, test } from 'vitest'

import { createMcpServer } from './server'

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
