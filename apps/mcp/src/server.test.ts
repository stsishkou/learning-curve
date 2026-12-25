import { solveLp } from '@lc/plan-data/highs'
import { applyEdits, emptyEdits, isSession, type EventPatch, type PlanChange } from '@lc/plan-domain'
import { fixtureBase, fixtureNow, intakeCourses } from '@lc/plan-domain/fixtures'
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
  now?: () => number,
): Promise<Client> {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
  await createMcpServer(services, LOCAL_ACTOR, now).connect(serverSide)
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
    'get_history',
    'get_catch_up',
    'find_free_time',
    'add_to_note',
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
  expect(writers).toEqual(['add_to_note', 'apply_update', 'undo_changes', 'redo_changes'])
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

/** A client of a server that reads the fixture's clock, on a plan that has missed sessions. */
const atFixtureNow = (options: MemoryPortsOptions = {}) =>
  connected({ now: fixtureNow, ...options }, undefined, () => fixtureNow)

test('apply_update is marked as a write that can remove, so a client asks the person before it runs', async () => {
  const client = await atFixtureNow()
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
  const client = await atFixtureNow()
  const shown = startDays(await client.callTool({ name: 'get_plan', arguments: {} }))
  expect(shown.length).toBeGreaterThan(0)
  expect(shown.every((day) => day >= '2026-11-30' && day <= '2027-01-24')).toBe(true)
  expect(shown.at(-1)).not.toBe('2027-03-13')
})

test('get_plan from a day alone runs to the end of the plan', async () => {
  const client = await atFixtureNow()
  const shown = startDays(await client.callTool({ name: 'get_plan', arguments: { from: '2026-11-01' } }))
  expect(shown.at(0)).toBe('2026-11-23')
  expect(shown.at(-1)).toBe('2027-03-13')
})

test('every tool with an output schema answers an object that fits it, which the client checks', async () => {
  const client = await atFixtureNow()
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

test('an assistant reads the history, undoes its own change on the revision it read, and redoes it', async () => {
  const client = await atFixtureNow()
  await client.callTool({ name: 'apply_update', arguments: { changes: [{ type: 'plan.rename', title: 'Plan B' }] } })
  const history = structured(await client.callTool({ name: 'get_history', arguments: {} }))
  expect(history).toMatchObject({ cursor: 1, total: 1, steps: [{ step: 1, kind: 'plan.rename', source: 'assistant' }] })

  const undone = await client.callTool({ name: 'undo_changes', arguments: { revision: history.revision } })
  expect(undone.isError).toBeFalsy()
  expect(structured(undone)).toMatchObject({ cursor: 0, steps: [{ step: 1, undone: true }], effect: { ok: true } })

  const stale = await client.callTool({ name: 'redo_changes', arguments: { revision: history.revision } })
  expect(stale.isError).toBe(true)
  expect(JSON.stringify(stale.content)).toContain('changed since this was worked out')

  const read = structured(await client.callTool({ name: 'get_history', arguments: {} }))
  const redone = await client.callTool({ name: 'redo_changes', arguments: { revision: read.revision } })
  expect(structured(redone)).toMatchObject({ cursor: 1, steps: [{ step: 1, undone: false }] })
})

test('undo with nothing to undo says so, and changes nothing', async () => {
  const client = await atFixtureNow()
  const read = structured(await client.callTool({ name: 'get_history', arguments: {} }))
  const answer = await client.callTool({ name: 'undo_changes', arguments: { revision: read.revision } })
  expect(answer.isError).toBe(true)
  expect(JSON.stringify(answer.content)).toContain('Nothing to undo')
})

test('get_catch_up on a plan behind gives the verdict, then each way back as an update the plan takes', async () => {
  const client = await atFixtureNow()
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
  const client = await atFixtureNow()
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
  expect(JSON.stringify(late.content)).toContain('work it out again')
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
  const client = await atFixtureNow()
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
  const client = await atFixtureNow()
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
