import { isSession, type CalendarProvider, type PlanChange, type PlanEvent } from '@lc/plan-domain'
import { fixtureBase, fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import { FIRST_CHOICES, LEGACY_CHOICES, parseCalendarSync, type RemoteEvent, type Written } from '@lc/plan-domain/sync'
import { expect, test, vi } from 'vitest'

import { DEFAULT_PLAN, LOCAL_ACTOR } from '../../actor'
import {
  CalendarAuthError,
  CalendarNameTaken,
  type CalendarAdapter,
  type CalendarConnection,
  type CalendarConnector,
  type CalendarSignIn,
  type PlanPorts,
  type Saved,
} from '../../ports'
import { fail, ok, type Result } from '../../result'
import { createMemoryPorts, type MemoryPortsOptions } from '../../testing'
import { createPlanServices } from '../create'

const actor = LOCAL_ACTOR

function value<T>(result: Result<T, unknown>): T {
  if (!result.ok) throw new Error(`The call failed: ${JSON.stringify(result.error)}`)
  return result.value
}

/** Lets every round a save started in the background end: memory ports answer within the same tick. */
const settled = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

const nothing = () => undefined

function deferred() {
  let resolve: () => void = nothing
  const promise = new Promise<void>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

/**
 * A calendar app in memory, one store per account: what the sync wrote there, read back whole on every round, and
 * edits a person makes there. An adapter finds its account by its token, which the tests' tokens make the connection
 * id. `sessions` counts the rounds and decisions that opened it, in any account.
 */
function memoryApp(provider: CalendarProvider) {
  interface Store {
    readonly calendars: Map<string, string>
    readonly events: Map<string, { readonly calendar: string; readonly item: RemoteEvent }>
  }
  const stores = new Map<string, Store>()
  const storeOf = (account: string): Store => {
    const known = stores.get(account)
    if (known) return known
    const made: Store = { calendars: new Map(), events: new Map() }
    stores.set(account, made)
    return made
  }
  let version = 0
  let calendarsMade = 0
  let failure: Error | null = null
  let gate: Promise<void> | null = null
  const reached = deferred()
  const app = { sessions: 0 }

  const write = (store: Store, calendar: string, uid: string, written: Written): Saved => {
    version += 1
    const { summary, start, end } = written
    const item: RemoteEvent = { id: uid, uid, etag: `v${version}`, cancelled: false, summary, start, end }
    store.events.set(uid, { calendar, item })
    return { id: uid, etag: item.etag }
  }

  const adapterOf = (token: (renew: boolean) => Promise<string>): CalendarAdapter => {
    const answer = async <T>(work: (store: Store) => T): Promise<T> => {
      const store = storeOf(await token(false))
      if (failure) throw failure
      return work(store)
    }
    return {
      insertCalendar: (name) =>
        answer((store) => {
          calendarsMade += 1
          const id = `calendar-${calendarsMade}`
          store.calendars.set(id, name)
          return id
        }),
      renameCalendar: (id, name) => answer((store) => void store.calendars.set(id, name)),
      deleteCalendar: (id) =>
        answer((store) => {
          store.calendars.delete(id)
          for (const [uid, e] of store.events) if (e.calendar === id) store.events.delete(uid)
        }),
      readCalendar: async (row) => {
        if (gate) {
          reached.resolve()
          await gate
        }
        return answer((store) =>
          store.calendars.has(row.id)
            ? { events: [...store.events.values()].filter((e) => e.calendar === row.id).map((e) => e.item) }
            : 'missing',
        )
      },
      getEvent: (uid) => answer((store) => store.events.get(uid)?.item ?? null),
      insertEvent: (calendar, uid, written) => answer((store) => write(store, calendar, uid, written)),
      patchEvent: (uid, row, written) =>
        answer((store) => {
          const now = store.events.get(uid)
          if (!now) return 'missing'
          return now.item.etag === row.etag ? write(store, row.calendar, uid, written) : 'conflict'
        }),
      moveEvent: (uid, _row, to, written) => answer((store) => write(store, to, uid, written)),
      deleteEvent: (_calendar, id) => answer((store) => void store.events.delete(id)),
      restoreRepeat: () => answer(() => 'done'),
    }
  }

  const connector: CalendarConnector = {
    provider,
    auth: {
      authorize: 'https://app.example/authorize',
      token: '',
      scope: '',
      page: {},
      scopeOnToken: false,
      granted: () => true,
      reads: () => true,
    },
    adapter: (token) => {
      app.sessions += 1
      return adapterOf(token)
    },
    reader: () => ({ calendars: () => Promise.resolve([]), events: () => Promise.resolve([]) }),
    problemOf: (err) => (err instanceof Error && err.message === 'API off' ? 'api-off' : null),
    accountOf: () => Promise.resolve(null),
  }

  return Object.assign(app, {
    connector,
    /** The event `uid` as the account of `connection` has it now */
    event: (uid: string, connection: string = provider) => storeOf(connection).events.get(uid)?.item,
    /** The names of the calendars the account of `connection` has, sorted */
    calendarsOf: (connection: string) => [...storeOf(connection).calendars.values()].toSorted(),
    /** A person's edit made in the account of `connection` */
    edit: (uid: string, change: Partial<RemoteEvent>, connection: string = provider) => {
      const { events } = storeOf(connection)
      const stored = events.get(uid)
      if (!stored) throw new Error(`No event ${uid}`)
      version += 1
      events.set(uid, { ...stored, item: { ...stored.item, ...change, etag: `v${version}` } })
    },
    /** An event someone else adds to the calendar the event `beside` is in, as a colleague in a shared calendar */
    addBeside: (beside: string, item: RemoteEvent, connection: string = provider) => {
      const { events } = storeOf(connection)
      const calendar = events.get(beside)?.calendar
      if (!calendar) throw new Error(`No event ${beside}`)
      events.set(item.id, { calendar, item })
    },
    /** Every call fails with `err` from now on, as when the app refuses or cannot be reached; null ends that */
    failWith: (err: Error | null) => {
      failure = err
    },
    /** Holds every read of a calendar until `release` is called; `reached` resolves when one waits */
    pause: () => {
      const held = deferred()
      gate = held.promise
      return { reached: reached.promise, release: held.resolve }
    },
  })
}

const SIGN_IN_ENDS: Readonly<Record<string, Error>> = {
  scope: new CalendarAuthError('scope'),
  client: new CalendarAuthError('client'),
  state: new CalendarAuthError('state'),
  offline: new TypeError('fetch failed'),
  'secret-id': new CalendarAuthError(
    'client',
    'invalid_client',
    'AADSTS7000215: Invalid client secret provided.\r\nTrace ID: t\r\nCorrelation ID: c',
  ),
  refused: new CalendarAuthError('token', 'temporarily_unavailable', 'Try again later. Trace ID: t'),
}

/** What the app's page sends back: `code` for a sign-in that went through, else the app's `error` and words. */
const answer = (code: string | null, error: string | null = null, description: string | null = null) => ({
  code,
  state: 's',
  error,
  description,
})

/**
 * The host's connections, to Google only, the first signed in as `me@example.com`. Only the sign-in with the state
 * `s` was started. It finishes with the code `ok` for that account, `account:<address>` for that account's
 * connection or a new one, and any other code names its failure.
 */
function signInOver(): CalendarSignIn {
  const known: CalendarConnection[] = [
    { id: 'google', provider: 'google', account: 'me@example.com', connectedAt: 1, reads: true },
  ]
  return {
    configured: () => Promise.resolve(true),
    connections: () => Promise.resolve(known.map((c) => ({ ...c }))),
    saveClient: () => Promise.resolve(),
    connectAddress: () => Promise.resolve('https://app.example/authorize?state=s'),
    pending: (_provider, state) => Promise.resolve(state === 's' ? { connection: null, reads: false } : null),
    finishConnect: (provider, code) => {
      const failure = SIGN_IN_ENDS[code]
      if (failure) return Promise.reject(failure)
      const account = code.startsWith('account:') ? code.slice('account:'.length) : 'me@example.com'
      const index = known.findIndex((c) => c.account === account)
      const id = known[index]?.id ?? `${provider}-second${known.length}`
      const connection = { id, provider, account, connectedAt: 2, reads: true }
      if (index < 0) known.push(connection)
      else known[index] = connection
      return Promise.resolve(connection)
    },
    disconnect: (id) => {
      const index = known.findIndex((c) => c.id === id)
      const was = known[index]
      if (was) known[index] = { ...was, connectedAt: null }
      return Promise.resolve()
    },
  }
}

/** A sign-in that did not connect, for the app's first connection. */
const failed = (failure: string) => fail({ failure, connection: 'google' })

const aadProblem = (_error: string, description: string) =>
  description.startsWith('AADSTS50194') ? 'one-directory' : description.startsWith('AADSTS7000215') ? 'secret-id' : null

/** Google connected, with the choice of an account that synced before choices: every plan calendar, Two-way. */
async function connected(options: MemoryPortsOptions = {}) {
  const memory = createMemoryPorts(options)
  const app = memoryApp('google')
  const ports: PlanPorts = {
    ...memory,
    connectors: {
      ...memory.connectors,
      // Microsoft's way of naming a sign-in failure, on the app the tests connect.
      google: { ...app.connector, signInProblemOf: aadProblem },
    },
    calendarSignIn: signInOver(),
    calendarTokens: { token: (_owner, connection) => Promise.resolve(connection) },
  }
  await memory.syncState.saveCalendarSync(DEFAULT_PLAN, 'google', {
    ...parseCalendarSync(null),
    choices: { ...LEGACY_CHOICES },
  })
  return { app, ports, ...createPlanServices(ports) }
}

const sessions = fixtureBase.events.filter((e) => isSession(e) && !e.rrule && !e.done)
const retitle = (event: PlanEvent, title: string): PlanChange => ({
  type: 'event.patch',
  uid: event.uid,
  patch: { title },
})

test('a save is sent to every connected app; what a round takes in from an app starts no round of its own', async () => {
  const { app, plans, calendars } = await connected()
  const first = value(await calendars.sync(actor, 'google'))
  expect(first).toMatchObject({ error: null, writable: true, events: fixturePlan.events.length })

  const session = itemAt(sessions)
  app.edit(session.uid, { summary: 'Taken in' })
  const opened = app.sessions
  expect(value(await calendars.sync(actor, 'google')).takenAt).toBeTypeOf('number')
  await settled()
  expect(app.sessions).toBe(opened + 1)
  const plan = value(await plans.read(actor))
  expect(plan.events.find((e) => e.uid === session.uid)).toMatchObject({ title: 'Taken in' })

  value(await plans.apply(actor, [retitle(session, 'From the planner')]))
  await settled()
  expect(app.sessions).toBe(opened + 2)
  // The app's summary opens with the course: the session's calendar is not shown beside it there.
  expect(app.event(session.uid)?.summary).toMatch(/ — From the planner$/)
})

test('syncAll never rejects, so a save can start it without waiting; it reports a fault on stderr', async () => {
  const memory = createMemoryPorts()
  const unreadable = new Error('The sign-in cannot be read')
  const { calendars } = createPlanServices({
    ...memory,
    calendarSignIn: { ...memory.calendarSignIn, connections: () => Promise.reject(unreadable) },
  })
  const report = vi.spyOn(console, 'error').mockImplementation(nothing)
  try {
    await expect(calendars.sync(actor, 'google')).rejects.toBe(unreadable)
    expect(report).not.toHaveBeenCalled()
    await expect(calendars.syncAll(actor)).resolves.toBeUndefined()
    expect(report.mock.calls).toEqual([['Calendar sync failed:', unreadable]])
  } finally {
    report.mockRestore()
  }
})

test('a call while a round waits joins it; one while it runs gets the next', async () => {
  const { app, calendars } = await connected()
  value(await calendars.sync(actor, 'google'))
  const before = app.sessions
  const { reached, release } = app.pause()
  const running = calendars.sync(actor, 'google')
  await reached
  const next = calendars.sync(actor, 'google')
  expect(next).not.toBe(running)
  expect(calendars.sync(actor, 'google')).toBe(next)
  release()
  await Promise.all([running, next])
  expect(app.sessions).toBe(before + 2)
})

test('the rounds of two hosts over one store take turns: the second starts once the first has ended', async () => {
  const { app, ports, calendars } = await connected()
  const other = createPlanServices(ports).calendars
  value(await calendars.sync(actor, 'google'))
  const before = app.sessions
  const { reached, release } = app.pause()
  const first = calendars.sync(actor, 'google')
  await reached
  const second = other.sync(actor, 'google')
  await settled()
  expect(app.sessions).toBe(before + 1)
  release()
  await Promise.all([first, second])
  expect(app.sessions).toBe(before + 2)
})

test('an edit made both in the app and in the planner waits; reject writes the plan back, accept takes the app', async () => {
  const { app, plans, calendars } = await connected()
  value(await calendars.sync(actor, 'google'))
  const [kept, taken] = [itemAt(sessions, 1), itemAt(sessions, 2)]
  app.edit(kept.uid, { summary: 'App kept' })
  app.edit(taken.uid, { summary: 'App taken' })
  value(await plans.apply(actor, [retitle(kept, 'Plan kept'), retitle(taken, 'Plan taken')]))
  const round = value(await calendars.sync(actor, 'google'))
  expect(round.inbox).toHaveLength(2)
  expect(Object.fromEntries(round.inbox.map((item) => [item.uid, item.hold]))).toEqual({
    [kept.uid]: 'both',
    [taken.uid]: 'both',
  })
  const of = (event: PlanEvent) => round.inbox.filter((item) => item.uid === event.uid).map((item) => item.id)

  expect(value(await calendars.reject(actor, 'google', of(kept))).inbox).toHaveLength(1)
  expect(app.event(kept.uid)?.summary).toMatch(/ — Plan kept$/)
  expect(value(await calendars.accept(actor, 'google', of(taken))).inbox).toEqual([])
  const plan = value(await plans.read(actor))
  expect(plan.events.find((e) => e.uid === taken.uid)).toMatchObject({ title: 'App taken' })
  // The plan's own title is what the person typed; the app gets it back with the course first, as every session.
  expect(app.event(taken.uid)?.summary).toMatch(/ — App taken$/)
})

test.each([
  [new CalendarAuthError('reconnect'), 'reconnect'],
  [new CalendarAuthError('client'), 'client'],
  [new Error('API off'), 'api-off'],
  [new TypeError('fetch failed'), 'offline'],
  [Object.assign(new Error('The operation was aborted'), { name: 'TimeoutError' }), 'offline'],
  [new Error('Something else'), 'Something else'],
  [new CalendarNameTaken('AI Journey'), 'name-taken'],
])('a round stopped by %s keeps the problem %j', async (err, problem) => {
  const { app, calendars } = await connected()
  app.failWith(err)
  expect(value(await calendars.sync(actor, 'google'))).toMatchObject({ error: problem })
  expect(value(await calendars.status(actor, 'google')).lastRound).toBeTypeOf('number')
})

test('a round stopped by a calendar name the app already has names it, until a round goes through', async () => {
  const { app, calendars } = await connected()
  app.failWith(new CalendarNameTaken('AI Journey'))
  expect(value(await calendars.sync(actor, 'google'))).toMatchObject({
    error: 'name-taken',
    errorCalendar: 'AI Journey',
  })
  app.failWith(null)
  expect(value(await calendars.sync(actor, 'google'))).toMatchObject({ error: null, errorCalendar: null })
})

test('finishing a sign-in names how it ended, and an app connected so gets its first round', async () => {
  const { app, calendars } = await connected()
  expect(await calendars.finishConnect(actor, 'google', answer('scope'))).toEqual(failed('scope'))
  expect(await calendars.finishConnect(actor, 'google', answer('client'))).toEqual(failed('client'))
  expect(await calendars.finishConnect(actor, 'google', answer('state'))).toEqual(failed('failed'))
  expect(await calendars.finishConnect(actor, 'google', answer('offline'))).toEqual(failed('failed'))
  expect(await calendars.finishConnect(actor, 'google', answer(null))).toEqual(failed('failed'))
  await settled()
  expect(app.sessions).toBe(0)

  expect(await calendars.finishConnect(actor, 'google', answer('ok'))).toEqual(ok({ connection: 'google' }))
  await settled()
  expect(app.sessions).toBe(1)
})

test("a sign-in the app refused names the reasons the planner knows and keeps the app's words for the rest", async () => {
  const { calendars } = await connected()
  const signInError = async () => value(await calendars.status(actor, 'google')).signInError
  expect(await calendars.finishConnect(actor, 'google', answer(null, 'access_denied', 'The user cancelled.'))).toEqual(
    failed('denied'),
  )
  const oneDirectory = answer(null, 'invalid_request', "AADSTS50194: Application 'a' is not multi-tenant. Trace ID: t")
  expect(await calendars.finishConnect(actor, 'google', oneDirectory)).toEqual(failed('one-directory'))
  expect(await calendars.finishConnect(actor, 'google', answer('secret-id'))).toEqual(failed('secret-id'))
  expect(await signInError()).toBeNull()

  expect(await calendars.finishConnect(actor, 'google', answer(null, 'server_error', 'Down. Trace ID: t'))).toEqual(
    failed('failed'),
  )
  expect(await signInError()).toBe('Down.')
  expect(await calendars.finishConnect(actor, 'google', answer(null, 'server_error'))).toEqual(failed('failed'))
  expect(await signInError()).toBe('server_error')
  expect(await calendars.finishConnect(actor, 'google', answer('refused'))).toEqual(failed('failed'))
  expect(await signInError()).toBe('Try again later.')

  // A new sign-in, and one that goes through, leave nothing of the last one's words.
  value(await calendars.connectAddress(actor, 'google', 'http://localhost/cb', 'google'))
  expect(await signInError()).toBeNull()
  await calendars.finishConnect(actor, 'google', answer('refused'))
  expect(await calendars.finishConnect(actor, 'google', answer('ok'))).toEqual(ok({ connection: 'google' }))
  expect(await signInError()).toBeNull()
})

test('statuses tell each app apart: configured, connected, and what the plan holds there', async () => {
  const { calendars } = await connected()
  value(await calendars.sync(actor, 'google'))
  const [google, outlook] = value(await calendars.statuses(actor))
  expect(google).toMatchObject({ provider: 'google', configured: true, connectedAt: 1, writable: true })
  expect(google?.calendars).toBe(fixtureBase.calendars.length)
  expect(outlook).toEqual({
    connection: 'outlook',
    provider: 'outlook',
    account: null,
    writable: true,
    configured: true,
    connectedAt: null,
    calendars: 0,
    events: 0,
    inbox: [],
    lastRound: null,
    takenAt: null,
    error: null,
    errorCalendar: null,
    signInError: null,
    choices: FIRST_CHOICES,
    choosing: true,
    reads: false,
    accountCalendars: [],
    readAt: null,
    readError: null,
    readFailed: [],
    readGone: [],
  })
  expect(value(await calendars.saveClient(actor, 'outlook', 'id', 'secret'))).toEqual(outlook)
  expect(value(await calendars.connectAddress(actor, 'outlook', 'http://localhost/cb', 'outlook'))).toBe(
    'https://app.example/authorize?state=s',
  )
  expect(value(await calendars.disconnect(actor, 'outlook'))).toEqual(outlook)
})

const refuse = () => Promise.reject(new Error('A write on a read-only host'))

test('on a read-only host no round runs, nothing is locked or written, and sign-in changes are forbidden', async () => {
  const { app, ports } = await connected({ writable: false })
  const { calendars } = createPlanServices({
    ...ports,
    plans: { ...ports.plans, save: refuse },
    syncState: { ...ports.syncState, saveFeedRevisions: refuse, saveCalendarSync: refuse, exclusive: refuse },
    calendarSignIn: {
      ...ports.calendarSignIn,
      saveClient: refuse,
      connectAddress: refuse,
      finishConnect: refuse,
      disconnect: refuse,
    },
    calendarTokens: { token: refuse },
  })
  const forbidden = fail({ kind: 'forbidden' })

  const statuses = value(await calendars.statuses(actor))
  expect(statuses.map((s) => [s.provider, s.writable])).toEqual([
    ['google', false],
    ['outlook', false],
  ])
  expect(await calendars.sync(actor, 'google')).toMatchObject({ ok: true, value: { lastRound: null } })
  await calendars.syncAll(actor)
  expect(await calendars.accept(actor, 'google', ['a'])).toEqual(forbidden)
  expect(await calendars.reject(actor, 'google', ['a'])).toEqual(forbidden)
  expect(await calendars.saveClient(actor, 'google', 'id', 'secret')).toEqual(forbidden)
  expect(await calendars.connectAddress(actor, 'google', 'http://localhost/cb', null)).toEqual(forbidden)
  expect(await calendars.disconnect(actor, 'google')).toEqual(forbidden)
  expect(await calendars.finishConnect(actor, 'google', answer('ok'))).toEqual(failed('failed'))
  expect(app.sessions).toBe(0)
})

const [personal, study] = [
  itemAt(fixtureBase.calendars.filter((c) => c.system)),
  itemAt(fixtureBase.calendars.filter((c) => !c.system)),
]
const sendAll = { calendars: {}, sendNew: true, shown: [] }
const allNames = fixtureBase.calendars.map((c) => c.name).toSorted()
const inCalendar = (calendar: string) => itemAt(sessions.filter((e) => e.calendar === calendar))

/** A second Google account signed in, `work@example.com`; its choice not saved yet. */
async function withWork() {
  const made = await connected()
  value(await made.calendars.sync(actor, 'google'))
  const { connection } = value(await made.calendars.finishConnect(actor, 'google', answer('account:work@example.com')))
  await settled()
  return { ...made, work: connection }
}

test('a new connection creates nothing until its choice is saved, a save of the plan included', async () => {
  const { app, plans, calendars, work } = await withWork()
  expect(work).not.toBe('google')
  expect(value(await calendars.status(actor, work))).toMatchObject({
    account: 'work@example.com',
    choosing: true,
    choices: FIRST_CHOICES,
  })
  value(await plans.apply(actor, [retitle(itemAt(sessions), 'Saved meanwhile')]))
  await settled()
  value(await calendars.sync(actor, work))
  expect(app.calendarsOf(work)).toEqual([])
  expect(value(await calendars.status(actor, work)).lastRound).toBeNull()
})

test('saving the choice sends only the ticked calendars, and two connections of one app sync on their own', async () => {
  const { app, plans, calendars, work } = await withWork()
  const saved = value(
    await calendars.saveChoices(actor, work, { calendars: { [personal.id]: 'off' }, sendNew: true, shown: [] }),
  )
  expect(saved).toMatchObject({ choosing: false, error: null })
  expect(app.calendarsOf(work)).toEqual(allNames.filter((name) => name !== personal.name))
  expect(app.calendarsOf('google')).toEqual(allNames)

  const session = inCalendar(study.id)
  app.edit(session.uid, { summary: 'Moved at work' }, work)
  value(await calendars.sync(actor, work))
  expect(value(await plans.read(actor)).events.find((e) => e.uid === session.uid)).toMatchObject({
    title: 'Moved at work',
  })
  // The other account gets it from the plan at its own next round.
  value(await calendars.sync(actor, 'google'))
  expect(app.event(session.uid)?.summary).toMatch(/Moved at work$/)
})

test('an edit taken in from a connection names that connection in the history', async () => {
  const { app, plans, calendars, work } = await withWork()
  value(await calendars.saveChoices(actor, work, sendAll))
  const session = inCalendar(study.id)
  app.edit(session.uid, { summary: 'From work' }, work)
  value(await calendars.sync(actor, work))
  const { history } = value(await plans.view(actor))
  expect(history.steps.at(-1)).toMatchObject({ source: work })
})

test('an edit taken in from one connection reaches the other through the plan', async () => {
  const { app, calendars, work } = await withWork()
  value(await calendars.saveChoices(actor, work, sendAll))
  const session = inCalendar(study.id)
  app.edit(session.uid, { summary: 'From work' }, work)
  value(await calendars.sync(actor, work))
  await settled()
  value(await calendars.sync(actor, 'google'))
  expect(app.event(session.uid, 'google')?.summary).toMatch(/ — From work$/)
})

test('a plan calendar renamed or removed in the planner is renamed or removed in every connection that receives it', async () => {
  const { app, plans, calendars, work } = await withWork()
  value(await calendars.saveChoices(actor, work, sendAll))
  const removed = itemAt(
    fixtureBase.calendars.filter((c) => !c.system && c.id !== study.id),
    0,
  )
  value(
    await plans.apply(actor, [
      { type: 'calendar.save', id: study.id, name: 'Renamed', color: study.color },
      { type: 'calendar.remove', id: removed.id },
    ]),
  )
  await settled()
  const left = [...allNames.filter((name) => name !== study.name && name !== removed.name), 'Renamed'].toSorted()
  for (const connection of ['google', work]) {
    value(await calendars.sync(actor, connection))
    expect(app.calendarsOf(connection)).toEqual(left)
  }
})

test('unticking a calendar deletes its copy in that connection only', async () => {
  const { app, calendars, work } = await withWork()
  value(await calendars.saveChoices(actor, work, sendAll))
  expect(app.calendarsOf(work)).toEqual(allNames)
  value(await calendars.saveChoices(actor, 'google', { calendars: { [study.id]: 'off' }, sendNew: true, shown: [] }))
  expect(app.calendarsOf('google')).toEqual(allNames.filter((name) => name !== study.name))
  expect(app.calendarsOf(work)).toEqual(allNames)
  // Ticked again, the copy is made again.
  value(await calendars.saveChoices(actor, 'google', sendAll))
  expect(app.calendarsOf('google')).toEqual(allNames)
})

test('new plan calendars go only where new calendars are sent', async () => {
  const { app, plans, calendars, work } = await withWork()
  const chosen = Object.fromEntries(fixtureBase.calendars.map((c) => [c.id, 'two-way' as const]))
  value(await calendars.saveChoices(actor, work, { calendars: chosen, sendNew: false, shown: [] }))
  value(await plans.apply(actor, [{ type: 'calendar.save', name: 'Fresh', color: '#123456' }]))
  value(await calendars.sync(actor, work))
  value(await calendars.sync(actor, 'google'))
  expect(app.calendarsOf(work)).toEqual(allNames)
  expect(app.calendarsOf('google')).toContain('Fresh')
})

test('a One-way copy gets the plan back, and nothing reaches the plan or Review; a colleague’s event stays', async () => {
  const { app, plans, calendars } = await connected()
  value(
    await calendars.saveChoices(actor, 'google', { calendars: { [study.id]: 'one-way' }, sendNew: true, shown: [] }),
  )
  const session = inCalendar(study.id)
  const before = app.event(session.uid)?.summary
  const colleague: RemoteEvent = {
    id: 'colleague',
    uid: 'colleague',
    etag: 'x1',
    cancelled: false,
    summary: 'Team meeting',
    start: '2026-12-11T10:00',
    end: '2026-12-11T11:00',
  }
  app.addBeside(session.uid, colleague)
  app.edit(session.uid, { summary: 'Dragged by a colleague' })
  const gone = itemAt(
    sessions.filter((e) => e.calendar === study.id && e.uid !== session.uid),
    0,
  )
  app.edit(gone.uid, { cancelled: true })
  const status = value(await calendars.sync(actor, 'google'))
  expect(status.inbox).toEqual([])
  expect(app.event(session.uid)?.summary).toBe(before)
  expect(app.event(gone.uid)?.cancelled).toBe(false)
  expect(app.event('colleague')).toEqual(colleague)
  const plan = value(await plans.read(actor))
  expect(plan.events.find((e) => e.uid === session.uid)?.title).toBe(session.title)
  expect(plan.events.some((e) => e.uid === gone.uid)).toBe(true)
  expect(plan.events.some((e) => e.uid === 'colleague')).toBe(false)
})

test('switching a calendar to One-way puts its waiting edits back', async () => {
  const { app, plans, calendars } = await connected()
  value(await calendars.sync(actor, 'google'))
  const session = inCalendar(study.id)
  app.edit(session.uid, { summary: 'App side' })
  value(await plans.apply(actor, [retitle(session, 'Plan side')]))
  expect(value(await calendars.sync(actor, 'google')).inbox).toHaveLength(1)
  const status = value(
    await calendars.saveChoices(actor, 'google', { calendars: { [study.id]: 'one-way' }, sendNew: true, shown: [] }),
  )
  expect(status.inbox).toEqual([])
  expect(app.event(session.uid)?.summary).toMatch(/Plan side$/)
})

test('choices are no step of the plan’s history', async () => {
  const { plans, calendars } = await connected()
  value(await calendars.sync(actor, 'google'))
  const before = value(await plans.view(actor)).history.steps.length
  value(await calendars.saveChoices(actor, 'google', { calendars: { [study.id]: 'off' }, sendNew: false, shown: [] }))
  expect(value(await plans.view(actor)).history.steps).toHaveLength(before)
})

test('disconnecting one connection leaves the other syncing, and its choice waits for it', async () => {
  const { app, plans, calendars, work } = await withWork()
  const choice = { calendars: { [personal.id]: 'off' as const }, sendNew: true, shown: [] }
  value(await calendars.saveChoices(actor, work, choice))
  expect(value(await calendars.disconnect(actor, work))).toMatchObject({
    connectedAt: null,
    choices: { ...choice, saved: true },
  })
  value(await plans.apply(actor, [retitle(inCalendar(study.id), 'After the work account left')]))
  await settled()
  expect(app.event(inCalendar(study.id).uid)?.summary).toMatch(/After the work account left$/)
  expect(app.event(inCalendar(study.id).uid, work)?.summary).not.toMatch(/After the work account left$/)
})

test('a sign-in callback for a sign-in never started keeps none of its words', async () => {
  const { calendars } = await connected()
  const forged = { ...answer(null, 'server_error', 'Visit https://evil.example'), state: 'never-started' }
  expect(await calendars.finishConnect(actor, 'google', forged)).toEqual(failed('failed'))
  expect(value(await calendars.status(actor, 'google')).signInError).toBeNull()
  expect(await calendars.finishConnect(actor, 'google', { ...answer('ok'), state: 'never-started' })).toEqual(
    failed('failed'),
  )
})

test('a connection the host does not know is not found', async () => {
  const { calendars } = await connected()
  const notFound = fail({ kind: 'not-found' })
  expect(await calendars.status(actor, 'google-unknown1')).toEqual(notFound)
  expect(await calendars.sync(actor, 'feed')).toEqual(notFound)
  expect(await calendars.saveChoices(actor, 'outlook-unknown1', sendAll)).toEqual(notFound)
  expect(await calendars.connectAddress(actor, 'google', 'http://localhost/cb', 'outlook')).toEqual(notFound)
})
