import { isSession, toMinsk, ymd, type BusyBlock, type Plan, type UserId } from '@lc/plan-domain'
import {
  EMPTY_FOCUS,
  finishStep,
  focusSnapshot,
  lastPutOff,
  postponeSteps,
  postponeTo,
  pullStep,
  reduceFocus,
  reopenStep,
  type FocusCommand,
  type FocusSnapshot,
  type FocusState,
  type FocusWatch,
} from '@lc/plan-domain/focus'
import { studyProgress } from '@lc/plan-domain/insights'

import type { Actor } from '../actor'
import type { PlanFailure } from '../failure'
import type { PlanPorts, PlanRevision } from '../ports'
import { fail, ok, type Result } from '../result'
import { placeOf } from './place'
import type { PlanService } from './plans'
import { takenFrom } from './taken'

/** How often a watched plan's revision is read, to notice a write by another process */
const PLAN_POLL_MS = 3_000

/** How long an opened planner waits for a timer to come: the menu-bar app asks again every 3 s after a start */
const ARRIVAL_WAIT_MS = 10_000

/** How long the time taken outside the plan is reused before it is read again */
const TAKEN_FOR_MS = 10 * 60_000

/** What a command comes to. */
export interface FocusReply {
  readonly snapshot: FocusSnapshot
  /** A finish that logged: the session, what was logged, and the stopwatch as it stood, for an undo */
  readonly finished?: {
    readonly uid: string
    readonly minutes: number
    readonly paused: number
    readonly cleared: FocusWatch
  }
  /** A finish of a long run that logged nothing yet: send it again saying how to log it */
  readonly confirm?: { readonly minutes: number; readonly overnight: boolean }
}

/** One person's stopwatch, the same on every screen that shows it. */
export interface FocusService {
  /**
   * The stopwatch and today's queue for anyone who may read the plan. Only the plan's owner where it can be written
   * has a shared stopwatch: anyone else is given the empty state and `canCommand: false`.
   */
  readonly view: (actor: Actor) => Promise<Result<FocusSnapshot, PlanFailure>>
  /**
   * Applies one press. `conflict` when the state moved since the revision the command names; `forbidden` for anyone
   * who may not command; `invalid` for a finish of a session that is no longer open, the stopwatch kept, and for a
   * session that cannot be put off: not open, on the stopwatch, or with no room left before midnight, and for a
   * reopen of a session that is not done or was skipped, or while the stopwatch holds anything.
   */
  readonly command: (actor: Actor, command: FocusCommand) => Promise<Result<FocusReply, PlanFailure>>
  /**
   * Calls `listener` with a fresh snapshot after every change of the state or the plan; the answer stops it. A
   * screen that is a timer by itself, as the menu-bar app is, says so with `timer`.
   */
  readonly watch: (
    actor: Actor,
    listener: (snapshot: FocusSnapshot) => void,
    options?: { readonly timer?: boolean },
  ) => Promise<Result<() => void, PlanFailure>>
  /**
   * The planner was opened. While a timer watches, or when one comes within 10 s, and the stopwatch stands still
   * outside a break, the paused session goes on, or the session of the moment starts; otherwise nothing changes.
   * Answers the snapshot after it.
   */
  readonly arrive: (actor: Actor) => Promise<Result<FocusSnapshot, PlanFailure>>
}

interface Opened {
  readonly plan: Plan
  /** The person whose stopwatch this is; null for a caller who may not command */
  readonly owner: UserId | null
}

const NOT_OPEN: PlanFailure = { kind: 'invalid', index: 0, message: 'That session is no longer open' }
const BEING_TIMED: PlanFailure = { kind: 'invalid', index: 0, message: 'That session is on the stopwatch' }
const NOT_DONE: PlanFailure = { kind: 'invalid', index: 0, message: 'That session is not done' }
const HOLDS_TIME: PlanFailure = { kind: 'invalid', index: 0, message: 'The stopwatch holds a session already' }
const NOT_MOVABLE: PlanFailure = {
  kind: 'invalid',
  index: 0,
  message: 'That cannot be put off: it has no hours, or its reminder is off',
}

export function createFocusService(ports: PlanPorts, plans: PlanService): FocusService {
  async function open(actor: Actor): Promise<Result<Opened, PlanFailure>> {
    const view = await plans.view(actor)
    if (!view.ok) return view
    const owner = view.value.access === 'owner' && actor.kind === 'person' ? actor.userId : null
    return ok({ plan: view.value.plan, owner })
  }

  // The time taken outside the plan as last read, for a put-off to another day. A press never waits for a calendar
  // that is slow to answer: the read goes on beside it, and its first answer makes a fresh snapshot.
  const taken = new Map<UserId, { at: number; blocks: BusyBlock[] }>()
  async function readTaken(actor: Actor, owner: UserId, now: number): Promise<void> {
    const before = taken.get(owner)
    if (before && now - before.at < TAKEN_FOR_MS) return
    taken.set(owner, { at: now, blocks: before?.blocks ?? [] })
    try {
      const place = await placeOf(ports, actor)
      if (!place.ok) return
      const blocks = await takenFrom(ports, place.value, ymd(toMinsk(now)))
      taken.set(owner, { at: now, blocks })
      if (!before && blocks.length > 0) ports.focusFeed.publish(owner)
    } catch {
      // The blocks of the last read stand until the next one.
    }
  }

  const snapshotOf = (plan: Plan, state: FocusState, owner: UserId | null) => {
    const now = ports.clock.now()
    const progress = studyProgress(plan, toMinsk(now))
    const busy = owner === null ? [] : taken.get(owner)?.blocks
    return focusSnapshot(plan, state, now, owner !== null, progress, busy)
  }

  const view: FocusService['view'] = async (actor) => {
    const opened = await open(actor)
    if (!opened.ok) return opened
    const { plan, owner } = opened.value
    if (owner !== null) void readTaken(actor, owner, ports.clock.now())
    return ok(snapshotOf(plan, owner === null ? EMPTY_FOCUS : await ports.focus.read(owner), owner))
  }

  /** Stores `next` over the state read at `expected`, tells the watchers, and answers the snapshot after it. */
  async function stored(
    actor: Actor,
    owner: UserId,
    next: FocusState,
    expected: number,
  ): Promise<Result<FocusSnapshot, PlanFailure>> {
    const written = await ports.focus.write(owner, next, expected)
    if (!written.ok) return fail({ kind: 'conflict' })
    ports.focusFeed.publish(owner)
    return view(actor)
  }

  // A plan may move without a publish: the MCP server and `pnpm run plan` write it from other processes.
  const watched = new Map<UserId, { count: number; seen: PlanRevision | null; actor: Actor }>()
  let timer: ReturnType<typeof setInterval> | null = null
  const timers = new Map<UserId, number>()
  const revisionOf = async (actor: Actor): Promise<PlanRevision | null> => {
    const revision = await plans.revision(actor)
    return revision.ok ? revision.value : null
  }
  async function poll(): Promise<void> {
    for (const [owner, entry] of watched) {
      const now = await revisionOf(entry.actor)
      if (now === entry.seen) continue
      entry.seen = now
      ports.focusFeed.publish(owner)
    }
  }

  const arrived = new Map<UserId, number>()
  async function begin(actor: Actor, owner: UserId, plan: Plan): Promise<Result<FocusSnapshot, PlanFailure>> {
    arrived.delete(owner)
    const state = await ports.focus.read(owner)
    const now = snapshotOf(plan, state, owner)
    const uid = state.watch?.uid ?? now.current
    const still = (state.watch?.startedAt ?? null) === null && now.block?.kind !== 'rest'
    if (!still || uid === null || !plan.events.some((e) => e.uid === uid && isSession(e) && !e.done)) return ok(now)
    const at = ports.clock.now()
    const next = reduceFocus(state, { type: 'start', uid, revision: state.revision, at }, at)
    const snapshot = await stored(actor, owner, next, state.revision)
    // A press that came first on another screen stands.
    return snapshot.ok ? snapshot : view(actor)
  }

  return {
    view,

    command: async (actor, command) => {
      const opened = await open(actor)
      if (!opened.ok) return opened
      const { plan, owner } = opened.value
      if (owner === null) return fail({ kind: 'forbidden' })
      const state = await ports.focus.read(owner)
      if (command.revision !== state.revision) return fail({ kind: 'conflict' })
      // A device's clock may be off either way: the press lies between the last start and the present.
      const at = Math.min(ports.clock.now(), Math.max(command.at, state.watch?.startedAt ?? command.at))

      const isOpen = (uid: string) => plan.events.some((e) => e.uid === uid && isSession(e) && !e.done)
      // Timing what is not an open session leaves a stopwatch that no finish can log.
      if (command.type === 'start' && !isOpen(command.uid)) return fail(NOT_OPEN)

      if (command.type === 'start' && command.pull) {
        // The plan moves before the stopwatch starts: a failed save must not time a session that stayed behind.
        const pull = pullStep(plan, command.uid, toMinsk(at))
        const moved = pull ? await plans.apply(actor, [pull]) : null
        if (moved && !moved.ok) return moved
      }
      if (command.type === 'postpone') {
        if (!plan.events.some((e) => e.uid === command.uid && !e.done)) return fail(NOT_OPEN)
        if (state.watch?.uid === command.uid) return fail(BEING_TIMED)
        const timed = state.watch?.uid ?? null
        const to = 'to' in command ? postponeTo(plan, command.uid, toMinsk(at), command.to, timed) : null
        const steps =
          'to' in command
            ? to && [to]
            : postponeSteps(plan, command.uid, toMinsk(at), command.minutes, { push: command.push === true, timed })
        if (!steps) return fail(NOT_MOVABLE)
        const again = lastPutOff(state, command.uid, at) !== undefined
        const moved = await plans.apply(actor, steps, { putOff: { uid: command.uid, again } })
        if (!moved.ok) return moved
      }
      if (command.type === 'reopen') {
        const done = plan.events.find((e) => e.uid === command.uid && isSession(e) && e.done && !e.skipped)
        if (!done) return fail(NOT_DONE)
        if (state.watch) return fail(HOLDS_TIME)
        const step = reopenStep(state, done, at)
        // The session opens before the stopwatch takes its time: a failed save must not time a done session.
        const saved = await plans.apply(actor, [step.change])
        if (!saved.ok) return saved
        const snapshot = await stored(actor, owner, step.next, state.revision)
        return snapshot.ok ? ok({ snapshot: snapshot.value }) : snapshot
      }
      if (command.type !== 'finish') {
        const snapshot = await stored(actor, owner, reduceFocus(state, command, at), state.revision)
        return snapshot.ok ? ok({ snapshot: snapshot.value }) : snapshot
      }
      if (!state.watch) return ok({ snapshot: snapshotOf(plan, state, owner) })
      const { uid } = state.watch
      const session = plan.events.find((e) => e.uid === uid && isSession(e) && !e.done)
      if (!session) return fail(NOT_OPEN)
      const step = finishStep(state, session, command.as, at)
      if (step.kind === 'idle') return ok({ snapshot: snapshotOf(plan, state, owner) })
      if (step.kind === 'confirm') {
        const snapshot = await stored(actor, owner, step.next, state.revision)
        if (!snapshot.ok) return snapshot
        return ok({ snapshot: snapshot.value, confirm: { minutes: step.minutes, overnight: step.run.overnight } })
      }
      // The time is logged before the stopwatch lets go of it: a failed save must not lose the run.
      const logged = await plans.apply(actor, [step.change])
      if (!logged.ok) return logged
      const snapshot = await stored(actor, owner, step.next, state.revision)
      if (!snapshot.ok) return snapshot
      const paused = step.change.type === 'session.finish' ? step.change.paused : 0
      return ok({ snapshot: snapshot.value, finished: { uid, minutes: step.minutes, paused, cleared: step.cleared } })
    },

    arrive: async (actor) => {
      const opened = await open(actor)
      if (!opened.ok) return opened
      const { owner } = opened.value
      if (owner === null) return view(actor)
      if (timers.has(owner)) return begin(actor, owner, opened.value.plan)
      arrived.set(owner, ports.clock.now())
      return view(actor)
    },

    watch: async (actor, listener, options) => {
      const place = await placeOf(ports, actor)
      if (!place.ok) return place
      const { owner } = place.value
      const entry = watched.get(owner) ?? { count: 0, seen: await revisionOf(actor), actor }
      entry.count += 1
      watched.set(owner, entry)
      timer ??= setInterval(() => void poll(), PLAN_POLL_MS)
      const isTimer = options?.timer === true
      if (isTimer) timers.set(owner, (timers.get(owner) ?? 0) + 1)
      const waited = ports.clock.now() - (arrived.get(owner) ?? -Infinity)
      if (isTimer && waited <= ARRIVAL_WAIT_MS) {
        const opened = await open(actor)
        if (opened.ok) await begin(actor, owner, opened.value.plan)
      }
      let live = true
      const unsubscribe = ports.focusFeed.subscribe(owner, () => {
        void (async () => {
          // A publish for a plan saved here: the timer need not tell of it again.
          entry.seen = await revisionOf(actor)
          const snapshot = await view(actor)
          if (snapshot.ok && live) listener(snapshot.value)
        })()
      })
      return ok(() => {
        if (!live) return
        live = false
        unsubscribe()
        entry.count -= 1
        if (entry.count === 0) watched.delete(owner)
        if (isTimer) {
          const left = (timers.get(owner) ?? 1) - 1
          if (left > 0) timers.set(owner, left)
          else timers.delete(owner)
        }
        if (watched.size === 0 && timer !== null) {
          clearInterval(timer)
          timer = null
        }
      })
    },
  }
}
