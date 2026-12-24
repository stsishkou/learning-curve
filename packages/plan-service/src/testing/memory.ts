import {
  applyEdits,
  backupKind,
  type BackupFiles,
  emptyEdits,
  emptyHistory,
  parseRevisions,
  type BusyBlock,
  type CalendarProvider,
  type Plan,
  type PlanId,
  type PushDevice,
  type Revisions,
  type StoredPlanFile,
  type UserId,
} from '@lc/plan-domain'
import { fixtureBase, intakePages, type RecordedPage } from '@lc/plan-domain/fixtures'
import { EMPTY_FOCUS, type FocusState } from '@lc/plan-domain/focus'
import type { PlanShare } from '@lc/plan-domain/ics'
import { EMPTY_CONFLICTS, type ConflictState } from '@lc/plan-domain/insights'
import type { NoteVersion, SessionNote } from '@lc/plan-domain/notes'
import type { Solve } from '@lc/plan-domain/rebalance'
import { parseAccountRead, parseCalendarSync, type AccountRead, type CalendarSync } from '@lc/plan-domain/sync'

import { DEFAULT_PLAN, LOCAL_OWNER } from '../actor'
import type {
  AccountReader,
  BusyFeedSetting,
  CalendarAdapter,
  CalendarConnector,
  PlanPorts,
  PlanRevision,
  PushSender,
  StoredPlan,
} from '../ports'
import { ended } from '../queue'
import { fail, ok } from '../result'
import { memoryCoursePages } from './pages'

/** What `createMemoryPorts` can be told; every field is optional. */
export interface MemoryPortsOptions {
  /** The generated schedule the stored plan starts from; default: the domain's `fixtureBase` */
  readonly base?: Plan | undefined
  /** Who owns the stored plan; default: `LOCAL_OWNER` */
  readonly owner?: UserId | undefined
  /** Whether the host can write; default true. When false, `plans.revision` answers null. */
  readonly writable?: boolean | undefined
  /** The busy time the memory busy reader knows, whatever address it is asked for */
  readonly busy?: readonly BusyBlock[] | undefined
  /** The busy-calendar address the owner's settings start with */
  readonly busyFeed?: BusyFeedSetting | undefined
  /** The solver a re-balance runs on; default: one that rejects, as memory has none */
  readonly solve?: Solve | undefined
  /** The fixed time `clock.now()` gives; default: real time */
  readonly now?: number | undefined
  /** The sender of pushes; default: none, as a host without VAPID keys */
  readonly pusher?: PushSender | undefined
  /** The course pages `coursePages` serves, by address; default: the recorded `intakePages` */
  readonly pages?: Readonly<Record<string, RecordedPage>> | undefined
}

/**
 * Every port in memory, for tests of use cases. `conflictsLeft` is how many `plans.save` calls answer `'conflict'`
 * first, storing nothing; a test sets it on this object to make two writers meet.
 */
export type MemoryPorts = PlanPorts & { conflictsLeft: number }

const noApps = (): Promise<never> => Promise.reject(new Error('No calendar apps in memory'))

const noAdapter: CalendarAdapter = {
  insertCalendar: noApps,
  renameCalendar: noApps,
  deleteCalendar: noApps,
  readCalendar: noApps,
  getEvent: noApps,
  insertEvent: noApps,
  patchEvent: noApps,
  moveEvent: noApps,
  deleteEvent: noApps,
  restoreRepeat: noApps,
}

const noReader: AccountReader = { calendars: noApps, events: noApps }

const noConnector = (provider: CalendarProvider): CalendarConnector => ({
  provider,
  auth: {
    authorize: '',
    token: '',
    scope: '',
    page: {},
    scopeOnToken: false,
    granted: () => false,
    reads: () => false,
  },
  adapter: () => noAdapter,
  reader: () => noReader,
  problemOf: () => null,
  accountOf: () => Promise.resolve(null),
})

const noSolver: Solve = () => Promise.reject(new Error('No solver in memory'))

/**
 * The ports of the plan held in memory: one plan, `DEFAULT_PLAN`, owned by `options.owner` (default `LOCAL_OWNER`),
 * with no edits and no history. Reads and writes copy what passes through, as every adapter must. No calendar app
 * is set up or connected, so a round after a save ends at once; connectors, every other sign-in call and tokens
 * reject with `Error('No calendar apps in memory')`. For tests of use cases; an adapter's tests run the contract
 * suites against its own ports instead.
 */
export function createMemoryPorts(options: MemoryPortsOptions = {}): MemoryPorts {
  const owner = options.owner ?? LOCAL_OWNER
  const writable = options.writable ?? true
  const base = structuredClone(options.base ?? fixtureBase)
  const edits = emptyEdits()

  let stored: StoredPlan = {
    id: DEFAULT_PLAN,
    owner,
    base,
    edits,
    history: emptyHistory(edits),
    plan: applyEdits(base, edits).plan,
    revision: 'r0',
  }
  let writes = 0

  const files = new Map<UserId, Map<string, StoredPlanFile>>()
  const feeds = new Map<PlanId, Revisions>()
  const syncs = new Map<string, CalendarSync>()
  const reads = new Map<string, AccountRead>()
  const syncTails = new Map<PlanId, Promise<void>>()
  const addresses = new Map<UserId, string>()
  const backups = new Map<UserId, BackupFiles>()
  const focuses = new Map<UserId, FocusState>()
  const notes = new Map<UserId, Map<string, SessionNote>>()
  const notesOf = (who: UserId) => {
    const mine = notes.get(who) ?? new Map<string, SessionNote>()
    notes.set(who, mine)
    return mine
  }
  const shares = new Map<UserId, PlanShare[]>()
  const devices = new Map<UserId, PushDevice[]>()
  const conflicts = new Map<UserId, ConflictState>()
  const noteVersions = new Map<UserId, NoteVersion[]>()
  const listeners = new Map<UserId, Set<() => void>>()
  if (options.busyFeed?.url) addresses.set(owner, options.busyFeed.url)
  const fixed = options.busyFeed?.fixed ?? false
  const { now } = options

  const ports: MemoryPorts = {
    conflictsLeft: 0,
    plans: {
      get: (id) => Promise.resolve(id === stored.id ? structuredClone(stored) : null),
      listOwned: (who) =>
        Promise.resolve(who === stored.owner ? [{ id: stored.id, title: stored.plan.meta.title }] : []),
      revision: (id) => Promise.resolve(writable && id === stored.id ? stored.revision : null),
      save: (id, next, expected) => {
        if (id !== stored.id) return Promise.reject(new Error(`No plan ${id} in memory`))
        if (ports.conflictsLeft > 0) {
          ports.conflictsLeft -= 1
          return Promise.resolve(fail('conflict'))
        }
        if (expected !== stored.revision) return Promise.resolve(fail('conflict'))
        writes += 1
        const revision: PlanRevision = `r${writes}`
        stored = { ...stored, ...structuredClone(next), revision }
        return Promise.resolve(ok(revision))
      },
    },
    library: {
      list: (who) => Promise.resolve(structuredClone([...(files.get(who)?.values() ?? [])])),
      get: (who, id) => Promise.resolve(structuredClone(files.get(who)?.get(id) ?? null)),
      put: (who, file) => {
        const mine = files.get(who) ?? new Map<string, StoredPlanFile>()
        mine.set(file.id, structuredClone(file))
        files.set(who, mine)
        return Promise.resolve()
      },
      remove: (who, id) => {
        files.get(who)?.delete(id)
        return Promise.resolve()
      },
    },
    syncState: {
      feedRevisions: (plan) => Promise.resolve(structuredClone(feeds.get(plan) ?? parseRevisions(null))),
      saveFeedRevisions: (plan, revisions) => {
        feeds.set(plan, structuredClone(revisions))
        return Promise.resolve()
      },
      calendarSync: (plan, connection) =>
        Promise.resolve(structuredClone(syncs.get(`${plan}/${connection}`) ?? parseCalendarSync(null))),
      saveCalendarSync: (plan, connection, sync) => {
        syncs.set(`${plan}/${connection}`, structuredClone(sync))
        return Promise.resolve()
      },
      accountRead: (plan, connection) =>
        Promise.resolve(structuredClone(reads.get(`${plan}/${connection}`) ?? parseAccountRead(null))),
      saveAccountRead: (plan, connection, read) => {
        reads.set(`${plan}/${connection}`, structuredClone(read))
        return Promise.resolve()
      },
      forgetAccountRead: (plan, connection) => {
        reads.delete(`${plan}/${connection}`)
        return Promise.resolve()
      },
      exclusive: (plan, work) => {
        const before = syncTails.get(plan) ?? Promise.resolve()
        const next = (async () => {
          await before
          return work()
        })()
        syncTails.set(plan, ended(next))
        return next
      },
    },
    settings: {
      busyFeed: (who) => Promise.resolve({ url: addresses.get(who) ?? null, fixed }),
      setBusyFeed: (who, url) => {
        if (url === null) addresses.delete(who)
        else addresses.set(who, url)
        return Promise.resolve()
      },
    },
    focus: {
      read: (who) => Promise.resolve(structuredClone(focuses.get(who) ?? EMPTY_FOCUS)),
      write: (who, next, expected) => {
        if ((focuses.get(who) ?? EMPTY_FOCUS).revision !== expected) return Promise.resolve(fail('conflict'))
        focuses.set(who, structuredClone(next))
        return Promise.resolve(ok(undefined))
      },
    },
    notes: {
      read: (who) => Promise.resolve(structuredClone([...(notes.get(who)?.values() ?? [])])),
      write: (who, note, expected) => {
        const mine = notesOf(who)
        if ((mine.get(note.key)?.revision ?? 0) !== expected) return Promise.resolve(fail('conflict'))
        mine.set(note.key, structuredClone(note))
        return Promise.resolve(ok(undefined))
      },
      remove: (who, key, expected) => {
        const mine = notesOf(who)
        if ((mine.get(key)?.revision ?? 0) !== expected) return Promise.resolve(fail('conflict'))
        mine.delete(key)
        return Promise.resolve(ok(undefined))
      },
      versions: (who) => Promise.resolve(structuredClone(noteVersions.get(who) ?? [])),
      changeVersions: (who, change) => {
        const next = change(structuredClone(noteVersions.get(who) ?? []))
        if (next) noteVersions.set(who, structuredClone(next))
        return Promise.resolve()
      },
    },
    shares: {
      list: (who) => Promise.resolve(structuredClone(shares.get(who) ?? [])),
      find: (key) => {
        for (const [who, mine] of shares) {
          const share = mine.find((one) => one.key === key)
          if (share) return Promise.resolve({ owner: who, share: structuredClone(share) })
        }
        return Promise.resolve(null)
      },
      change: (who, change) => {
        const next = change(structuredClone(shares.get(who) ?? []))
        shares.set(who, structuredClone(next))
        return Promise.resolve(next)
      },
    },
    push: {
      list: (who) => Promise.resolve(structuredClone(devices.get(who) ?? [])),
      change: (who, change) => {
        const next = change(structuredClone(devices.get(who) ?? []))
        devices.set(who, structuredClone(next))
        return Promise.resolve(next)
      },
    },
    conflicts: {
      read: (who) => Promise.resolve(structuredClone(conflicts.get(who) ?? EMPTY_CONFLICTS)),
      change: (who, change) => {
        const next = change(structuredClone(conflicts.get(who) ?? EMPTY_CONFLICTS))
        conflicts.set(who, structuredClone(next))
        return Promise.resolve(next)
      },
    },
    pusher: options.pusher ?? null,
    backup: {
      read: (who) => Promise.resolve({ ...backups.get(who) }),
      replace: (who, next) => {
        const unknown = Object.keys(next).find((name) => backupKind(name) === null)
        if (unknown !== undefined) return Promise.reject(new Error(`Not a file of a backup: ${unknown}`))
        backups.set(who, { ...next })
        return Promise.resolve()
      },
    },
    focusFeed: {
      publish: (who) => {
        for (const listener of listeners.get(who) ?? []) {
          try {
            listener()
          } catch {
            // one listener's failure is not another's
          }
        }
      },
      subscribe: (who, listener) => {
        const mine = listeners.get(who) ?? new Set<() => void>()
        listeners.set(who, mine)
        // A wrapper, so the same function subscribed twice is two listeners.
        const own = () => listener()
        mine.add(own)
        return () => void mine.delete(own)
      },
    },
    busy: {
      read: (_url, from, to) =>
        Promise.resolve(
          structuredClone(
            (options.busy ?? []).filter((block) => block.e > from && block.s < to).toSorted((a, b) => a.s - b.s),
          ),
        ),
    },
    coursePages: memoryCoursePages(options.pages ?? intakePages),
    solve: options.solve ?? noSolver,
    connectors: { google: noConnector('google'), outlook: noConnector('outlook') },
    calendarSignIn: {
      configured: () => Promise.resolve(false),
      connections: () => Promise.resolve([]),
      saveClient: noApps,
      connectAddress: noApps,
      pending: () => Promise.resolve(null),
      finishConnect: noApps,
      disconnect: noApps,
    },
    calendarTokens: { token: noApps },
    clock: { now: now === undefined ? Date.now : () => now },
    host: { writable: () => writable, publicPlan: null },
  }
  return ports
}
