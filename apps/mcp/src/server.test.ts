import { solveLp } from '@lc/plan-data/highs'
import { applyEdits, emptyEdits, isSession, type EventPatch, type PlanChange } from '@lc/plan-domain'
import { fixtureBase, intakeCourses } from '@lc/plan-domain/fixtures'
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

test('the tools it serves', async () => {
  const client = await connected()
  const { tools } = await client.listTools()
  expect(tools.map((t) => t.name)).toEqual([
    'get_guide',
    'get_plan',
    'get_accuracy',
    'get_forecast',
    'read_course',
    'get_notes',
    'get_brief',
    'get_knowledge',
    'add_to_note',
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

test("apply_update takes drafted goals and refuses to keep one: keeping is the person's answer", async () => {
  const services = createPlanServices(createMemoryPorts())
  const client = await connected({}, services)
  const uid = 'certs-016@learning-curve'
  const drafted = await client.callTool({
    name: 'apply_update',
    arguments: { changes: [{ type: 'goal.draft', goals: [{ uid, goal: 'агент развёрнут' }] }] },
  })
  expect(drafted.isError).toBeFalsy()
  const kept = await client.callTool({
    name: 'apply_update',
    arguments: { changes: [{ type: 'goal.decide', keep: [{ uid, goal: 'агент развёрнут' }], drop: [] }] },
  })
  expect(kept.isError).toBe(true)
  expect(JSON.stringify(kept.content)).toContain("goal.decide is the person's answer in the planner")
  const plan = await services.plans.read(LOCAL_ACTOR)
  const event = plan.ok ? plan.value.events.find((e) => e.uid === uid) : undefined
  expect(event?.goalDraft).toBe('агент развёрнут')
})

test('preview_update and apply_update refuse a goal written into a description: the goal is drafted', async () => {
  const services = createPlanServices(createMemoryPorts())
  const client = await connected({}, services)
  const uid = 'certs-016@learning-curve'
  const before = await services.plans.read(LOCAL_ACTOR)
  const description = before.ok ? (before.value.events.find((e) => e.uid === uid)?.description ?? '') : ''
  const changes = [
    { type: 'goal.draft', goals: [{ uid, goal: 'агент развёрнут' }] },
    { type: 'event.patch', uid, patch: { description: `${description}\nDone: агент развёрнут` } },
  ]
  for (const name of ['preview_update', 'apply_update']) {
    const answer = await client.callTool({ name, arguments: { changes } })
    expect(answer.isError, name).toBe(true)
    expect(JSON.stringify(answer.content), name).toContain('Change 2 (event.patch)')
    expect(JSON.stringify(answer.content), name).toContain('send goal.draft')
  }
  const after = await services.plans.read(LOCAL_ACTOR)
  expect(after.ok && after.value.events.find((e) => e.uid === uid)?.goalDraft).toBeFalsy()
})

test('preview_update and apply_update refuse a reset that would drop the goal the person kept', async () => {
  const services = createPlanServices(createMemoryPorts())
  const client = await connected({}, services)
  const uid = 'certs-016@learning-curve'
  const own: PlanChange = { type: 'event.patch', uid, patch: { description: 'Done: моя цель' } }
  const kept = await services.plans.apply(LOCAL_ACTOR, [own])
  expect(kept.ok).toBe(true)
  const changes = [{ type: 'event.patch', uid, patch: null }]
  for (const name of ['preview_update', 'apply_update']) {
    const answer = await client.callTool({ name, arguments: { changes } })
    expect(answer.isError, name).toBe(true)
    expect(JSON.stringify(answer.content), name).toContain('Change 1 (event.patch): patch: null')
  }
  const after = await services.plans.read(LOCAL_ACTOR)
  expect(after.ok && after.value.events.find((e) => e.uid === uid)?.description).toBe('Done: моя цель')
})

test('get_accuracy names no pace for a course with nothing left to forecast (SC-forecast-finished)', async () => {
  const every = fixtureBase.events.filter((e) => e.calendar === 'certs' && isSession(e))
  const events = Object.fromEntries(every.map((e): [string, EventPatch] => [e.uid, { done: true, actual: 90 }]))
  const client = await connected({ base: applyEdits(fixtureBase, { ...emptyEdits(), events }).plan })
  const answer = await client.callTool({ name: 'get_accuracy', arguments: { calendar: 'certs' } })
  const text = Array.isArray(answer.content)
    ? answer.content.map((c: unknown) => (isRecord(c) && typeof c.text === 'string' ? c.text : '')).join('')
    : ''
  const report: unknown = JSON.parse(text)
  const course: unknown = isRecord(report) && Array.isArray(report.courses) ? report.courses.at(0) : undefined
  expect(course).toMatchObject({ calendar: 'certs', forecastFinish: null, forecastBasis: null, range: null })
})

test('get_forecast names no chance while the history is thin, and no course without a deadline (FO-thin)', async () => {
  const client = await connected()
  const answer = await client.callTool({ name: 'get_forecast', arguments: {} })
  const text = Array.isArray(answer.content)
    ? answer.content.map((c: unknown) => (isRecord(c) && typeof c.text === 'string' ? c.text : '')).join('')
    : ''
  const report: unknown = JSON.parse(text)
  expect(report).toMatchObject({ minWeeks: 4 })
  const courses = isRecord(report) && Array.isArray(report.courses) ? report.courses : []
  for (const course of courses) expect(course).toMatchObject({ percent: null, advice: null })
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

test('get_brief answers the brief of a session and the question its end asks, and writes nothing', async () => {
  const services = createPlanServices(createMemoryPorts())
  const client = await connected({}, services)
  const answer = await client.callTool({ name: 'get_brief', arguments: { uid: 'certs-016@learning-curve' } })
  expect(answer.isError).toBeFalsy()
  expect(JSON.stringify(answer.content)).toContain('debrief')
  const missing = await client.callTool({ name: 'get_brief', arguments: { uid: 'nothing' } })
  expect(missing.isError).toBe(true)
  const list = await services.notes.list(LOCAL_ACTOR)
  expect(list.ok && list.value.notes).toEqual([])
})

test('get_knowledge names a state for every topic, one course at a time, and writes nothing (KNOW-agent)', async () => {
  const services = createPlanServices(createMemoryPorts())
  const client = await connected({}, services)
  const all = await client.callTool({ name: 'get_knowledge', arguments: {} })
  expect(all.isError).toBeFalsy()
  expect(JSON.stringify(all.content)).toContain('not-started')
  const one = await client.callTool({ name: 'get_knowledge', arguments: { calendar: 'nothing' } })
  expect(JSON.stringify(one.content)).toContain('[]')
  const list = await services.notes.list(LOCAL_ACTOR)
  expect(list.ok && list.value.notes).toEqual([])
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

test('add_to_note adds a line under its section, and no tool rewrites or clears a note', async () => {
  const services = createPlanServices(createMemoryPorts())
  const client = await connected({}, services)
  const added = await client.callTool({
    name: 'add_to_note',
    arguments: { uid: 'certs-016@learning-curve', section: 'questions', text: 'How are secrets passed?', locale: 'en' },
  })
  expect(added.isError).toBeFalsy()
  expect(JSON.stringify(added.content)).toContain('## Questions')
  const again = await client.callTool({
    name: 'add_to_note',
    arguments: { uid: 'certs-016@learning-curve', section: 'questions', text: 'And the region?' },
  })
  const view = await services.notes.session(LOCAL_ACTOR, 'certs-016@learning-curve')
  expect(view.ok && view.value.note?.markdown).toBe('## Questions\n\n- How are secrets passed?\n- And the region?\n')
  expect(again.isError).toBeFalsy()
  const { tools } = await client.listTools()
  const writers = tools.filter((t) => t.annotations?.readOnlyHint === false).map((t) => t.name)
  expect(writers).toEqual(['add_to_note', 'apply_update'])
  const bad = await client.callTool({
    name: 'add_to_note',
    arguments: { uid: 'certs-016@learning-curve', section: 'all', text: 'x' },
  })
  expect(bad.isError).toBe(true)
})

test('add_to_note on a read-only host is refused with the reason', async () => {
  const client = await connected({ writable: false })
  const answer = await client.callTool({
    name: 'add_to_note',
    arguments: { uid: 'certs-016@learning-curve', section: 'done', text: 'x' },
  })
  expect(answer.isError).toBe(true)
  expect(JSON.stringify(answer.content)).toContain('The plan is read-only here')
})

/** The JSON a tool answered in its text content. */
function bodyOf(content: unknown): unknown {
  const text = Array.isArray(content)
    ? content.map((c: unknown) => (isRecord(c) && typeof c.text === 'string' ? c.text : '')).join('')
    : ''
  return JSON.parse(text)
}

test('read_course answers the draft New course would get and stores nothing (IN-agent-preview)', async () => {
  const services = createPlanServices(createMemoryPorts())
  const before = await services.plans.read(LOCAL_ACTOR)
  const client = await connected({}, services)
  const answer = await client.callTool({ name: 'read_course', arguments: { url: intakeCourses.deepLearningAi } })
  expect(answer.isError).toBeFalsy()
  const read = bodyOf(answer.content)
  expect(read).toMatchObject({
    kind: 'draft',
    draft: { name: 'AI Agents in LangGraph' },
    pace: { basis: 'plan', pace: 1 },
    hours: [{ module: 'AI Agents in LangGraph', hours: 2 }],
  })
  expect(isRecord(read) ? read.modules : null).toContain('\n  Introduction — 6 мин')
  expect(await services.plans.read(LOCAL_ACTOR)).toEqual(before)

  const refused = await client.callTool({ name: 'read_course', arguments: { url: 'https://www.coursera.org/learn/x' } })
  expect(bodyOf(refused.content)).toMatchObject({ kind: 'refused', reason: 'terms', provider: 'Coursera' })
})
