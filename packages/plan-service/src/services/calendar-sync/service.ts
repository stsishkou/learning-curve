import { CALENDAR_PROVIDERS, providerOfConnection, type CalendarProvider, type Plan } from '@lc/plan-domain'
import {
  choicesOf,
  ownCalendars,
  parseAccountRead,
  type AccountCalendar,
  type CalendarChoice,
  type CalendarSync,
  type InboxItem,
  type SyncChoices,
} from '@lc/plan-domain/sync'

import type { Actor } from '../../actor'
import { failureMessage, type PlanFailure } from '../../failure'
import { CalendarAuthError, type CalendarConnection, type CalendarConnector, type PlanPorts } from '../../ports'
import { ended } from '../../queue'
import { fail, ok, type Result } from '../../result'
import { ownPlace, placeOf, type PlanPlace } from '../place'
import type { PlanService } from '../plans'
import { problemOf } from './problem'
import { acceptProposals, rejectProposals } from './proposals'
import { readAccount } from './reading'
import { syncRound, type SyncSession } from './round'
import { signInFailureOf, type CalendarSignInFailure, type SignInAnswer } from './sign-in'

/** What the planner shows of one connection's sync; nothing secret. */
export interface CalendarStatus {
  /** The connection (`isConnectionId`); an app with none shows as one named by the app, not connected */
  connection: string
  provider: CalendarProvider
  /** The account's address in the app; null until the app told it, and for an app with no connection */
  account: string | null
  /** False on a read-only host, where nothing is synced */
  writable: boolean
  /** A client id and secret are saved for the app */
  configured: boolean
  /** When the account was connected; null when it is not */
  connectedAt: number | null
  calendars: number
  events: number
  /** Edits made in the app that wait for a decision */
  inbox: InboxItem[]
  lastRound: number | null
  /** When an edit made in the app was last taken into the plan; the planner then reads the plan again */
  takenAt: number | null
  /** A `CalendarProblem` the planner explains, or what failed in the app's words */
  error: string | null
  /** The calendar name the app already has, with the error `name-taken` */
  errorCalendar: string | null
  /**
   * The app's own words for the last sign-in to it that ended `failed`, a reason the planner has no advice of its own
   * for; null once another sign-in starts or one goes through
   */
  signInError: string | null
  /** What the connection receives: the plan calendars chosen for, and whether new ones are sent */
  choices: SyncChoices
  /** The connection's calendar choice waits to be saved, and no round runs until then */
  choosing: boolean
  /** The connection's sign-in may read the account's own calendars, which it can then show beside the plan */
  reads: boolean
  /** The account's own calendars it can show, as last read: the default first, the planner's copies left out */
  accountCalendars: AccountCalendar[]
  /** When the account's calendars were last read, UTC epoch ms; null before the first read */
  readAt: number | null
  /** What stopped the last read: a `CalendarProblem` the planner explains, or the app's words */
  readError: string | null
  /** Shown calendars the last read could not read; their events read before are still shown */
  readFailed: string[]
  /** Shown calendars the last read found gone from the account; their events read before are still shown */
  readGone: string[]
}

/**
 * What the owner chose for one connection: each plan calendar's choice, whether new plan calendars are sent, and the
 * account's own calendars shown beside the plan.
 */
export interface ChoicesInput {
  readonly calendars: Readonly<Record<string, CalendarChoice>>
  readonly sendNew: boolean
  readonly shown: readonly string[]
}

/** How a sign-in that did not connect ended, and the connection it was for: the app's name for a new one. */
export interface SignInFailed {
  readonly failure: CalendarSignInFailure
  readonly connection: string
}

/**
 * Keeps the actor's plan in the calendar accounts the host is connected to, each a connection of its own that
 * receives the plan calendars the owner chose. A round reads what changed in a connection's calendars, takes the
 * person's edits there into the plan as steps Undo takes back (or puts them back in a copy kept One-way), holds the
 * few that need a decision, then writes what the plan has and the account does not. Rounds and decisions run one at a
 * time, whichever connection they are for, and one at a time with those of another host over the same store (the web
 * app and the MCP server). A new connection runs no round until its calendar choice is saved.
 *
 * Every method can answer `signed-out` or `not-found` as the plan's own reads do, and `not-found` for a connection
 * the host does not know. One that decides or changes the sign-in answers `forbidden` to a reader, as the owner is on
 * a read-only host, where no round runs.
 */
export interface CalendarSyncService {
  /** Every connection, the apps in `CALENDAR_PROVIDERS` order; an app with none shows as one, not connected. */
  readonly statuses: (actor: Actor) => Promise<Result<readonly CalendarStatus[], PlanFailure>>
  /** How the plan is kept in `connection`, as `statuses` tells it; it starts no round. */
  readonly status: (actor: Actor, connection: string) => Promise<Result<CalendarStatus, PlanFailure>>
  /**
   * One round with `connection`, now. A call while a round waits to start joins it; one while it runs gets the next.
   * Where the plan cannot be written, the connection is signed out or its choice is not saved yet, no round runs and
   * the status is answered as it is. What stopped a round is kept in the status as `error`. After the round, the
   * account's own calendars are read when the last read is a minute old or more.
   */
  readonly sync: (actor: Actor, connection: string) => Promise<Result<CalendarStatus, PlanFailure>>
  /**
   * Reads the account's own calendars of every signed-in connection that reads and was not read in the last five
   * minutes, for the server's cycle. Never rejects: what stopped a read is kept in the status as `readError`.
   */
  readonly readAll: (actor: Actor) => Promise<void>
  /**
   * A round with every connection after a save, so each is sent the change. Never rejects, so a save starts it
   * without waiting: a fault outside a round reaches nobody, and the next status read meets it again.
   */
  readonly syncAll: (actor: Actor) => Promise<void>
  /**
   * Takes the app's version of the chosen held edits into the plan; one the plan has moved past since gets the
   * plan's version. A round follows.
   */
  readonly accept: (
    actor: Actor,
    connection: string,
    ids: readonly string[],
  ) => Promise<Result<CalendarStatus, PlanFailure>>
  /** Keeps the plan's version of the chosen held edits, written over the edit in the app. A round follows. */
  readonly reject: (
    actor: Actor,
    connection: string,
    ids: readonly string[],
  ) => Promise<Result<CalendarStatus, PlanFailure>>
  /**
   * Keeps what `connection` receives and shows and runs a round, which makes the copies newly chosen and deletes the
   * ones no longer sent; the account is read at once for the calendars it shows. Shown calendars are dropped for a
   * connection that cannot read. It is no change of the plan: no step of its history, and kept when the connection
   * signs out.
   */
  readonly saveChoices: (
    actor: Actor,
    connection: string,
    choices: ChoicesInput,
  ) => Promise<Result<CalendarStatus, PlanFailure>>
  /** Keeps the person's own OAuth client for the app, which every sign-in to it then uses; answers its first status. */
  readonly saveClient: (
    actor: Actor,
    provider: CalendarProvider,
    id: string,
    secret: string,
  ) => Promise<Result<CalendarStatus, PlanFailure>>
  /**
   * The app's sign-in page, coming back to `redirect` with a code, for `connection` or, when null or the app's own
   * name before it has a connection, for an account not connected yet. With `reads`, or for a connection that
   * reads already, the page asks to read the account's own calendars too. Rejects with `CalendarAuthError` `client`
   * when no client is known.
   */
  readonly connectAddress: (
    actor: Actor,
    provider: CalendarProvider,
    redirect: string,
    connection: string | null,
    reads?: boolean,
  ) => Promise<Result<string, PlanFailure>>
  /**
   * Finishes the sign-in `connectAddress` started, from what the app's page sent back, and answers the connection it
   * reached, which then gets a round without waiting for it: one that never synced waits for its choice instead. A
   * sign-in cancelled on that page ends `denied`; one the app refused ends with the reason the planner explains, or
   * `failed` with the app's words kept for the status; one the planner never started or that expired, or where the
   * plan cannot be written, ends `failed` and keeps no words. The account's calendars are read before it answers, so
   * the dialog it comes back to lists them; one asked to read that came back without reading ends `no-read`, with the
   * connection kept.
   */
  readonly finishConnect: (
    actor: Actor,
    provider: CalendarProvider,
    answer: SignInAnswer,
  ) => Promise<Result<{ readonly connection: string }, SignInFailed>>
  /** Signs the connection out; its copies in the account stay, and signing that account in again picks them up. */
  readonly disconnect: (actor: Actor, connection: string) => Promise<Result<CalendarStatus, PlanFailure>>
}

/** Waits for work whose caller does not, and reports its fault on stderr: nobody else would see it. */
async function quietly(work: Promise<unknown>): Promise<void> {
  try {
    await work
  } catch (err) {
    // oxlint-disable-next-line no-console -- stderr, never stdout: the MCP server's stdout carries the protocol
    console.error('Calendar sync failed:', err)
  }
}

/** A call that must work inside a round: its failure stops the round like an app's error does. */
function surely<T>(result: Result<T, PlanFailure>): T {
  if (!result.ok) throw new Error(failureMessage(result.error))
  return result.value
}

/** How a sign-in the store refused ended: `CalendarAuthError` carries what the app said, anything else nothing. */
const refusedBy = (connector: CalendarConnector, err: unknown) =>
  err instanceof CalendarAuthError
    ? signInFailureOf(connector, { error: err.detail, description: err.description }, err.reason)
    : signInFailureOf(connector, null)

const NOT_FOUND: PlanFailure = { kind: 'not-found' }

const MINUTE = 60_000
/** The server's cycle leaves alone a connection read this recently, by Sync now or the page's own loop */
const CYCLE_FRESH = 5 * MINUTE

/** An app with no connection shows as one named by the app, the id its first connection will take. */
const unconnected = (provider: CalendarProvider): CalendarConnection => ({
  id: provider,
  provider,
  account: null,
  connectedAt: null,
  reads: false,
})

/**
 * The calendar sync over `ports`. `plans` is the service its rounds read and store the plan through: one that tells
 * no app of a save, since a round's own saves came from an app.
 */
export function createCalendarSyncService(ports: PlanPorts, plans: PlanService): CalendarSyncService {
  let tail: Promise<void> = Promise.resolve()
  // The words of a sign-in that just failed are for the page that callback sends the person to, so memory will do.
  const signInWords = new Map<CalendarProvider, string>()

  /**
   * Runs `work` once everything queued here before it has finished, whether that worked or not. Work that writes the
   * sync state also holds the store's lock on it (`syncState.exclusive`), which another process waits for.
   */
  function exclusive<T>(work: () => Promise<T>): Promise<T> {
    const before = tail
    const next = (async () => {
      await before
      return work()
    })()
    tail = ended(next)
    return next
  }

  async function connectionsOf(): Promise<CalendarConnection[]> {
    const known = await ports.calendarSignIn.connections()
    return CALENDAR_PROVIDERS.flatMap((provider) => {
      const mine = known.filter((c) => c.provider === provider)
      return mine.length ? mine : [unconnected(provider)]
    })
  }

  async function connectionOf(id: string): Promise<CalendarConnection | null> {
    if (!providerOfConnection(id)) return null
    const all = await connectionsOf()
    return all.find((c) => c.id === id) ?? null
  }

  async function statusOf(place: PlanPlace, connection: CalendarConnection): Promise<CalendarStatus> {
    const { id, provider, account, connectedAt } = connection
    const sync = await ports.syncState.calendarSync(place.id, id)
    // The account's own calendars are the owner's alone: a reader learns neither their names nor what failed.
    const read = place.access === 'owner' ? await ports.syncState.accountRead(place.id, id) : parseAccountRead(null)
    const choices = choicesOf(sync)
    return {
      connection: id,
      provider,
      account,
      writable: place.access === 'owner',
      configured: await ports.calendarSignIn.configured(provider),
      connectedAt,
      calendars: Object.keys(sync.calendars).length,
      events: Object.keys(sync.events).length,
      inbox: sync.inbox,
      lastRound: sync.lastRound ?? null,
      takenAt: sync.takenAt ?? null,
      error: sync.error ?? null,
      errorCalendar: sync.errorCalendar ?? null,
      signInError: signInWords.get(provider) ?? null,
      choices,
      choosing: !choices.saved,
      reads: connection.reads,
      accountCalendars: ownCalendars(read.calendars, sync),
      readAt: read.readAt ?? null,
      readError: read.error ?? null,
      readFailed: read.failed,
      readGone: read.gone,
    }
  }

  async function statusNow(place: PlanPlace, id: string): Promise<Result<CalendarStatus, PlanFailure>> {
    const connection = await connectionOf(id)
    return connection ? ok(await statusOf(place, connection)) : fail(NOT_FOUND)
  }

  const planOf = async (actor: Actor): Promise<Plan> => surely(await plans.read(actor))

  function sessionOf(
    actor: Actor,
    place: PlanPlace,
    connection: CalendarConnection,
    sync: CalendarSync,
    plan: Plan,
  ): SyncSession {
    const { id, provider } = connection
    return {
      app: ports.connectors[provider].adapter(
        (renew) => ports.calendarTokens.token(place.owner, id, renew),
        plan.meta.timezone,
      ),
      sync,
      plan: () => planOf(actor),
      take: async (changes) => {
        surely(await plans.apply(actor, changes, { source: id }))
      },
      keep: () => ports.syncState.saveCalendarSync(place.id, id, sync),
      now: () => ports.clock.now(),
    }
  }

  async function round(actor: Actor, id: string): Promise<Result<CalendarStatus, PlanFailure>> {
    const place = await placeOf(ports, actor)
    if (!place.ok) return place
    const connection = await connectionOf(id)
    if (!connection) return fail(NOT_FOUND)
    if (place.value.access !== 'owner' || connection.connectedAt === null) {
      return ok(await statusOf(place.value, connection))
    }
    const plan = place.value.id
    await ports.syncState.exclusive(plan, async () => {
      const sync = await ports.syncState.calendarSync(plan, id)
      // Nothing is written to a new account before the owner chose what it receives.
      if (!choicesOf(sync).saved) return
      try {
        const now = await planOf(actor)
        await syncRound(sessionOf(actor, place.value, connection, sync, now), now)
        sync.error = undefined
        sync.errorCalendar = undefined
      } catch (err) {
        const problem = problemOf(ports.connectors[connection.provider], err)
        sync.error = problem.error
        sync.errorCalendar = problem.calendar
      }
      sync.lastRound = ports.clock.now()
      await ports.syncState.saveCalendarSync(plan, id, sync)
    })
    // Read again: a round the app refused may have signed the connection out.
    return statusNow(place.value, id)
  }

  const waiting = new Map<string, Promise<Result<CalendarStatus, PlanFailure>>>()

  function requestRound(actor: Actor, id: string): Promise<Result<CalendarStatus, PlanFailure>> {
    const key = `${actor.kind === 'person' ? actor.userId : ''}/${id}`
    const queued =
      waiting.get(key) ??
      exclusive(() => {
        waiting.delete(key)
        return round(actor, id)
      })
    waiting.set(key, queued)
    return queued
  }

  const reading = new Map<string, Promise<void>>()
  const readNext = new Map<string, Promise<void>>()
  const afterRound = new WeakMap<Promise<unknown>, Promise<Result<CalendarStatus, PlanFailure>>>()

  /**
   * Reads `id`'s account for the owner's plan unless its last read is younger than `fresh` ms; a read asked for while
   * one runs joins it, except one asked for at once (`fresh` 0), which reads again after it: the running read took the
   * shown calendars before what asked for it was saved. Nothing is read where the plan cannot be written: the other
   * calendars are the owner's alone. `listed` is called once the account's list is kept, if this call reads it.
   */
  async function readIfOld(actor: Actor, id: string, fresh: number, listed?: () => void): Promise<void> {
    const place = await ownPlace(ports, actor)
    if (!place.ok) return
    const connection = await connectionOf(id)
    if (!connection?.reads || connection.connectedAt === null) return
    const key = `${place.value.id}/${id}`
    const { readAt } = await ports.syncState.accountRead(place.value.id, id)
    const running = reading.get(key)
    if (running && fresh > 0) return running
    if (running) {
      const queued = readNext.get(key)
      if (queued) return queued
      const next = (async () => {
        await quietly(running)
        readNext.delete(key)
        await readIfOld(actor, id, 0, listed)
      })()
      readNext.set(key, next)
      return next
    }
    if (readAt !== undefined && ports.clock.now() - readAt < fresh) return
    const read = (async () => {
      try {
        const plan = await planOf(actor)
        await readAccount(ports, place.value, connection, plan.meta.timezone, listed)
      } finally {
        reading.delete(key)
      }
    })()
    reading.set(key, read)
    return read
  }

  /** Work on one connection's part of the owner's plan, one at a time with the rounds and decisions. */
  async function onPart(
    actor: Actor,
    id: string,
    work: (place: PlanPlace, connection: CalendarConnection, sync: CalendarSync) => Promise<void>,
  ): Promise<Result<void, PlanFailure>> {
    return exclusive(async () => {
      const place = await ownPlace(ports, actor)
      if (!place.ok) return place
      const connection = await connectionOf(id)
      if (!connection) return fail(NOT_FOUND)
      const plan = place.value.id
      await ports.syncState.exclusive(plan, async () => {
        const sync = await ports.syncState.calendarSync(plan, id)
        await work(place.value, connection, sync)
        await ports.syncState.saveCalendarSync(plan, id, sync)
      })
      return ok(undefined)
    })
  }

  /** A decision on held edits, followed by a round that writes it. */
  async function decide(
    actor: Actor,
    id: string,
    ids: readonly string[],
    how: typeof acceptProposals,
  ): Promise<Result<CalendarStatus, PlanFailure>> {
    const decided = await onPart(actor, id, async (place, connection, sync) => {
      const plan = await planOf(actor)
      await how(sessionOf(actor, place, connection, sync, plan), plan, ids)
    })
    return decided.ok ? requestRound(actor, id) : decided
  }

  return {
    statuses: async (actor) => {
      const place = await placeOf(ports, actor)
      if (!place.ok) return place
      const all = await connectionsOf()
      return ok(await Promise.all(all.map((c) => statusOf(place.value, c))))
    },

    status: async (actor, id) => {
      const place = await placeOf(ports, actor)
      return place.ok ? statusNow(place.value, id) : place
    },

    sync: (actor, id) => {
      const queued = requestRound(actor, id)
      // A call that joins a round joins the read after it too.
      const known = afterRound.get(queued)
      if (known) return known
      const read = (async (): Promise<Result<CalendarStatus, PlanFailure>> => {
        const done = await queued
        if (!done.ok) return done
        await quietly(readIfOld(actor, id, MINUTE))
        const place = await placeOf(ports, actor)
        return place.ok ? statusNow(place.value, id) : done
      })()
      afterRound.set(queued, read)
      return read
    },

    readAll: (actor) =>
      quietly(
        (async () => {
          const all = await connectionsOf()
          await Promise.all(all.map((c) => quietly(readIfOld(actor, c.id, CYCLE_FRESH))))
        })(),
      ),

    syncAll: (actor) =>
      // Every connection is asked at once, a signed-out one too: a sync asked for right after the save joins it.
      quietly(
        (async () => {
          const all = await connectionsOf()
          await Promise.all(all.map((c) => quietly(requestRound(actor, c.id))))
        })(),
      ),

    accept: (actor, id, ids) => decide(actor, id, ids, acceptProposals),

    reject: (actor, id, ids) => decide(actor, id, ids, rejectProposals),

    saveChoices: async (actor, id, choices) => {
      const saved = await onPart(actor, id, (_place, connection, sync) => {
        sync.choices = {
          calendars: { ...choices.calendars },
          sendNew: choices.sendNew,
          saved: true,
          // A tick kept for a connection that cannot read would show nothing and say nothing.
          shown: connection.reads ? [...new Set(choices.shown)] : [],
        }
        return Promise.resolve()
      })
      if (!saved.ok) return saved
      await quietly(readIfOld(actor, id, 0))
      return requestRound(actor, id)
    },

    saveClient: async (actor, provider, id, secret) => {
      const place = await ownPlace(ports, actor)
      if (!place.ok) return place
      await ports.calendarSignIn.saveClient(provider, id, secret)
      const all = await connectionsOf()
      const first = all.find((c) => c.provider === provider) ?? unconnected(provider)
      return ok(await statusOf(place.value, first))
    },

    connectAddress: async (actor, provider, redirect, connection, reads = false) => {
      const place = await ownPlace(ports, actor)
      if (!place.ok) return place
      const all = await ports.calendarSignIn.connections()
      const known = all.find((c) => c.id === connection)
      if (known ? known.provider !== provider : connection !== null && connection !== provider) return fail(NOT_FOUND)
      signInWords.delete(provider)
      return ok(await ports.calendarSignIn.connectAddress(provider, redirect, known ? known.id : null, reads))
    },

    finishConnect: async (actor, provider, answer) => {
      const started = await ports.calendarSignIn.pending(provider, answer.state)
      const place = await ownPlace(ports, actor)
      const connector = ports.connectors[provider]
      const end = (how: { failure: CalendarSignInFailure; words: string | null }) => {
        if (how.words) signInWords.set(provider, how.words)
        else signInWords.delete(provider)
        return fail({ failure: how.failure, connection: started?.connection ?? provider })
      }
      // An answer to a sign-in the planner never started could come from anyone: none of its words are kept.
      if (!place.ok || !started) return end({ failure: 'failed', words: null })
      if (answer.error) {
        return end(signInFailureOf(connector, { error: answer.error, description: answer.description ?? '' }))
      }
      if (!answer.code) return end(signInFailureOf(connector, null))
      let connection: CalendarConnection
      try {
        connection = await ports.calendarSignIn.finishConnect(provider, answer.code, answer.state)
      } catch (err) {
        return end(refusedBy(connector, err))
      }
      signInWords.delete(provider)
      void quietly(requestRound(actor, connection.id))
      // The dialog it comes back to needs the account's list; the events are read after the answer.
      await new Promise<void>((reply) => {
        void quietly(readIfOld(actor, connection.id, 0, reply)).then(reply)
      })
      if (started.reads && !connection.reads) return fail({ failure: 'no-read', connection: connection.id })
      return ok({ connection: connection.id })
    },

    disconnect: async (actor, id) => {
      const place = await ownPlace(ports, actor)
      if (!place.ok) return place
      const connection = await connectionOf(id)
      if (!connection) return fail(NOT_FOUND)
      if (connection.connectedAt !== null) await ports.calendarSignIn.disconnect(id)
      // A read that started before the sign-out would put back what it read.
      await quietly(reading.get(`${place.value.id}/${id}`) ?? Promise.resolve())
      await ports.syncState.forgetAccountRead(place.value.id, id)
      return statusNow(place.value, id)
    },
  }
}
