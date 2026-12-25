import {
  KEPT_LIMIT,
  afterPurge,
  applyChange,
  applyEdits,
  editedUids,
  emptyHistory,
  foldTo,
  forgetRoad,
  historyEdits,
  historyView,
  inSync,
  nameStep,
  purgeHistory,
  purgeTrash,
  putBack,
  recordChange,
  reviseEvents,
  tidy,
  trashOf,
  travel,
  withKeys,
  type Plan,
  type PlanAccess,
  type PlanChange,
  type PlanEdits,
  type PlanHistory,
  type PlanId,
  type PlanView,
  type Revisions,
  type StepSource,
  type TidyRecipe,
} from '@lc/plan-domain'
import { courseFinishes } from '@lc/plan-domain/insights'
import {
  planWritten,
  previewUpdate,
  travelOutcome,
  type PlanWritten,
  type UpdatePreview,
} from '@lc/plan-domain/protocol'

import { mustOwn } from '../access'
import type { Actor } from '../actor'
import type { PlanFailure } from '../failure'
import type { PlanPorts, PlanRevision, StoredPlan } from '../ports'
import { fail, ok, type Result } from '../result'
import { openPlan, placeOf } from './place'

/** A plan regenerated from its stored base and edits, as `pnpm run plan` reports it. */
export interface PlanRebuild {
  readonly view: PlanView
  /** uids of the edited events the schedule no longer generates; their edits are kept */
  readonly orphans: readonly string[]
}

/** The plan as its calendar feeds serve it, with the version of each of its events. */
export interface PlanFeed {
  readonly plan: Plan
  readonly revisions: Revisions
}

/** How changes are stored: from which calendar app, and over which revision of the plan they were worked out on. */
export interface ApplyOptions {
  /** The calendar app they were made in, when not here */
  readonly source?: StepSource | undefined
  /** The revision of the view they were worked out on: a plan written since answers `stale`, storing nothing */
  readonly over?: PlanRevision | undefined
  /** The change puts this event off from its reminder; `again`, not for the first time that day */
  readonly putOff?: { readonly uid: string; readonly again: boolean } | undefined
}

/** What an update would do, worked out on the plan at `revision`. */
export interface PlanPreview extends UpdatePreview {
  readonly revision: PlanRevision
}

/** What moving the plan to a point of its history would do, with the revision of the plan it was worked out on. */
export interface TravelPreview {
  readonly preview: UpdatePreview
  /** For `travel` to be made over: a plan written since answers `stale` */
  readonly over: PlanRevision
}

/**
 * The plan of the actor a call is made for: a person's first own plan, or the host's public plan for anyone else.
 * No plan id crosses it. Every method can answer `signed-out` (nobody is signed in and no plan is public) or
 * `not-found` (the person has no plan and none is public). A write answers `forbidden` to a reader, as the owner is
 * on a read-only host, and `conflict` when the plan was written elsewhere twice while it ran.
 */
export interface PlanService {
  /** The plan as the actor may see it: the plan, what they may do with it, what they can undo and restore. */
  readonly view: (actor: Actor) => Promise<Result<PlanView, PlanFailure>>
  /** The plan alone, for reads that need nothing else: the guide, the accuracy report, a calendar file. */
  readonly read: (actor: Actor) => Promise<Result<Plan, PlanFailure>>
  /**
   * Moves whenever the plan is written, by anyone; the page polls it to notice writes made elsewhere. Null where
   * nothing can write the plan, so the page stops asking.
   */
  readonly revision: (actor: Actor) => Promise<Result<PlanRevision | null, PlanFailure>>
  /**
   * Stores the changes in order, each a step of the history, and answers the plan they give. None is stored when
   * one does not fit: `invalid` names it by its place in `changes`.
   */
  readonly apply: (
    actor: Actor,
    changes: readonly PlanChange[],
    options?: ApplyOptions,
  ) => Promise<Result<PlanView, PlanFailure>>
  /**
   * What the changes would do to the plan, and the revision of the plan it was worked out on, for `apply` to hold
   * the changes to. Nothing is stored, so a reader may ask too.
   */
  readonly preview: (actor: Actor, changes: readonly PlanChange[]) => Promise<Result<PlanPreview, PlanFailure>>
  /**
   * Moves the plan to a step of its history: 0 is before the first change, the number of steps the latest. With `over`,
   * the revision a preview of the move was worked out on, a plan written since answers `stale`, storing nothing.
   */
  readonly travel: (actor: Actor, cursor: number, over?: PlanRevision) => Promise<Result<PlanView, PlanFailure>>
  /**
   * What moving the plan to `cursor` would do, as `preview` answers it: the plan there and how it differs from the plan
   * now, with the revision it was worked out on. Nothing is stored, so a reader may ask too.
   */
  readonly historyPreview: (actor: Actor, cursor: number) => Promise<Result<TravelPreview, PlanFailure>>
  /**
   * Tidies the history by `recipes`, with the courses the plan has finished; what goes can be put back. The history
   * operations below change the history and never the plan. With `over`, the revision of the view the operation was
   * picked on, a plan written since answers `stale`, storing nothing, as `travel` does.
   */
  readonly tidyHistory: (
    actor: Actor,
    recipes: readonly TidyRecipe[],
    over?: PlanRevision,
  ) => Promise<Result<PlanView, PlanFailure>>
  /** Puts the steps of the last tidy back under the ones recorded since: `invalid` when there is nothing to put back. */
  readonly putBackHistory: (actor: Actor) => Promise<Result<PlanView, PlanFailure>>
  /**
   * Names the step at `index` a kept point; an empty name takes the name off. `invalid` for no such step, or when every
   * kept point already has a name.
   */
  readonly nameHistoryStep: (
    actor: Actor,
    index: number,
    name: string,
    over?: PlanRevision,
  ) => Promise<Result<PlanView, PlanFailure>>
  /** Folds the applied steps after `cursor` into the current one, so that undoing it goes back to `cursor`. */
  readonly foldHistory: (actor: Actor, cursor: number, over?: PlanRevision) => Promise<Result<PlanView, PlanFailure>>
  /** Forgets a road not taken. */
  readonly forgetRoad: (actor: Actor, id: string) => Promise<Result<PlanView, PlanFailure>>
  /**
   * Regenerates the plan from its stored base and edits, purges what has outstayed the trash and keeps the history:
   * what `pnpm run plan` runs. `orphans` are the edited events the schedule no longer has.
   */
  readonly rebuild: (actor: Actor) => Promise<Result<PlanRebuild, PlanFailure>>
  /**
   * The plan for its calendar feeds, with each event's version brought up to it and kept where the host can write:
   * a change counts from the first time it is written or served.
   */
  readonly feed: (actor: Actor) => Promise<Result<PlanFeed, PlanFailure>>
  /**
   * Calls `listener` with where the plan stands after each write that changed its revision: at once for one saved
   * here, within a few seconds for one saved by another process (the MCP server, `pnpm run plan`). `since` is the
   * revision the caller already holds, so a write between its read and the watch is told too. The answer stops it.
   */
  readonly watch: (
    actor: Actor,
    listener: (written: PlanWritten) => void,
    since?: PlanRevision | null,
  ) => Promise<Result<() => void, PlanFailure>>
}

/** How often a watched plan's revision is read, to notice a write by another process */
const WATCH_POLL_MS = 3_000

/** The stored history, or an empty one from `edits` when they were changed past it, by hand or by `git pull`. */
const historyFor = (history: PlanHistory, edits: PlanEdits): PlanHistory =>
  inSync(history, edits) ? history : emptyHistory(edits)

/** `plan` dated as `stored` when nothing else in it changed: a save that changes nothing leaves the file as it was. */
function dated(plan: Plan, stored: Plan): Plan {
  const kept = { ...plan, meta: { ...plan.meta, generated: stored.meta.generated } }
  return JSON.stringify(kept) === JSON.stringify(stored) ? kept : plan
}

const viewOf = (
  plan: Pick<StoredPlan, 'id' | 'base' | 'edits' | 'history' | 'plan' | 'revision'>,
  access: PlanAccess,
  now: number,
): PlanView => ({
  id: plan.id,
  plan: plan.plan,
  access,
  edited: editedUids(plan.edits),
  trash: trashOf(plan.base, plan.edits, now),
  history: historyView(purgeHistory(historyFor(plan.history, plan.edits), now)),
  revision: plan.revision,
})

/** The history as it is stored: without what has outstayed the 30 days, and with every step's key. */
const toStore = (history: PlanHistory, now: number): PlanHistory => withKeys(purgeHistory(history, now))

const invalid = (index: number, err: unknown): PlanFailure => ({
  kind: 'invalid',
  index,
  message: err instanceof Error ? err.message : String(err),
})

/** A write run once more, on a fresh read, when another writer saved the plan meanwhile. */
async function retried<T>(write: () => Promise<Result<T, PlanFailure>>): Promise<Result<T, PlanFailure>> {
  const first = await write()
  return !first.ok && first.error.kind === 'conflict' ? write() : first
}

/**
 * The plan service over `ports`. `afterSave` is told after `apply` and `travel` saved, so connected calendar apps can
 * be sent the change; it must not wait for them.
 */
export function createPlanService(ports: PlanPorts, afterSave: (actor: Actor) => void): PlanService {
  /** The feed revisions brought up to `plan`, kept only where the host can write. */
  async function revised(id: PlanId, plan: Plan): Promise<Revisions> {
    const stored = await ports.syncState.feedRevisions(id)
    if (!ports.host.writable()) return stored
    const next = reviseEvents(stored, plan.events, ports.clock.now())
    if (JSON.stringify(next) !== JSON.stringify(stored)) await ports.syncState.saveFeedRevisions(id, next)
    return next
  }

  /** The actor's plan as stored, for its owner to change. */
  async function owned(actor: Actor): Promise<Result<StoredPlan, PlanFailure>> {
    const opened = await openPlan(ports, actor)
    if (!opened.ok) return opened
    const allowed = mustOwn(opened.value.access)
    return allowed.ok ? ok(opened.value.stored) : allowed
  }

  /**
   * Saves `edits` over `stored` with their history, as `pnpm run plan` writes them: without what has outstayed the
   * trash, on the base the schedule gives now.
   */
  async function store(
    stored: StoredPlan,
    edits: PlanEdits,
    history: PlanHistory,
  ): Promise<Result<PlanRebuild, PlanFailure>> {
    const now = ports.clock.now()
    const kept = purgeTrash(stored.base, edits, now)
    const result = applyEdits(stored.base, kept)
    const plan = dated(result.plan, stored.plan)
    // A move along the history lands on a snapshot taken before the purge: kept as it was, the history would no
    // longer describe the edits saved, and the next read would start it again.
    const next = toStore(afterPurge(history, edits, kept), now)
    const saved = await ports.plans.save(stored.id, { edits: kept, history: next, plan }, stored.revision)
    if (!saved.ok) return fail({ kind: 'conflict' })
    await revised(stored.id, plan)
    const view = viewOf({ ...stored, edits: kept, history: next, plan, revision: saved.value }, 'owner', now)
    return ok({ view, orphans: result.orphans })
  }

  /** A write that answers the plan, followed by `afterSave` once it was saved. */
  async function writeAndTell(
    actor: Actor,
    write: () => Promise<Result<PlanRebuild, PlanFailure>>,
  ): Promise<Result<PlanView, PlanFailure>> {
    const result = await retried(write)
    if (!result.ok) return result
    afterSave(actor)
    return ok(result.value.view)
  }

  /**
   * Stores the history `change` answers in place of the stored one, beside the same edits and plan. The plan does not
   * move, so connected calendar apps have nothing to be sent. With `over`, a plan written since answers `stale`.
   */
  function changeHistory(
    actor: Actor,
    change: (history: PlanHistory, plan: Plan, now: number) => Result<PlanHistory, PlanFailure>,
    over?: PlanRevision,
  ): Promise<Result<PlanView, PlanFailure>> {
    return retried(async () => {
      const stored = await owned(actor)
      if (!stored.ok) return stored
      // A step's index or a tidy's preview means other steps once the history moved: the operation would not be the
      // one picked.
      if (over !== undefined && stored.value.revision !== over) return fail({ kind: 'stale' })
      const { edits, plan, revision } = stored.value
      const now = ports.clock.now()
      const changed = change(purgeHistory(historyFor(stored.value.history, edits), now), plan, now)
      if (!changed.ok) return changed
      // Steps put back from a tidy hold snapshots taken before a later purge of the trash: the point the history lands
      // on takes the edits stored, or the next read would start the history again.
      const history = toStore(afterPurge(changed.value, historyEdits(changed.value), edits), now)
      if (history === stored.value.history) return ok(viewOf(stored.value, 'owner', now))
      const saved = await ports.plans.save(stored.value.id, { edits, history, plan }, revision)
      if (!saved.ok) return fail({ kind: 'conflict' })
      return ok(viewOf({ ...stored.value, history, revision: saved.value }, 'owner', now))
    })
  }

  return {
    view: async (actor) => {
      const opened = await openPlan(ports, actor)
      if (!opened.ok) return opened
      return ok(viewOf(opened.value.stored, opened.value.access, ports.clock.now()))
    },

    read: async (actor) => {
      const opened = await openPlan(ports, actor)
      return opened.ok ? ok(opened.value.stored.plan) : opened
    },

    watch: async (actor, listener, since) => {
      const place = await placeOf(ports, actor)
      if (!place.ok) return place
      const revisionNow = async () => (ports.host.writable() ? await ports.plans.revision(place.value.id) : null)
      let seen = since === undefined ? await revisionNow() : since
      let live = true
      const check = async () => {
        if ((await revisionNow()) === seen) return
        const opened = await openPlan(ports, actor)
        if (!opened.ok || !live) return
        const { stored, access } = opened.value
        // The revision of what was read, not of the first look: a write between the two is told by the next check.
        const revision = ports.host.writable() ? stored.revision : null
        if (revision === seen) return
        seen = revision
        listener(planWritten(revision, viewOf(stored, access, ports.clock.now()).history))
      }
      // Every save made here publishes on the owner's feed (`createPlanServices`); the poll catches the rest.
      const unsubscribe = ports.focusFeed.subscribe(place.value.owner, () => void check())
      const timer = setInterval(() => void check(), WATCH_POLL_MS)
      return ok(() => {
        live = false
        clearInterval(timer)
        unsubscribe()
      })
    },

    revision: async (actor) => {
      const place = await placeOf(ports, actor)
      if (!place.ok) return place
      return ok(ports.host.writable() ? await ports.plans.revision(place.value.id) : null)
    },

    apply: (actor, changes, { source, over, putOff } = {}) =>
      writeAndTell(actor, async () => {
        const stored = await owned(actor)
        if (!stored.ok) return stored
        if (over !== undefined && stored.value.revision !== over) return fail({ kind: 'stale' })
        const { base } = stored.value
        const now = ports.clock.now()
        let history = historyFor(stored.value.history, stored.value.edits)
        // Purged first, as the save purges again: the last step then holds exactly the edits stored.
        let edits = purgeTrash(base, stored.value.edits, now)
        for (const [index, change] of changes.entries()) {
          const before = applyEdits(base, edits).plan
          try {
            edits = applyChange(base, edits, change, now)
          } catch (err) {
            return fail(invalid(index, err))
          }
          // A calendar app's round is not marked: its own point stands before a run of its edits, not before each round.
          const mark = index === 0 && changes.length > 1 && source === undefined ? 'update' : undefined
          history = recordChange(history, before, change, edits, source, now, mark, putOff)
        }
        return store(stored.value, edits, history)
      }),

    preview: async (actor, changes) => {
      const opened = await openPlan(ports, actor)
      if (!opened.ok) return opened
      const { plan, base, edits, revision } = opened.value.stored
      // A course picked up gets its sessions back from the edits, which the plan as shown no longer holds.
      const from = changes.some((change) => change.type === 'calendar.aside') ? { base, edits } : undefined
      return ok({ ...previewUpdate(plan, [...changes], ports.clock.now(), from), revision })
    },

    travel: (actor, cursor, over) =>
      writeAndTell(actor, async () => {
        const stored = await owned(actor)
        if (!stored.ok) return stored
        // A step's place means another step once the history moved: the move would not be the one previewed.
        if (over !== undefined && stored.value.revision !== over) return fail({ kind: 'stale' })
        const history = travel(historyFor(stored.value.history, stored.value.edits), cursor)
        return store(stored.value, historyEdits(history), history)
      }),

    historyPreview: async (actor, cursor) => {
      const opened = await openPlan(ports, actor)
      if (!opened.ok) return opened
      const { base, edits, history, plan, revision } = opened.value.stored
      const now = ports.clock.now()
      const moved = travel(historyFor(history, edits), cursor)
      // Purged as `travel` stores it, so the preview is the plan the move would give.
      const there = applyEdits(base, purgeTrash(base, historyEdits(moved), now)).plan
      return ok({ preview: travelOutcome(plan, there), over: revision })
    },

    tidyHistory: (actor, recipes, over) =>
      changeHistory(
        actor,
        (history, plan, now) => {
          const finished = courseFinishes(plan).map((finish) => finish.calendar)
          return ok(tidy(history, recipes, finished, now))
        },
        over,
      ),

    putBackHistory: (actor) =>
      changeHistory(actor, (history, _plan, now) => {
        const back = putBack(history, now)
        return back ? ok(back) : fail(invalid(0, 'Nothing to put back'))
      }),

    nameHistoryStep: (actor, index, name, over) =>
      changeHistory(
        actor,
        (history) => {
          const named = nameStep(history, index, name)
          if (named) return ok(named)
          return fail(
            invalid(0, history.steps[index] ? `All ${KEPT_LIMIT} kept points have names already` : 'No such step'),
          )
        },
        over,
      ),

    foldHistory: (actor, cursor, over) => changeHistory(actor, (history) => ok(foldTo(history, cursor)), over),

    forgetRoad: (actor, id) => changeHistory(actor, (history) => ok(forgetRoad(history, id))),

    rebuild: (actor) =>
      retried(async () => {
        const stored = await owned(actor)
        if (!stored.ok) return stored
        return store(stored.value, stored.value.edits, stored.value.history)
      }),

    feed: async (actor) => {
      const opened = await openPlan(ports, actor)
      if (!opened.ok) return opened
      const { id, plan } = opened.value.stored
      return ok({ plan, revisions: await revised(id, plan) })
    },
  }
}
