import { parseLocal } from '@lc/plan-domain'
import { choicesOf, LEGACY_CHOICES, parseAccountRead, parseCalendarSync } from '@lc/plan-domain/sync'
import { expect, test, vi } from 'vitest'

import { DEFAULT_PLAN, LOCAL_ACTOR } from '../../actor'
import type { CalendarConnection, PlanPorts } from '../../ports'
import type { Result } from '../../result'
import { createMemoryAccount, createMemoryPorts } from '../../testing'
import { createPlanServices } from '../create'
import { otherBlocks } from '../others'

const actor = LOCAL_ACTOR
const MINUTE = 60_000

function value<T>(result: Result<T, unknown>): T {
  if (!result.ok) throw new Error(`The call failed: ${JSON.stringify(result.error)}`)
  return result.value
}

const nothing = (): void => undefined
const later = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))

/** A promise and the call that resolves it. */
function deferred() {
  let resolve = nothing
  const promise = new Promise<void>((done) => {
    resolve = done
  })
  return { promise, resolve: () => resolve() }
}

const STRETCH = { from: parseLocal('2026-12-14T00:00'), to: parseLocal('2026-12-21T00:00') }

/**
 * Outlook connected as `me@work.example` over an account in memory: its default calendar with a standup, a birthdays
 * calendar, and the planner's own copy "AI Journey", which the connection's sync knows. The clock stands still until
 * a test moves it.
 */
async function reading(options: { reads?: boolean; writable?: boolean } = {}) {
  const memory = createMemoryPorts({ writable: options.writable ?? true })
  const account = createMemoryAccount()
  const [main = '', birthdays = '', copy = ''] = await account.seed([
    {
      name: 'Calendar',
      color: '#0078d4',
      main: true,
      events: [
        { title: 'Standup', start: '2026-12-15T10:00', end: '2026-12-15T10:30' },
        { title: 'Lunch', start: '2026-12-15T13:00', end: '2026-12-15T14:00', free: true },
      ],
    },
    { name: 'Birthdays', events: [{ title: 'Mum', start: '2026-12-17', end: '2026-12-18' }] },
    { name: 'AI Journey' },
  ])
  const clock = { now: Date.parse('2026-12-15T07:00:00Z') }
  let connectedAt: number | null = 1
  const connection = (): CalendarConnection => ({
    id: 'outlook',
    provider: 'outlook',
    account: 'me@work.example',
    connectedAt,
    reads: options.reads ?? true,
  })
  const listed = vi.fn(account.reader.calendars)
  const read = vi.fn(account.reader.events)
  const ports: PlanPorts = {
    ...memory,
    connectors: {
      ...memory.connectors,
      outlook: { ...memory.connectors.outlook, reader: () => ({ calendars: listed, events: read }) },
    },
    calendarSignIn: {
      ...memory.calendarSignIn,
      connections: () => Promise.resolve([connection()]),
      disconnect: () => {
        connectedAt = null
        return Promise.resolve()
      },
    },
    calendarTokens: { token: () => Promise.resolve('token') },
    clock: { now: () => clock.now },
  }
  await memory.syncState.saveCalendarSync(DEFAULT_PLAN, 'outlook', {
    ...parseCalendarSync(null),
    calendars: { 'ai-journey': { id: copy, summary: 'AI Journey' } },
    choices: { ...LEGACY_CHOICES },
  })
  const services = createPlanServices(ports)
  const show = async (ids: readonly string[]) =>
    value(await services.calendars.saveChoices(actor, 'outlook', { calendars: {}, sendNew: true, shown: ids }))
  return { ...services, ports, account, clock, listed, read, show, ids: { main, birthdays, copy } }
}

test('a save that shows calendars reads them at once; the list leaves out the copies the planner made there', async () => {
  const { show, others, ids } = await reading()
  const status = await show([ids.main])
  expect(status.choices.shown).toEqual([ids.main])
  expect(status.readAt).toBeTypeOf('number')
  expect(status.accountCalendars.map((c) => c.name)).toEqual(['Calendar', 'Birthdays'])
  expect(value(await others.shown(actor, STRETCH.from, STRETCH.to))).toEqual({
    calendars: [
      {
        key: `outlook/${ids.main}`,
        connection: 'outlook',
        provider: 'outlook',
        account: 'me@work.example',
        name: 'Calendar',
        color: '#0078d4',
      },
    ],
    events: [
      {
        title: 'Standup',
        s: parseLocal('2026-12-15T10:00'),
        e: parseLocal('2026-12-15T10:30'),
        calendar: `outlook/${ids.main}`,
      },
      {
        title: 'Lunch',
        s: parseLocal('2026-12-15T13:00'),
        e: parseLocal('2026-12-15T14:00'),
        free: true,
        calendar: `outlook/${ids.main}`,
      },
    ],
  })
})

test('a tick on a copy of the plan is never shown, and one for a connection that cannot read is not kept', async () => {
  const echo = await reading()
  await echo.show([echo.ids.copy])
  expect(value(await echo.others.shown(actor, STRETCH.from, STRETCH.to)).calendars).toEqual([])

  const unread = await reading({ reads: false })
  const status = await unread.show([unread.ids.main])
  expect(status).toMatchObject({ reads: false, readAt: null, choices: { shown: [] } })
  expect(unread.listed).not.toHaveBeenCalled()
})

test('Sync now reads at most once a minute; the server cycle leaves alone a read under five minutes old', async () => {
  const { show, calendars, clock, listed, ids } = await reading()
  await show([ids.main])
  expect(listed).toHaveBeenCalledTimes(1)
  value(await calendars.sync(actor, 'outlook'))
  expect(listed).toHaveBeenCalledTimes(1)
  clock.now += MINUTE
  value(await calendars.sync(actor, 'outlook'))
  expect(listed).toHaveBeenCalledTimes(2)
  clock.now += 4 * MINUTE
  await calendars.readAll(actor)
  expect(listed).toHaveBeenCalledTimes(2)
  clock.now += MINUTE
  await calendars.readAll(actor)
  expect(listed).toHaveBeenCalledTimes(3)
})

test('reads asked for at once share one read of the account', async () => {
  const { show, calendars, clock, listed, ids } = await reading()
  await show([ids.main])
  clock.now += 5 * MINUTE
  await Promise.all([calendars.readAll(actor), calendars.readAll(actor), calendars.sync(actor, 'outlook')])
  expect(listed).toHaveBeenCalledTimes(2)
})

test('a save made while a read runs reads again after it, so the calendars it shows are read', async () => {
  const { show, calendars, others, clock, listed, account, ports, ids } = await reading()
  await show([ids.main])
  clock.now += 5 * MINUTE
  const entered = deferred()
  const held = deferred()
  listed.mockImplementationOnce(async () => {
    entered.resolve()
    await held.promise
    return account.reader.calendars()
  })
  const cycle = calendars.readAll(actor)
  // The cycle's read has taken the shown calendars and waits on the account's list.
  await entered.promise
  const saved = show([ids.main, ids.birthdays])
  await vi.waitFor(async () => {
    const sync = await ports.syncState.calendarSync(DEFAULT_PLAN, 'outlook')
    expect(choicesOf(sync).shown).toContain(ids.birthdays)
  })
  // Everything in memory answers at once: one turn later the save has asked for its read.
  await new Promise((done) => setTimeout(done, 0))
  held.resolve()
  await cycle
  const status = await saved
  expect(status.choices.shown).toEqual([ids.main, ids.birthdays])
  expect(value(await others.shown(actor, STRETCH.from, STRETCH.to)).events.map((e) => e.title)).toContain('Mum')
  expect(listed).toHaveBeenCalledTimes(3)
})

test('a read that fails keeps the events read before, still shown, and says what failed', async () => {
  const { show, calendars, others, account, clock, ids } = await reading()
  await show([ids.main, ids.birthdays])
  account.fail(new TypeError('fetch failed'))
  clock.now += 5 * MINUTE
  await calendars.readAll(actor)
  expect(value(await calendars.status(actor, 'outlook'))).toMatchObject({ readError: 'offline' })
  expect(value(await others.shown(actor, STRETCH.from, STRETCH.to)).events.map((e) => e.title)).toEqual([
    'Standup',
    'Lunch',
    'Mum',
  ])

  account.fail(null)
  await account.drop(ids.birthdays)
  clock.now += 5 * MINUTE
  await calendars.readAll(actor)
  const status = value(await calendars.status(actor, 'outlook'))
  expect(status).toMatchObject({ readError: null, readFailed: [], readGone: [ids.birthdays] })
  // The gone calendar keeps its name, so the dialog can say which one it was.
  expect(status.accountCalendars.map((c) => c.name)).toContain('Birthdays')
  expect(value(await others.shown(actor, STRETCH.from, STRETCH.to)).events.map((e) => e.title)).toContain('Mum')
})

test('the other calendars are the owner’s alone: none where the plan is read-only, none once signed out', async () => {
  const readOnly = await reading({ writable: false })
  await readOnly.ports.syncState.saveCalendarSync(DEFAULT_PLAN, 'outlook', {
    ...parseCalendarSync(null),
    choices: { ...LEGACY_CHOICES, shown: [readOnly.ids.main] },
  })
  await readOnly.calendars.readAll(actor)
  expect(readOnly.listed).not.toHaveBeenCalled()
  expect(value(await readOnly.others.shown(actor, STRETCH.from, STRETCH.to))).toEqual({ calendars: [], events: [] })
  // A read the owner's server kept is no reader's to see: neither the calendars' names nor what failed.
  await readOnly.ports.syncState.saveAccountRead(DEFAULT_PLAN, 'outlook', {
    ...parseAccountRead(null),
    calendars: [{ id: readOnly.ids.main, name: 'Calendar', color: '#0078d4', main: true }],
    readAt: readOnly.clock.now,
    error: 'offline',
    failed: [readOnly.ids.main],
  })
  for (const status of [
    value(await readOnly.calendars.status(actor, 'outlook')),
    ...value(await readOnly.calendars.statuses(actor)),
  ]) {
    expect(status).toMatchObject({ accountCalendars: [], readError: null, readFailed: [], readGone: [] })
  }

  const owner = await reading()
  await owner.show([owner.ids.main])
  const kept = await owner.ports.syncState.accountRead(DEFAULT_PLAN, 'outlook')
  expect(kept.calendars).not.toEqual([])
  const signedOut = value(await owner.calendars.disconnect(actor, 'outlook'))
  // Nothing read from the account stays on disk once it is signed out: names, titles and times go.
  expect(await owner.ports.syncState.accountRead(DEFAULT_PLAN, 'outlook')).toEqual(parseAccountRead(null))
  expect(signedOut.accountCalendars).toEqual([])
  expect(value(await owner.others.shown(actor, STRETCH.from, STRETCH.to))).toEqual({ calendars: [], events: [] })
  expect(await otherBlocks(owner.ports, DEFAULT_PLAN, STRETCH.from, STRETCH.to)).toEqual([])
  // The choice stays for a reconnect.
  expect(signedOut.choices.shown).toEqual([owner.ids.main])
})

test('showing calendars and reading them is no change of the plan: its edits, history and revision stay', async () => {
  const { show, calendars, ports, clock, ids } = await reading()
  const before = await ports.plans.get(DEFAULT_PLAN)
  const revision = await ports.plans.revision(DEFAULT_PLAN)
  await show([ids.main])
  clock.now += 5 * MINUTE
  await calendars.readAll(actor)
  const after = await ports.plans.get(DEFAULT_PLAN)
  expect(after?.edits).toEqual(before?.edits)
  expect(after?.history).toEqual(before?.history)
  expect(await ports.plans.revision(DEFAULT_PLAN)).toEqual(revision)
})

test('a sign-in asked to read that came back without reading ends no-read, the connection kept', async () => {
  const { ports } = await reading({ reads: false })
  const { calendars } = createPlanServices({
    ...ports,
    calendarSignIn: {
      ...ports.calendarSignIn,
      pending: () => Promise.resolve({ connection: 'outlook', reads: true }),
      finishConnect: (provider) =>
        Promise.resolve({ id: 'outlook', provider, account: 'me@work.example', connectedAt: 2, reads: false }),
    },
  })
  expect(
    await calendars.finishConnect(actor, 'outlook', { code: 'c', state: 's', error: null, description: null }),
  ).toEqual({ ok: false, error: { failure: 'no-read', connection: 'outlook' } })
})

test('a sign-in answers once the account is listed, and reads the events of its shown calendars after', async () => {
  const { ports, show, read, account, clock, ids } = await reading()
  await show([ids.main])
  const before = value(await createPlanServices(ports).calendars.status(actor, 'outlook')).readAt
  clock.now += MINUTE
  const held = deferred()
  read.mockImplementationOnce(async (calendar, from, to) => {
    await held.promise
    return account.reader.events(calendar, from, to)
  })
  const { calendars } = createPlanServices({
    ...ports,
    calendarSignIn: {
      ...ports.calendarSignIn,
      pending: () => Promise.resolve({ connection: 'outlook', reads: true }),
      finishConnect: (provider) =>
        Promise.resolve({ id: 'outlook', provider, account: 'me@work.example', connectedAt: 2, reads: true }),
    },
  })
  const finished = calendars.finishConnect(actor, 'outlook', { code: 'c', state: 's', error: null, description: null })
  const first = await Promise.race([finished, later(300).then(() => 'still reading')])
  expect(first).toEqual({ ok: true, value: { connection: 'outlook' } })
  const listedOnly = value(await calendars.status(actor, 'outlook'))
  expect(listedOnly.accountCalendars.map((c) => c.name)).toEqual(['Calendar', 'Birthdays'])
  expect(listedOnly.readAt).toBe(before)
  held.resolve()
  await vi.waitFor(async () => expect(value(await calendars.status(actor, 'outlook')).readAt).toBe(clock.now))
})

test('a sign-in that reads lists the account before it answers, so the dialog it comes back to has the list', async () => {
  const { ports, listed } = await reading()
  const { calendars } = createPlanServices({
    ...ports,
    calendarSignIn: {
      ...ports.calendarSignIn,
      pending: () => Promise.resolve({ connection: 'outlook', reads: true }),
      finishConnect: (provider) =>
        Promise.resolve({ id: 'outlook', provider, account: 'me@work.example', connectedAt: 2, reads: true }),
    },
  })
  expect(
    await calendars.finishConnect(actor, 'outlook', { code: 'c', state: 's', error: null, description: null }),
  ).toEqual({ ok: true, value: { connection: 'outlook' } })
  expect(listed).toHaveBeenCalledTimes(1)
  expect(value(await calendars.status(actor, 'outlook')).accountCalendars.map((c) => c.name)).toEqual([
    'Calendar',
    'Birthdays',
  ])
})
