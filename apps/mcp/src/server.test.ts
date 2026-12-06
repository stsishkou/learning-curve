import { fixtureNow } from '@lc/plan-domain/fixtures'
import { LOCAL_ACTOR, createPlanServices } from '@lc/plan-service'
import { createMemoryPorts, type MemoryPortsOptions } from '@lc/plan-service/testing'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { expect, test } from 'vitest'

import { createMcpServer } from './server'

async function connected(options: MemoryPortsOptions = {}): Promise<Client> {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
  const services = createPlanServices(createMemoryPorts({ now: fixtureNow, ...options }))
  await createMcpServer(services, LOCAL_ACTOR, () => fixtureNow).connect(serverSide)
  const client = new Client({ name: 'test', version: '1' })
  await client.connect(clientSide)
  return client
}

test('the tools, readers first and each writer after the reader it needs', async () => {
  const client = await connected()
  const { tools } = await client.listTools()
  expect(tools.map((t) => t.name)).toEqual([
    'get_guide',
    'get_plan',
    'get_accuracy',
    'get_history',
    'get_catch_up',
    'find_free_time',
    'preview_update',
    'apply_update',
    'undo_changes',
    'redo_changes',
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

test('apply_update is marked as a write that can remove, so a client asks the person before it runs', async () => {
  const client = await connected()
  const { tools } = await client.listTools()
  expect(tools.find((t) => t.name === 'apply_update')?.annotations).toMatchObject({
    readOnlyHint: false,
    destructiveHint: true,
  })
})

/** The days the events of a `get_plan` answer start on, in order. */
function startDays(answer: Awaited<ReturnType<Client['callTool']>>): string[] {
  const block: unknown = Array.isArray(answer.content) ? answer.content[0] : undefined
  const text =
    typeof block === 'object' && block !== null && 'text' in block && typeof block.text === 'string' ? block.text : '{}'
  const plan: unknown = JSON.parse(text)
  if (typeof plan !== 'object' || plan === null || !('events' in plan) || !Array.isArray(plan.events)) return []
  return plan.events
    .flatMap((e: unknown) =>
      typeof e === 'object' && e !== null && 'start' in e && typeof e.start === 'string' ? [e.start.slice(0, 10)] : [],
    )
    .toSorted()
}

test("get_plan without days answers the eight weeks from this week's Monday, not the whole plan", async () => {
  const client = await connected()
  const shown = startDays(await client.callTool({ name: 'get_plan', arguments: {} }))
  expect(shown.length).toBeGreaterThan(0)
  expect(shown.every((day) => day >= '2026-11-30' && day <= '2027-01-24')).toBe(true)
  expect(shown.at(-1)).not.toBe('2027-03-13')
})

test('get_plan from a day alone runs to the end of the plan', async () => {
  const client = await connected()
  const shown = startDays(await client.callTool({ name: 'get_plan', arguments: { from: '2026-11-01' } }))
  expect(shown.at(0)).toBe('2026-11-23')
  expect(shown.at(-1)).toBe('2027-03-13')
})

test('every tool with an output schema answers an object that fits it, which the client checks', async () => {
  const client = await connected()
  const { tools } = await client.listTools()
  const typed = tools.filter((t) => t.outputSchema).map((t) => t.name)
  expect(typed).toEqual([
    'get_accuracy',
    'get_history',
    'get_catch_up',
    'find_free_time',
    'preview_update',
    'apply_update',
    'undo_changes',
    'redo_changes',
    'rebalance_calendar',
  ])
  const rename = { changes: [{ type: 'plan.rename', title: 'Plan B' }] }
  const answers = await Promise.all([
    client.callTool({ name: 'get_accuracy', arguments: {} }),
    client.callTool({ name: 'preview_update', arguments: rename }),
    // Past the end of the plan, so nothing moves and no solver is needed.
    client.callTool({
      name: 'rebalance_calendar',
      arguments: { calendar: 'certs', from: '2027-06-01', mode: 'rhythm', perDay: 1 },
    }),
  ])
  answers.push(await client.callTool({ name: 'apply_update', arguments: rename }))
  for (const answer of answers) {
    expect(answer.isError).toBeFalsy()
    expect(answer.structuredContent).toBeTypeOf('object')
  }
  expect(answers.at(2)?.structuredContent).toMatchObject({ update: null, gain: { kind: 'nothing' } })
  expect(answers.at(3)?.structuredContent).toMatchObject({ ok: true, applied: 1 })
})

function structured(answer: Awaited<ReturnType<Client['callTool']>>): Record<string, unknown> {
  const content: unknown = answer.structuredContent
  return typeof content === 'object' && content !== null ? { ...content } : {}
}

test('an assistant reads the history, undoes its own change with the cursor it read, and redoes it', async () => {
  const client = await connected()
  await client.listTools()
  await client.callTool({ name: 'apply_update', arguments: { changes: [{ type: 'plan.rename', title: 'Plan B' }] } })
  const history = structured(await client.callTool({ name: 'get_history', arguments: {} }))
  expect(history).toMatchObject({ cursor: 1, total: 1, steps: [{ step: 1, kind: 'plan.rename', source: 'assistant' }] })

  const undone = await client.callTool({ name: 'undo_changes', arguments: { cursor: 1 } })
  expect(undone.isError).toBeFalsy()
  expect(structured(undone)).toMatchObject({ cursor: 0, steps: [{ step: 1, undone: true }], effect: { ok: true } })

  const stale = await client.callTool({ name: 'redo_changes', arguments: { cursor: 1 } })
  expect(stale.isError).toBe(true)
  expect(JSON.stringify(stale.content)).toContain('The history moved since it was read')

  const redone = await client.callTool({ name: 'redo_changes', arguments: { cursor: 0 } })
  expect(structured(redone)).toMatchObject({ cursor: 1, steps: [{ step: 1, undone: false }] })
})

test('undo with nothing to undo says so, and changes nothing', async () => {
  const client = await connected()
  const answer = await client.callTool({ name: 'undo_changes', arguments: { cursor: 0 } })
  expect(answer.isError).toBe(true)
  expect(JSON.stringify(answer.content)).toContain('Nothing to undo')
})

test('get_catch_up on a plan behind gives the verdict, then each way back as an update the plan takes', async () => {
  const client = await connected()
  await client.listTools()
  const report = structured(await client.callTool({ name: 'get_catch_up', arguments: {} }))
  expect(report).toMatchObject({ asIs: { onTrack: false }, options: [{ id: 'push' }, { id: 'squeeze' }] })
  const squeeze: unknown = Array.isArray(report.options) ? report.options.at(1) : null
  const update: unknown = typeof squeeze === 'object' && squeeze !== null && 'update' in squeeze ? squeeze.update : null
  if (typeof update !== 'object' || update === null) throw new Error('squeeze comes with an update')
  const preview = await client.callTool({ name: 'preview_update', arguments: { ...update } })
  expect(structured(preview)).toMatchObject({ ok: true })
})

const rename = (title: string) => ({ changes: [{ type: 'plan.rename', title }] })

test('an update applied with the revision its preview answered is stored; after another write it is refused', async () => {
  const client = await connected()
  await client.listTools()
  const first = structured(await client.callTool({ name: 'preview_update', arguments: rename('A') }))
  expect(first.revision).toBeTypeOf('string')
  const applied = await client.callTool({
    name: 'apply_update',
    arguments: { ...rename('A'), revision: first.revision },
  })
  expect(applied.isError).toBeFalsy()

  const second = structured(await client.callTool({ name: 'preview_update', arguments: rename('B') }))
  await client.callTool({ name: 'apply_update', arguments: rename('Meanwhile') })
  const late = await client.callTool({ name: 'apply_update', arguments: { ...rename('B'), revision: second.revision } })
  expect(late.isError).toBe(true)
  expect(JSON.stringify(late.content)).toContain('Preview it again')
})

/** The uid of the first open, single study session a `get_plan` answer holds. */
function openSession(answer: Awaited<ReturnType<Client['callTool']>>): string {
  const block: unknown = Array.isArray(answer.content) ? answer.content[0] : undefined
  const text =
    typeof block === 'object' && block !== null && 'text' in block && typeof block.text === 'string' ? block.text : '{}'
  const plan: unknown = JSON.parse(text)
  const events: unknown[] =
    typeof plan === 'object' && plan !== null && 'events' in plan && Array.isArray(plan.events) ? plan.events : []
  for (const e of events) {
    if (typeof e !== 'object' || e === null || !('uid' in e) || typeof e.uid !== 'string') continue
    if ('kind' in e && e.kind === 'study' && !('done' in e) && !('rrule' in e)) return e.uid
  }
  throw new Error('the plan has an open session')
}

test('find_free_time offers times for a length, and for an event each with the update that moves it', async () => {
  const client = await connected()
  await client.listTools()
  const found = structured(await client.callTool({ name: 'find_free_time', arguments: { minutes: 45, count: 2 } }))
  expect(found).toMatchObject({ minutes: 45, busy: 'none' })
  expect(Array.isArray(found.slots) && found.slots.length).toBe(2)

  const uid = openSession(await client.callTool({ name: 'get_plan', arguments: {} }))
  const moves = structured(await client.callTool({ name: 'find_free_time', arguments: { uid, count: 1 } }))
  const offer: unknown = Array.isArray(moves.slots) ? moves.slots.at(0) : null
  const update: unknown = typeof offer === 'object' && offer !== null && 'update' in offer ? offer.update : null
  if (typeof update !== 'object' || update === null) throw new Error('an offer for an event comes with its update')
  const preview = await client.callTool({ name: 'preview_update', arguments: { ...update } })
  expect(structured(preview)).toMatchObject({ ok: true })

  const refused = await client.callTool({ name: 'find_free_time', arguments: { uid: 'no-such-event' } })
  expect(refused.isError).toBe(true)
  expect(JSON.stringify(refused.content)).toContain('No event has the uid')
})

test('the prompts open a change, a week review and a catch-up, each with its data in it', async () => {
  const client = await connected()
  const { prompts } = await client.listPrompts()
  expect(prompts.map((p) => p.name)).toEqual(['change_plan', 'review_week', 'catch_up'])
  const opened = async (name: string, args: Record<string, string> = {}) => {
    const { messages } = await client.getPrompt({ name, arguments: args })
    const content = messages.at(0)?.content
    return content?.type === 'text' ? content.text : ''
  }
  expect(await opened('review_week', { week: '2026-11-26' })).toContain('"week":"2026-11-23"')
  expect(await opened('catch_up')).toContain('<catch-up>')
  expect(await opened('change_plan', { request: 'Move Friday' })).toContain('Move Friday')
})
