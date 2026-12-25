import {
  DAY,
  applyChange,
  applyEdits,
  emptyEdits,
  emptyHistory,
  parseUserId,
  recordChange,
  type PlanChange,
} from '@lc/plan-domain'
import { fixtureBase } from '@lc/plan-domain/fixtures'
import { expect, test, vi } from 'vitest'

import { DEFAULT_PLAN, LOCAL_ACTOR, type Actor } from '../actor'
import { failureMessage, type PlanFailure } from '../failure'
import type { PlanPorts } from '../ports'
import { fail, ok, type Result } from '../result'
import { createMemoryPorts, type MemoryPorts } from '../testing'
import { createPlanServices } from './create'
import { createPlanService } from './plans'

const NOW = Date.parse('2026-12-02T09:40:00Z')
const FIRST = 'certs-001@learning-curve'
const SECOND = 'certs-002@learning-curve'
const rename = (title: string): PlanChange => ({ type: 'plan.rename', title })

const value = <T>(result: Result<T, PlanFailure>): T => {
  if (!result.ok) throw new Error(failureMessage(result.error))
  return result.value
}

test('an update whose second change does not fit stores nothing and names it', async () => {
  const ports = createMemoryPorts()
  const { plans } = createPlanServices(ports)
  const before = await ports.plans.get(DEFAULT_PLAN)
  const result = await plans.apply(LOCAL_ACTOR, [
    { type: 'plan.rename', title: 'Fine' },
    { type: 'event.remove', uid: 'no-such-event' },
  ])
  expect(result).toMatchObject({ ok: false, error: { kind: 'invalid', index: 1 } })
  expect(await ports.plans.get(DEFAULT_PLAN)).toEqual(before)
})

const storedPlan = async (ports: PlanPorts) => {
  const stored = await ports.plans.get(DEFAULT_PLAN)
  if (!stored) throw new Error('No default plan')
  return stored
}

test('a save that meets another writer is tried again once on a fresh read, keeping what the other wrote', async () => {
  const memory = createMemoryPorts()
  const theirs: PlanChange = { type: 'event.patch', uid: SECOND, patch: { title: 'Theirs' } }
  let competed = false
  /** Another writer saves its change after the first read of the plan and before the first save. */
  const ports: PlanPorts = {
    ...memory,
    plans: {
      ...memory.plans,
      save: async (id, next, expected) => {
        if (!competed) {
          competed = true
          const stored = await storedPlan(memory)
          const edits = applyChange(stored.base, stored.edits, theirs, NOW)
          const plan = applyEdits(stored.base, edits).plan
          const saved = await memory.plans.save(id, { edits, history: stored.history, plan }, stored.revision)
          expect(saved.ok).toBe(true)
        }
        return memory.plans.save(id, next, expected)
      },
    },
  }
  value(await createPlanServices(ports).plans.apply(LOCAL_ACTOR, [rename('Mine')]))
  expect(competed).toBe(true)
  const stored = await storedPlan(memory)
  expect(stored.plan.meta.title).toBe('Mine')
  expect(stored.plan.events.find((event) => event.uid === SECOND)?.title).toBe('Theirs')
})

test('a save that meets another writer twice answers conflict', async () => {
  const ports = createMemoryPorts()
  ports.conflictsLeft = 2
  const again = await createPlanServices(ports).plans.apply(LOCAL_ACTOR, [rename('Y')])
  expect(again).toEqual(fail({ kind: 'conflict' }))
})

test('edits changed outside the history start the history again', async () => {
  const ports = createMemoryPorts()
  const { plans } = createPlanServices(ports)
  await plans.apply(LOCAL_ACTOR, [{ type: 'plan.rename', title: 'Renamed' }])
  const stored = await storedPlan(ports)
  // As `git pull` would leave it: other edits beside the same history.
  await ports.plans.save(
    DEFAULT_PLAN,
    { edits: emptyEdits(), history: stored.history, plan: stored.base },
    stored.revision,
  )
  expect(await plans.view(LOCAL_ACTOR)).toMatchObject({ ok: true, value: { history: { steps: [], cursor: 0 } } })
  expect(await plans.travel(LOCAL_ACTOR, 0)).toMatchObject({ ok: true })
  const after = await storedPlan(ports)
  expect(after.edits).toEqual(emptyEdits())
})

test('view shows the plan, its edited uids, its trash and its history', async () => {
  const { plans } = createPlanServices(createMemoryPorts({ now: NOW }))
  value(
    await plans.apply(LOCAL_ACTOR, [
      { type: 'event.patch', uid: FIRST, patch: { title: 'Patched' } },
      { type: 'event.remove', uid: SECOND },
    ]),
  )
  const view = value(await plans.view(LOCAL_ACTOR))
  expect(view.id).toBe(DEFAULT_PLAN)
  expect(view.access).toBe('owner')
  expect(view.plan.events.find((e) => e.uid === FIRST)?.title).toBe('Patched')
  expect(view.plan.events.some((e) => e.uid === SECOND)).toBe(false)
  expect(view.edited).toEqual([FIRST])
  expect(view.trash.events.map((trashed) => [trashed.event.uid, trashed.daysLeft])).toEqual([[SECOND, 30]])
  expect(view.history.cursor).toBe(2)
  expect(view.history.steps.map((step) => [step.change.type, step.subject, step.at])).toEqual([
    ['event.patch', fixtureBase.events.find((e) => e.uid === FIRST)?.title, new Date(NOW).toISOString()],
    ['event.remove', fixtureBase.events.find((e) => e.uid === SECOND)?.title, new Date(NOW).toISOString()],
  ])
})

test('read gives the stored plan and preview works an update out on it without storing it', async () => {
  const ports = createMemoryPorts()
  const { plans } = createPlanServices(ports)
  value(await plans.apply(LOCAL_ACTOR, [rename('Stored')]))
  const plan = value(await plans.read(LOCAL_ACTOR))
  expect(plan.meta.title).toBe('Stored')

  const before = await storedPlan(ports)
  const preview = value(await plans.preview(LOCAL_ACTOR, [rename('Previewed'), { type: 'event.remove', uid: 'none' }]))
  expect(preview.after.meta.title).toBe('Previewed')
  expect(preview.problem).toEqual({ index: 1, message: 'Unknown event "none"' })
  expect(await storedPlan(ports)).toEqual(before)
})

test('travel to 0 undoes every step and travel back redoes them', async () => {
  const ports = createMemoryPorts()
  const { plans } = createPlanServices(ports)
  value(await plans.apply(LOCAL_ACTOR, [rename('One')]))
  value(await plans.apply(LOCAL_ACTOR, [rename('Two')]))

  const undone = value(await plans.travel(LOCAL_ACTOR, 0))
  expect(undone.plan.meta.title).toBe(fixtureBase.meta.title)
  expect(undone.history.cursor).toBe(0)
  expect(undone.history.steps).toHaveLength(2)

  const redone = value(await plans.travel(LOCAL_ACTOR, 2))
  expect(redone.plan.meta.title).toBe('Two')
  const stored = await storedPlan(ports)
  expect(stored.history.cursor).toBe(2)
  expect(stored.plan.meta.title).toBe('Two')
})

test('a tidy keeps the plan, and its steps come back under a change made since; a reader may not tidy', async () => {
  const ports = createMemoryPorts()
  const { plans } = createPlanServices(ports)
  for (const title of ['One', 'Two', 'One', 'Three']) {
    // oxlint-disable-next-line no-await-in-loop -- each change is a step of its own, in this order
    value(await plans.apply(LOCAL_ACTOR, [rename(title)]))
  }
  const before = await storedPlan(ports)
  const tidied = value(await plans.tidyHistory(LOCAL_ACTOR, ['detours']))
  expect(tidied.history.steps.map((step) => step.subject)).toEqual(['One', 'Three'])
  expect(tidied.history.cleared).toMatchObject({ count: 2 })
  const stored = await storedPlan(ports)
  expect(stored.plan).toEqual(before.plan)
  expect(stored.edits).toEqual(before.edits)

  value(await plans.apply(LOCAL_ACTOR, [rename('Four')]))
  const back = value(await plans.putBackHistory(LOCAL_ACTOR))
  expect(back.history.steps.map((step) => step.subject)).toEqual(['One', 'Two', 'One', 'Three', 'Four'])
  expect(back.history.cursor).toBe(5)
  expect(back.plan.meta.title).toBe('Four')

  const someone: Actor = { kind: 'person', userId: parseUserId('someone') }
  const shared = createPlanServices({ ...ports, host: { writable: () => true, publicPlan: DEFAULT_PLAN } }).plans
  expect(await shared.tidyHistory(someone, ['detours'])).toEqual(fail({ kind: 'forbidden' }))
})

test('an update keeps the point before it, and a move previewed answers the plan there, stores nothing and is refused once the plan moved on', async () => {
  const ports = createMemoryPorts()
  const { plans } = createPlanServices(ports)
  value(await plans.apply(LOCAL_ACTOR, [rename('Before')]))
  const patched: PlanChange = { type: 'event.patch', uid: FIRST, patch: { title: 'Patched' } }
  const updated = value(await plans.apply(LOCAL_ACTOR, [rename('A'), patched, rename('B')]))
  expect(updated.history.steps.map((step) => step.auto)).toEqual(['update', undefined, undefined, undefined])

  const stored = await storedPlan(ports)
  const { preview, over } = value(await plans.historyPreview(LOCAL_ACTOR, 1))
  expect(preview.after.meta.title).toBe('Before')
  expect(preview.diff.changed.map(({ before, after }) => [before.title, after.title])).toEqual([
    ['Patched', fixtureBase.events.find((e) => e.uid === FIRST)?.title],
  ])
  expect(await storedPlan(ports)).toEqual(stored)

  const written = value(await plans.apply(LOCAL_ACTOR, [rename('Elsewhere')]))
  expect(await plans.travel(LOCAL_ACTOR, 1, over)).toEqual(fail({ kind: 'stale' }))
  expect(await plans.foldHistory(LOCAL_ACTOR, 1, over)).toEqual(fail({ kind: 'stale' }))
  const kept = await storedPlan(ports)
  expect(kept.revision).toBe(written.revision)
})

test('rebuild keeps the history and reports edits for events that no longer exist', async () => {
  const removed: PlanChange = { type: 'event.patch', uid: FIRST, patch: { title: 'Kept' } }
  const edits = applyChange(fixtureBase, emptyEdits(), removed, NOW)
  const history = recordChange(emptyHistory(), fixtureBase, removed, edits, undefined, NOW)
  // The course no longer generates the event the edits were made for.
  const base = { ...fixtureBase, events: fixtureBase.events.filter((e) => e.uid !== FIRST) }
  const ports = createMemoryPorts({ base, now: NOW })
  const stored = await storedPlan(ports)
  await ports.plans.save(DEFAULT_PLAN, { edits, history, plan: applyEdits(fixtureBase, edits).plan }, stored.revision)

  const rebuilt = value(await createPlanServices(ports).plans.rebuild(LOCAL_ACTOR))
  expect(rebuilt.orphans).toEqual([FIRST])
  expect(rebuilt.view.plan.events.some((e) => e.uid === FIRST)).toBe(false)
  const after = await storedPlan(ports)
  expect(after.history).toEqual(history)
  expect(after.edits).toEqual(edits)
  expect(after.plan).toEqual(rebuilt.view.plan)
})

test('an undo and a rebuild purge what has outstayed the trash and keep the history', async () => {
  let now = NOW
  const ports: PlanPorts = { ...createMemoryPorts(), clock: { now: () => now } }
  const { plans } = createPlanServices(ports)
  value(await plans.apply(LOCAL_ACTOR, [{ type: 'event.remove', uid: FIRST }, rename('After'), rename('Tidied')]))
  now = NOW + 25 * DAY
  value(await plans.travel(LOCAL_ACTOR, 2))
  value(await plans.tidyHistory(LOCAL_ACTOR, ['undone']))
  now = NOW + 31 * DAY
  expect(value(await plans.travel(LOCAL_ACTOR, 1)).history.steps).toHaveLength(2)
  const rebuilt = value(await plans.rebuild(LOCAL_ACTOR))
  expect(rebuilt.view.history.steps).toHaveLength(2)
  expect(rebuilt.view.trash.events).toEqual([])
  const stored = await storedPlan(ports)
  expect(stored.edits.removed.events).toEqual({ [FIRST]: null })
  value(await plans.travel(LOCAL_ACTOR, 2))
  expect(value(await plans.putBackHistory(LOCAL_ACTOR)).history.steps).toHaveLength(3)
})

test('the date of the plan moves only with its content', async () => {
  const fresh = { ...fixtureBase, meta: { ...fixtureBase.meta, generated: '2026-11-27' } }
  const ports = createMemoryPorts({ base: fresh })
  const stored = await storedPlan(ports)
  const written = applyEdits(fixtureBase, emptyEdits()).plan
  // Written on an earlier day, from a schedule that gives the same events today.
  await ports.plans.save(DEFAULT_PLAN, { edits: emptyEdits(), history: emptyHistory(), plan: written }, stored.revision)
  const { plans } = createPlanServices(ports)

  const rebuilt = value(await plans.rebuild(LOCAL_ACTOR))
  expect(rebuilt.view.plan.meta.generated).toBe('2026-11-22')
  const kept = await storedPlan(ports)
  expect(kept.plan).toEqual(written)

  const renamed = value(await plans.apply(LOCAL_ACTOR, [rename('New')]))
  expect(renamed.plan.meta.generated).toBe('2026-11-27')
})

test('feed revisions move when an event changes', async () => {
  let now = NOW
  const ports: PlanPorts = { ...createMemoryPorts(), clock: { now: () => now } }
  const { plans } = createPlanServices(ports)

  const first = value(await plans.feed(LOCAL_ACTOR))
  expect(first.plan.events).toHaveLength(applyEdits(fixtureBase, emptyEdits()).plan.events.length)
  expect(first.revisions[FIRST]).toMatchObject({ seq: 0, modified: NOW })
  expect(await ports.syncState.feedRevisions(DEFAULT_PLAN)).toEqual(first.revisions)

  now = NOW + DAY
  value(await plans.apply(LOCAL_ACTOR, [{ type: 'event.patch', uid: FIRST, patch: { title: 'Patched' } }]))
  now = NOW + 2 * DAY
  const second = value(await plans.feed(LOCAL_ACTOR))
  // Counted from the save, the first time the change was written, not from this read.
  expect(second.revisions[FIRST]).toMatchObject({ seq: 1, modified: NOW + DAY })
  expect(second.revisions[SECOND]).toEqual(first.revisions[SECOND])
})

const refuse = () => Promise.reject(new Error('A write on a read-only host'))

/** The ports with every write member refusing, so a call that writes anyway fails the test. */
function refusingWrites(ports: MemoryPorts): PlanPorts {
  return {
    ...ports,
    plans: { ...ports.plans, save: refuse },
    library: { ...ports.library, put: refuse, remove: refuse },
    syncState: { ...ports.syncState, saveFeedRevisions: refuse, saveCalendarSync: refuse, exclusive: refuse },
    settings: { ...ports.settings, setBusyFeed: refuse },
  }
}

test('on a read-only host every write is forbidden and the revision is null', async () => {
  const { plans, library, busy } = createPlanServices(refusingWrites(createMemoryPorts({ writable: false })))
  const forbidden = fail({ kind: 'forbidden' })

  expect(await plans.apply(LOCAL_ACTOR, [rename('X')])).toEqual(forbidden)
  expect(await plans.travel(LOCAL_ACTOR, 0)).toEqual(forbidden)
  expect(await plans.tidyHistory(LOCAL_ACTOR, ['detours'])).toEqual(forbidden)
  expect(await plans.rebuild(LOCAL_ACTOR)).toEqual(forbidden)
  expect(await library.save(LOCAL_ACTOR, { name: 'A', plan: fixtureBase })).toEqual(forbidden)
  expect(await library.rename(LOCAL_ACTOR, 'plan-a', 'B')).toEqual(forbidden)
  expect(await library.remove(LOCAL_ACTOR, 'plan-a')).toEqual(forbidden)
  expect(await busy.setFeed(LOCAL_ACTOR, null)).toEqual(forbidden)
  expect(failureMessage({ kind: 'forbidden' })).toBe('The plan is read-only here')

  expect(await plans.revision(LOCAL_ACTOR)).toEqual(ok(null))
  expect(await plans.view(LOCAL_ACTOR)).toMatchObject({ ok: true, value: { access: 'reader' } })
  expect(await plans.feed(LOCAL_ACTOR)).toMatchObject({ ok: true, value: { revisions: {} } })
  expect(await busy.feed(LOCAL_ACTOR)).toEqual(ok({ host: null, canSet: false }))
})

test('the revision moves with every write', async () => {
  const ports = createMemoryPorts()
  const { plans } = createPlanServices(ports)
  const before = value(await plans.revision(LOCAL_ACTOR))
  expect(before).toEqual(expect.any(String))
  value(await plans.apply(LOCAL_ACTOR, [rename('X')]))
  const after = value(await plans.revision(LOCAL_ACTOR))
  expect(after).not.toBe(before)
  const stored = await storedPlan(ports)
  expect(after).toBe(stored.revision)
})

test('a person reads their own plan, anyone the public one, and nobody another', async () => {
  const memory = createMemoryPorts()
  const someone: Actor = { kind: 'person', userId: parseUserId('someone') }
  const nobody: Actor = { kind: 'anonymous' }
  const { plans } = createPlanServices(memory)
  expect(await plans.view(someone)).toEqual(fail({ kind: 'not-found' }))
  expect(await plans.view(nobody)).toEqual(fail({ kind: 'signed-out' }))

  const shared = createPlanServices({ ...memory, host: { writable: () => true, publicPlan: DEFAULT_PLAN } }).plans
  expect(await shared.view(nobody)).toMatchObject({ ok: true, value: { id: DEFAULT_PLAN, access: 'reader' } })
  expect(await shared.view(someone)).toMatchObject({ ok: true, value: { access: 'reader' } })
  expect(await shared.apply(nobody, [rename('X')])).toEqual(fail({ kind: 'forbidden' }))
  expect(await shared.view(LOCAL_ACTOR)).toMatchObject({ ok: true, value: { access: 'owner' } })
})

test('apply and travel tell afterSave once they saved; a write that fails does not', async () => {
  const afterSave = vi.fn<(actor: Actor) => void>()
  const ports = createMemoryPorts()
  const plans = createPlanService(ports, afterSave)

  value(await plans.apply(LOCAL_ACTOR, [rename('X')]))
  value(await plans.travel(LOCAL_ACTOR, 0))
  expect(afterSave.mock.calls).toEqual([[LOCAL_ACTOR], [LOCAL_ACTOR]])

  value(await plans.tidyHistory(LOCAL_ACTOR, ['detours']))
  value(await plans.rebuild(LOCAL_ACTOR))
  await plans.apply(LOCAL_ACTOR, [{ type: 'event.remove', uid: 'none' }])
  ports.conflictsLeft = 2
  await plans.apply(LOCAL_ACTOR, [rename('Y')])
  expect(afterSave).toHaveBeenCalledTimes(2)
})

test('apply records an assistant as the source of the steps it stores', async () => {
  const { plans } = createPlanServices(createMemoryPorts({ now: NOW }))
  const view = value(await plans.apply(LOCAL_ACTOR, [rename('A'), rename('B')], { source: 'assistant' }))
  expect(view.history.steps.map((step) => step.source)).toEqual(['assistant', 'assistant'])
})

test('a preview answers the revision its changes were worked out on, which apply can hold them to', async () => {
  const { plans } = createPlanServices(createMemoryPorts({ now: NOW }))
  const { revision } = value(await plans.preview(LOCAL_ACTOR, [rename('A')]))
  value(await plans.apply(LOCAL_ACTOR, [rename('A')], { source: 'assistant', over: revision }))
  const late = await plans.apply(LOCAL_ACTOR, [rename('B')], { over: revision })
  expect(late).toEqual(fail({ kind: 'stale' }))
})

test('a watch tells of each write saved here at once, with the latest step, and of none after it stops', async () => {
  const { plans } = createPlanServices(createMemoryPorts({ now: NOW }))
  const told = vi.fn()
  const stop = value(await plans.watch(LOCAL_ACTOR, told))
  value(await plans.apply(LOCAL_ACTOR, [rename('A')], { source: 'assistant' }))
  await vi.waitFor(() => expect(told).toHaveBeenCalledTimes(1))
  const { revision } = value(await plans.preview(LOCAL_ACTOR, []))
  expect(told.mock.lastCall?.[0]).toMatchObject({
    revision,
    cursor: 1,
    total: 1,
    latest: { kind: 'plan.rename', source: 'assistant' },
  })

  stop()
  value(await plans.apply(LOCAL_ACTOR, [rename('B')]))
  await new Promise((resolve) => setTimeout(resolve, 10))
  expect(told).toHaveBeenCalledTimes(1)
})

test('a watch notices a write saved by another process within its poll', async () => {
  vi.useFakeTimers()
  try {
    const ports = createMemoryPorts({ now: NOW })
    const told = vi.fn()
    const stop = value(await createPlanServices(ports).plans.watch(LOCAL_ACTOR, told))
    // Another process: it saves the same store and publishes nothing here.
    value(await createPlanService(ports, () => undefined).apply(LOCAL_ACTOR, [rename('Elsewhere')]))
    expect(told).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(3_000)
    expect(told).toHaveBeenCalledTimes(1)
    expect(told.mock.lastCall?.[0]).toMatchObject({ cursor: 1, latest: { kind: 'plan.rename', subject: 'Elsewhere' } })
    stop()

    // A caller that read the plan before a write and watched only after it is told of it all the same.
    const { revision } = value(await createPlanServices(ports).plans.preview(LOCAL_ACTOR, []))
    value(await createPlanService(ports, () => undefined).apply(LOCAL_ACTOR, [rename('Later')]))
    const late = vi.fn()
    const stopLate = value(await createPlanServices(ports).plans.watch(LOCAL_ACTOR, late, revision))
    await vi.advanceTimersByTimeAsync(3_000)
    expect(late.mock.lastCall?.[0]).toMatchObject({ cursor: 2, latest: { subject: 'Later' } })
    stopLate()
  } finally {
    vi.useRealTimers()
  }
})

test('changes worked out on a view are stored over its revision, and refused as stale once the plan moved on', async () => {
  const ports = createMemoryPorts()
  const { plans } = createPlanServices(ports)
  const seen = value(await plans.view(LOCAL_ACTOR))
  expect(seen.revision).toEqual(expect.any(String))
  const stored = value(await plans.apply(LOCAL_ACTOR, [rename('Over its view')], { over: seen.revision }))
  expect(stored.plan.meta.title).toBe('Over its view')
  expect(stored.revision).not.toBe(seen.revision)
  expect(stored.revision).toBe(value(await plans.view(LOCAL_ACTOR)).revision)

  const before = await storedPlan(ports)
  const late = await plans.apply(LOCAL_ACTOR, [rename('Too late')], { over: seen.revision })
  expect(late).toEqual({ ok: false, error: { kind: 'stale' } })
  expect(await storedPlan(ports)).toEqual(before)
})
