import {
  elapsedAt,
  reduceFocus,
  stoppedAt,
  type FocusCommand,
  type FocusRhythm,
  type FocusSnapshot,
  type FocusState,
  type FocusWatch,
} from '@lc/plan-domain/focus'
import { useEffect, useRef, useState } from 'react'

import { readLocalRhythm } from './use-glass'
import { clearLocalWatch, readLocalWatch } from './use-stopwatch'

/** What the host answers a press with: the route's body, whatever its status. */
export interface FocusReply {
  snapshot: FocusSnapshot
  /** A finish that logged: what was logged, and the stopwatch as it stood, for an undo */
  finished?: { uid: string; minutes: number; paused: number; cleared: FocusWatch }
  /** A finish of a long run that logged nothing yet */
  confirm?: { minutes: number; overnight: boolean }
  /** The stopwatch had moved: `snapshot` is what it holds now, and the press was not applied */
  conflict?: true
  /** The server refused the press, in its words; `snapshot` is what it holds now */
  problem?: string
}

/**
 * The shared stopwatch as the host reaches it. A module imports no server code, so the host passes this in, as it
 * passes `busy`.
 */
export interface FocusSource {
  /** The snapshot the page is first drawn from */
  initial: FocusSnapshot
  /** Sends one press. Rejects only when the server cannot be reached. */
  send: (command: FocusCommand) => Promise<FocusReply>
  /**
   * Calls `onSnapshot` for every snapshot the server pushes and `onOnline` as the stream opens and drops; the answer
   * closes it.
   */
  subscribe: (onSnapshot: (snapshot: FocusSnapshot) => void, onOnline: (online: boolean) => void) => () => void
}

/** A press without what the hook fills in: the revision it answers and the moment on the server's clock */
export type Press = FocusCommand extends infer C ? (C extends FocusCommand ? Omit<C, 'revision' | 'at'> : never) : never

/** The shared stopwatch as a page holds it between answers. */
export interface SharedWatch {
  /** The last snapshot the server gave */
  server: FocusSnapshot
  /** What to add to this page's clock to read the server's */
  offset: number
  /** The press sent and not yet answered */
  pending: FocusCommand | null
}

export const sharedOf = (snapshot: FocusSnapshot, clientNow: number): SharedWatch => ({
  server: snapshot,
  offset: snapshot.now - clientNow,
  pending: null,
})

/** What the page shows: the server's state with the waiting press already applied, so a press shows at once. */
export function shown({ server, pending }: SharedWatch): FocusState {
  if (!pending || pending.type === 'finish') return server.state
  return reduceFocus(server.state, pending, pending.at)
}

/** The stopwatch's reading at the page's own moment `clientNow`. */
export const readingAt = (shared: SharedWatch, clientNow: number): number =>
  elapsedAt(shown(shared).watch, clientNow + shared.offset)

/** A press taken: it waits for its answer, and no second one is taken meanwhile. */
export const pressed = (shared: SharedWatch, command: FocusCommand): SharedWatch =>
  shared.pending ? shared : { ...shared, pending: command }

/**
 * The server's answer to `command`. Its state replaces what was shown, unless the stream already gave a later one:
 * an answer may be slower than the event that follows it. Only the press answered stops waiting.
 */
export function answered(
  shared: SharedWatch,
  command: FocusCommand,
  snapshot: FocusSnapshot,
  clientNow: number,
): SharedWatch {
  const pending = shared.pending === command ? null : shared.pending
  if (snapshot.state.revision < shared.server.state.revision) return { ...shared, pending }
  return { ...sharedOf(snapshot, clientNow), pending }
}

/**
 * A snapshot pushed on the stream. An older one than the page holds is ignored. A waiting press is kept while the
 * server is still at the revision it was made for, and dropped once the server is past it: its answer will be a
 * conflict, and the server's state already shows.
 */
export function heard(shared: SharedWatch, snapshot: FocusSnapshot, clientNow: number): SharedWatch {
  if (snapshot.state.revision < shared.server.state.revision) return shared
  const { pending } = shared
  const kept = pending && pending.revision === snapshot.state.revision ? pending : null
  return { ...sharedOf(snapshot, clientNow), pending: kept }
}

/**
 * The stopwatch the page kept in the browser before it was shared, as the server is to hold it: stopped, with its
 * time to `now`. Null when the browser held none, or the server holds one already: the server's wins.
 */
export const migrated = (local: FocusWatch | null, server: FocusWatch | null, now: number): FocusWatch | null =>
  local && !server ? stoppedAt(local, now) : null

const sameRhythm = (a: FocusRhythm, b: FocusRhythm) => a.mode === b.mode && a.work === b.work && a.rest === b.rest

/**
 * The rhythm the page kept in the browser before it was shared, when the server has never been told one. Null when
 * the browser kept none, it is the server's already, or the server's state was ever changed: its rhythm may then be
 * a choice made on another screen.
 */
export const migratedRhythm = (local: FocusRhythm | null, server: FocusState): FocusRhythm | null =>
  local && server.revision === 0 && !sameRhythm(local, server.rhythm) ? local : null

/** How often a press that could not be sent is tried again */
const RETRY_MS = 3_000

export type SharedHandle = NonNullable<ReturnType<typeof useSharedWatch>>

/**
 * The shared stopwatch of `source` for the page; null without a source, or when the caller may not command: the page
 * then keeps its own stopwatch in the browser. A press shows at once and is sent; while the server cannot be
 * reached it waits and is sent when the stream is back. A finish does not wait: it is told to have failed.
 */
export function useSharedWatch(source: FocusSource | undefined) {
  const usable = source?.initial.canCommand === true ? source : null
  // The offset is unknown until the stream's first snapshot arrives: none is assumed, so the server's render and the
  // browser's agree.
  const [shared, setShared] = useState<SharedWatch | null>(() =>
    usable ? sharedOf(usable.initial, usable.initial.now) : null,
  )
  const [offline, setOffline] = useState(false)
  const [conflicted, setConflicted] = useState(false)
  const [lost, setLost] = useState(false)
  const held = useRef(shared)
  const inFlight = useRef(false)

  const apply = (change: (current: SharedWatch) => SharedWatch) => {
    if (!held.current) return
    held.current = change(held.current)
    setShared(held.current)
  }

  /** Sends `command`, which is already pending. Null when the server could not be reached. */
  async function deliver(command: FocusCommand, waits: boolean): Promise<FocusReply | null> {
    if (!usable) return null
    inFlight.current = true
    try {
      const reply = await usable.send(command)
      apply((current) => answered(current, command, reply.snapshot, Date.now()))
      setOffline(false)
      setConflicted(reply.conflict === true)
      return reply
    } catch {
      if (waits) {
        setOffline(true)
      } else {
        // One request failing says nothing of the stream, and nothing will send this press again.
        setLost(true)
        apply((current) => ({ ...current, pending: null }))
      }
      return null
    } finally {
      inFlight.current = false
    }
  }

  const deliverRef = useRef(deliver)
  deliverRef.current = deliver

  useEffect(() => {
    if (!usable) return undefined
    return usable.subscribe(
      (snapshot) => apply((current) => heard(current, snapshot, Date.now())),
      (online) => {
        setOffline(!online)
        const waiting = held.current?.pending
        if (online && waiting && !inFlight.current) void deliverRef.current(waiting, true)
      },
    )
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- the source is the host's for the life of the page
  }, [])

  /**
   * Takes a press. Null when it was not answered: another press waits, or the server could not be reached. A press
   * that waits is sent again when the stream is back; a finish does not wait.
   */
  const press = (body: Press): Promise<FocusReply | null> => {
    const current = held.current
    if (!current || current.pending) return Promise.resolve(null)
    const command: FocusCommand = { ...body, revision: current.server.state.revision, at: Date.now() + current.offset }
    setLost(false)
    apply((before) => pressed(before, command))
    return deliver(command, command.type !== 'finish')
  }

  const pressRef = useRef(press)
  pressRef.current = press

  // The stream coming back is not the only sign: one request may fail while the stream stays up.
  const stuck = offline && shared !== null && shared.pending !== null
  useEffect(() => {
    if (!stuck) return undefined
    const timer = window.setInterval(() => {
      const waiting = held.current?.pending
      if (waiting && !inFlight.current) void deliverRef.current(waiting, true)
    }, RETRY_MS)
    return () => window.clearInterval(timer)
  }, [stuck])

  useEffect(() => {
    if (!usable) return
    const watch = migrated(readLocalWatch(), usable.initial.state.watch, Date.now())
    const rhythm = migratedRhythm(readLocalRhythm(), usable.initial.state)
    clearLocalWatch()
    // One press is taken at a time: the rhythm follows the stopwatch.
    const move = async () => {
      if (watch) await pressRef.current({ type: 'restore', watch })
      if (rhythm) await pressRef.current({ type: 'rhythm', rhythm })
    }
    void move()
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- once, as the page opens
  }, [])

  if (!shared) return null
  return {
    state: shown(shared),
    offset: shared.offset,
    /** A press was sent and is not answered yet: the controls take no other */
    waiting: shared.pending !== null,
    offline,
    /** The last press lost to one made elsewhere */
    conflicted,
    /** The last press could not be sent and is not kept: a finish */
    lost,
    press,
  }
}
