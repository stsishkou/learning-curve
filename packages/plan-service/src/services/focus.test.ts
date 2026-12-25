import { isSession, parseLocal, parseUserId, toLocalString, toMinsk, type PlanEvent } from '@lc/plan-domain'
import { itemAt } from '@lc/plan-domain/fixtures'
import { EMPTY_FOCUS, type FocusCommand, type FocusSnapshot } from '@lc/plan-domain/focus'
import { afterEach, expect, test, vi } from 'vitest'

import { DEFAULT_PLAN, LOCAL_ACTOR, type Actor } from '../actor'
import { failureMessage, type PlanFailure } from '../failure'
import type { PlanPorts } from '../ports'
import type { Result } from '../result'
import { createMemoryPorts, type MemoryPortsOptions } from '../testing'
import { createPlanServices } from './create'

const MINUTE = 60_000
/** 2026-12-02 12:40 in Minsk, inside the fixture's running session */
const NOW = Date.parse('2026-12-02T09:40:00Z')

const value = <T>(result: Result<T, PlanFailure>): T => {
  if (!result.ok) throw new Error(failureMessage(result.error))
  return result.value
}

/** A command whose revision and moment the test may leave out: 0 and the clock's present */
type Press = FocusCommand extends infer C
  ? C extends FocusCommand
    ? Omit<C, 'revision' | 'at'> & { revision?: number; at?: number }
    : never
  : never

/** Services over memory ports whose clock the test moves */
function setup(options: MemoryPortsOptions = {}) {
  const memory = createMemoryPorts(options)
  const time = { now: NOW }
  const ports: PlanPorts = { ...memory, clock: { now: () => time.now } }
  const services = createPlanServices(ports)
  const send = (command: Press) => services.focus.command(LOCAL_ACTOR, { revision: 0, at: time.now, ...command })
  return { ports, services, time, send }
}

const openSessions = async (ports: PlanPorts): Promise<PlanEvent[]> => {
  const stored = await ports.plans.get(DEFAULT_PLAN)
  return (stored?.plan.events ?? []).filter((e) => isSession(e) && !e.done)
}
/** A session of exactly an hour that starts at or after the clock, so its run is ordinary */
const hourLong = async (ports: PlanPorts): Promise<PlanEvent> => {
  const open = await openSessions(ports)
  return itemAt(
    open.filter((e) => parseLocal(e.end) - parseLocal(e.start) === 60 * MINUTE && parseLocal(e.start) >= toMinsk(NOW)),
  )
}

afterEach(() => vi.useRealTimers())

test('a start shows in the next view', async () => {
  const { services, send, ports } = setup()
  const { uid } = itemAt(await openSessions(ports))
  const reply = value(await send({ type: 'start', uid }))
  expect(reply.snapshot.state).toMatchObject({ revision: 1, watch: { uid, startedAt: NOW, banked: 0, began: NOW } })
  const seen = value(await services.focus.view(LOCAL_ACTOR))
  expect(seen.state).toEqual(reply.snapshot.state)
  expect(seen).toMatchObject({ now: NOW, canCommand: true, current: uid })
})

test('of two presses at one revision the second is a conflict and one change is stored', async () => {
  const { services, send, ports } = setup()
  const { uid } = itemAt(await openSessions(ports))
  value(await send({ type: 'start', uid }))
  const first = await send({ type: 'pause', revision: 1 })
  const second = await send({ type: 'reset', revision: 1 })
  expect(first.ok).toBe(true)
  expect(second).toEqual({ ok: false, error: { kind: 'conflict' } })
  expect(value(await services.focus.view(LOCAL_ACTOR)).state).toMatchObject({ revision: 2, watch: { uid } })
})

test('a press from a clock that runs ahead is taken as now, one from before the start as the start', async () => {
  const { send, time, ports } = setup()
  const { uid } = itemAt(await openSessions(ports))
  const started = value(await send({ type: 'start', uid, at: NOW + 60 * MINUTE }))
  expect(started.snapshot.state.watch?.startedAt).toBe(NOW)
  time.now = NOW + 10 * MINUTE
  const paused = value(await send({ type: 'pause', revision: 1, at: NOW - 5 * MINUTE }))
  expect(paused.snapshot.state.watch).toMatchObject({ banked: 0, startedAt: null })
})

test('finish of an ordinary run logs the measured time, clears the stopwatch and says so', async () => {
  const { services, send, time, ports } = setup()
  const { uid } = await hourLong(ports)
  value(await send({ type: 'start', uid }))
  time.now = NOW + 50 * MINUTE
  const reply = value(await send({ type: 'finish', revision: 1 }))
  expect(reply.finished).toEqual({
    uid,
    minutes: 50,
    paused: 0,
    cleared: { uid, startedAt: null, banked: 50 * MINUTE, began: NOW },
  })
  expect(reply.snapshot.state).toMatchObject({ revision: 2, watch: null })
  const plan = value(await services.plans.read(LOCAL_ACTOR))
  expect(plan.events.find((e) => e.uid === uid)).toMatchObject({ done: true, actual: 50, began: '2026-12-02T12:40' })
  expect(value(await services.plans.view(LOCAL_ACTOR)).history.steps).toHaveLength(1)
})

test('a run of 3 h against a 60 min session is not logged: the stopwatch is paused and a confirmation asked', async () => {
  const { services, send, time, ports } = setup()
  const { uid } = await hourLong(ports)
  value(await send({ type: 'start', uid }))
  time.now = NOW + 180 * MINUTE
  const reply = value(await send({ type: 'finish', revision: 1 }))
  expect(reply.confirm).toEqual({ minutes: 180, overnight: false })
  expect(reply.finished).toBeUndefined()
  expect(reply.snapshot.state.watch).toEqual({ uid, startedAt: null, banked: 180 * MINUTE, began: NOW })
  expect(value(await services.plans.read(LOCAL_ACTOR)).events.find((e) => e.uid === uid)?.done).toBeFalsy()
})

test('a long run logs all of it when told to, or the recalled minutes as a patch', async () => {
  const measured = setup()
  const a = await hourLong(measured.ports)
  value(await measured.send({ type: 'start', uid: a.uid }))
  measured.time.now = NOW + 180 * MINUTE
  const all = value(await measured.send({ type: 'finish', as: 'measured', revision: 1 }))
  expect(all.finished).toMatchObject({ minutes: 180 })
  const logged = value(await measured.services.plans.read(LOCAL_ACTOR)).events.find((e) => e.uid === a.uid)
  expect(logged).toMatchObject({ done: true, actual: 180, began: '2026-12-02T12:40' })

  const recalled = setup()
  value(await recalled.send({ type: 'start', uid: a.uid }))
  recalled.time.now = NOW + 180 * MINUTE
  const some = value(await recalled.send({ type: 'finish', as: { recalled: 45 }, revision: 1 }))
  expect(some.finished).toMatchObject({ minutes: 45, paused: 0 })
  const patched = value(await recalled.services.plans.read(LOCAL_ACTOR)).events.find((e) => e.uid === a.uid)
  expect(patched).toMatchObject({ done: true, actual: 45 })
  expect(patched?.began).toBeUndefined()
})

test('a session finished by mistake opens again with its logged time on the stopwatch, stopped', async () => {
  const { services, send, time, ports } = setup()
  const { uid } = await hourLong(ports)
  value(await send({ type: 'start', uid }))
  time.now = NOW + 50 * MINUTE
  value(await send({ type: 'finish', revision: 1 }))
  time.now = NOW + 55 * MINUTE
  const reply = value(await send({ type: 'reopen', uid, revision: 2 }))
  expect(reply.snapshot.state).toMatchObject({
    revision: 3,
    watch: { uid, startedAt: null, banked: 50 * MINUTE, began: NOW },
  })
  const plan = value(await services.plans.read(LOCAL_ACTOR))
  expect(plan.events.find((e) => e.uid === uid)?.done).not.toBe(true)
  expect(await send({ type: 'reopen', uid, revision: 3 })).toMatchObject({ ok: false, error: { kind: 'invalid' } })
})

test('finish of a session that is no longer open stores nothing and keeps the stopwatch', async () => {
  const { services, send, ports } = setup()
  const { uid } = itemAt(await openSessions(ports))
  value(await send({ type: 'start', uid }))
  value(await services.plans.apply(LOCAL_ACTOR, [{ type: 'event.patch', uid, patch: { done: true } }]))
  const reply = await send({ type: 'finish', revision: 1 })
  expect(reply).toMatchObject({ ok: false, error: { kind: 'invalid', index: 0 } })
  const seen = value(await services.focus.view(LOCAL_ACTOR))
  expect(seen.state).toMatchObject({ revision: 1, watch: { uid } })
  expect(itemAt(seen.queue).uid).toBe(uid)
})

test('finish with nothing timed answers the snapshot as it is', async () => {
  const { send } = setup()
  const reply = value(await send({ type: 'finish' }))
  expect(reply.snapshot.state).toEqual(EMPTY_FOCUS)
  expect(reply.finished).toBeUndefined()
  expect(reply.confirm).toBeUndefined()
})

test('on a host that cannot be written the owner looks and may not command', async () => {
  const { services, send, ports } = setup({ writable: false })
  const { uid } = itemAt(await openSessions(ports))
  expect(value(await services.focus.view(LOCAL_ACTOR))).toMatchObject({ canCommand: false, state: EMPTY_FOCUS })
  expect(await send({ type: 'start', uid })).toEqual({ ok: false, error: { kind: 'forbidden' } })
})

test('a stranger has no plan here, so no stopwatch', async () => {
  const { services } = setup()
  const stranger: Actor = { kind: 'person', userId: parseUserId('stranger') }
  expect(await services.focus.view(stranger)).toEqual({ ok: false, error: { kind: 'not-found' } })
})

test('a watcher is given a fresh snapshot after a command and after a change of the plan', async () => {
  const { services, send, ports } = setup()
  const { uid } = itemAt(await openSessions(ports))
  const seen: FocusSnapshot[] = []
  const stop = value(await services.focus.watch(LOCAL_ACTOR, (snapshot) => seen.push(snapshot)))
  value(await send({ type: 'start', uid }))
  await vi.waitFor(() => expect(seen).toHaveLength(1))
  expect(itemAt(seen).state.watch?.uid).toBe(uid)
  value(await services.plans.apply(LOCAL_ACTOR, [{ type: 'plan.rename', title: 'Moved' }]))
  await vi.waitFor(() => expect(seen).toHaveLength(2))
  stop()
  value(await send({ type: 'pause', revision: 1 }))
  await new Promise((done) => setTimeout(done, 20))
  expect(seen).toHaveLength(2)
})

const unheard = () => undefined

test('opening the planner starts the stopwatch only when it stands still and a timer watches or soon comes', async () => {
  const { services, send } = setup()
  const arrive = async () => value(await services.focus.arrive(LOCAL_ACTOR)).state
  const stopPage = value(await services.focus.watch(LOCAL_ACTOR, unheard))
  expect(await arrive()).toMatchObject({ revision: 0, watch: null })
  const stopTimer = value(await services.focus.watch(LOCAL_ACTOR, unheard, { timer: true }))
  const { current } = value(await services.focus.view(LOCAL_ACTOR))
  expect(await arrive()).toMatchObject({ revision: 1, watch: { uid: current, startedAt: NOW } })
  // It runs already: a second window leaves it alone.
  expect(await arrive()).toMatchObject({ revision: 1 })
  value(await send({ type: 'pause', revision: 1 }))
  expect(await arrive()).toMatchObject({ revision: 3, watch: { uid: current, startedAt: NOW } })
  value(await send({ type: 'rhythm', rhythm: { mode: 'short', work: 25, rest: 5 }, revision: 3 }))
  value(await send({ type: 'break', revision: 4 }))
  expect(await arrive()).toMatchObject({ revision: 5, watch: { startedAt: null } })
  value(await send({ type: 'skip', revision: 5 }))
  stopTimer()
  expect(await arrive()).toMatchObject({ revision: 6, watch: { startedAt: null } })
  // The planner was opened first: a timer that comes within 10 s still starts it.
  const stopLate = value(await services.focus.watch(LOCAL_ACTOR, unheard, { timer: true }))
  expect(value(await services.focus.view(LOCAL_ACTOR)).state).toMatchObject({ revision: 7, watch: { startedAt: NOW } })
  stopLate()
  stopPage()
})

test('a watcher hears of a plan written by another process within a few seconds, and the timer ends with it', async () => {
  vi.useFakeTimers()
  const { services, ports } = setup()
  const seen: FocusSnapshot[] = []
  const stop = value(await services.focus.watch(LOCAL_ACTOR, (snapshot) => seen.push(snapshot)))
  expect(vi.getTimerCount()).toBe(1)
  await vi.advanceTimersByTimeAsync(3_000)
  expect(seen).toHaveLength(0)
  // Another process: the store is written past the services.
  const stored = await ports.plans.get(DEFAULT_PLAN)
  if (!stored) throw new Error('no plan')
  await ports.plans.save(
    stored.id,
    { edits: stored.edits, history: stored.history, plan: stored.plan },
    stored.revision,
  )
  await vi.advanceTimersByTimeAsync(3_000)
  expect(seen).toHaveLength(1)
  stop()
  expect(vi.getTimerCount()).toBe(0)
})

test('a start that takes a session ahead moves it to now, closes its course up and times it', async () => {
  const { send, ports } = setup()
  const open = await openSessions(ports)
  const ahead = open.filter((e) => e.start.slice(0, 10) > '2026-12-02')
  const session = itemAt(ahead)
  const next = itemAt(
    ahead.filter((e) => e.calendar === session.calendar),
    1,
  )
  const reply = value(await send({ type: 'start', uid: session.uid, pull: true }))
  expect(reply.snapshot.state.watch).toMatchObject({ uid: session.uid, startedAt: NOW })
  const after = await openSessions(ports)
  expect(after.find((e) => e.uid === session.uid)).toMatchObject({
    start: '2026-12-02T12:40',
    pulled: session.start.slice(0, 10),
  })
  expect(after.find((e) => e.uid === next.uid)?.start).toBe(session.start)
  expect(reply.snapshot.today.map((row) => row.uid)).toContain(session.uid)
})

test('a start that takes ahead a session of today only times it', async () => {
  const { send, ports } = setup()
  const before = await openSessions(ports)
  const today = itemAt(before.filter((e) => e.start.startsWith('2026-12-02')))
  value(await send({ type: 'start', uid: today.uid, pull: true }))
  const after = await openSessions(ports)
  expect(after.find((e) => e.uid === today.uid)).toEqual(today)
})

test('a start of something that is not an open session is refused and nothing is timed', async () => {
  const { services, send, ports } = setup()
  expect(await send({ type: 'start', uid: 'no-such-session' })).toMatchObject({
    ok: false,
    error: { kind: 'invalid', index: 0 },
  })
  const { uid } = itemAt(await openSessions(ports))
  value(await services.plans.apply(LOCAL_ACTOR, [{ type: 'event.patch', uid, patch: { done: true } }]))
  expect(await send({ type: 'start', uid })).toMatchObject({ ok: false, error: { kind: 'invalid' } })
  expect(value(await services.focus.view(LOCAL_ACTOR)).state).toEqual(EMPTY_FOCUS)
})

test('a session put off moves in the plan and the stopwatch stays as it was', async () => {
  const { send, ports } = setup()
  const session = await hourLong(ports)
  const reply = value(await send({ type: 'postpone', uid: session.uid, minutes: 10 }))
  expect(reply.snapshot.state.watch).toBeNull()
  const after = await openSessions(ports)
  const moved = after.find((e) => e.uid === session.uid)
  const from = Math.max(parseLocal(session.start), toMinsk(NOW))
  expect(parseLocal(moved?.start ?? '') - from).toBe(10 * MINUTE)
  expect(parseLocal(moved?.end ?? '') - parseLocal(moved?.start ?? '')).toBe(60 * MINUTE)
})

test('a shift moves the session and the event after it, and one undo puts both back', async () => {
  const { services, send, ports } = setup()
  const session = await hourLong(ports)
  const added = value(
    await services.plans.apply(LOCAL_ACTOR, [
      {
        type: 'event.add',
        event: {
          calendar: session.calendar,
          title: 'Right after',
          start: session.end,
          end: toLocalString(parseLocal(session.end) + 30 * MINUTE),
          description: '',
          availability: 'busy',
        },
      },
    ]),
  )
  const steps = added.history.steps.length
  const after = added.plan.events.find((e) => e.title === 'Right after')
  if (!after) throw new Error('no event after the session')

  value(await send({ type: 'postpone', uid: session.uid, minutes: 10, push: true }))
  expect(value(await services.plans.view(LOCAL_ACTOR)).history.steps).toHaveLength(steps + 1)
  const shifted = value(await services.plans.read(LOCAL_ACTOR))
  const from = Math.max(parseLocal(session.start), toMinsk(NOW))
  const moved = shifted.events.find((e) => e.uid === session.uid)
  expect(parseLocal(moved?.start ?? '') - from).toBe(10 * MINUTE)
  expect(shifted.events.find((e) => e.uid === after.uid)).toMatchObject({
    start: moved?.end,
    end: toLocalString(parseLocal(moved?.end ?? '') + 30 * MINUTE),
  })

  const undone = value(await services.plans.travel(LOCAL_ACTOR, steps))
  expect(undone.plan.events.find((e) => e.uid === session.uid)).toMatchObject({ start: session.start })
  expect(undone.plan.events.find((e) => e.uid === after.uid)).toMatchObject({ start: session.end })
})

test('put-offs in a row are one step, and one undo takes the session back to where it first stood', async () => {
  const { services, send, ports, time } = setup()
  const session = await hourLong(ports)
  const steps = value(await services.plans.view(LOCAL_ACTOR)).history.steps.length
  const first = value(await send({ type: 'postpone', uid: session.uid, minutes: 10 }))
  time.now += 5 * MINUTE
  const second = value(
    await send({ type: 'postpone', uid: session.uid, minutes: 30, revision: first.snapshot.state.revision }),
  )
  const day = toLocalString(parseLocal(session.start) + 24 * 60 * MINUTE)
  value(await send({ type: 'postpone', uid: session.uid, to: day, revision: second.snapshot.state.revision }))
  const { history, plan } = value(await services.plans.view(LOCAL_ACTOR))
  expect(plan.events.find((e) => e.uid === session.uid)?.start).toBe(day)
  expect(history.steps).toHaveLength(steps + 1)
  expect(history.steps.at(-1)).toMatchObject({ putOff: session.uid, folded: 2 })
  const undone = value(await services.plans.travel(LOCAL_ACTOR, steps))
  expect(undone.plan.events.find((e) => e.uid === session.uid)).toMatchObject({ start: session.start })
})

test('an event that is no session is put off too', async () => {
  const { services, send, ports } = setup()
  const { calendar } = await hourLong(ports)
  const start = toLocalString(toMinsk(NOW) + 60 * MINUTE)
  const plan = value(
    await services.plans.apply(LOCAL_ACTOR, [
      {
        type: 'event.add',
        event: {
          calendar,
          title: 'Dentist',
          start,
          end: toLocalString(toMinsk(NOW) + 120 * MINUTE),
          description: '',
          availability: 'free',
        },
      },
    ]),
  )
  const dentist = plan.plan.events.find((e) => e.title === 'Dentist')
  if (!dentist) throw new Error('no dentist')
  expect(isSession(dentist)).toBe(false)
  value(await send({ type: 'postpone', uid: dentist.uid, minutes: 10 }))
  const moved = value(await services.plans.read(LOCAL_ACTOR)).events.find((e) => e.uid === dentist.uid)
  expect(parseLocal(moved?.start ?? '') - parseLocal(start)).toBe(10 * MINUTE)
})

test('a session on the stopwatch, or one that is not open, is not put off', async () => {
  const { send, ports } = setup()
  const session = await hourLong(ports)
  expect(await send({ type: 'postpone', uid: 'no-such-session', minutes: 10 })).toMatchObject({
    ok: false,
    error: { kind: 'invalid' },
  })
  const started = value(await send({ type: 'start', uid: session.uid }))
  expect(
    await send({ type: 'postpone', uid: session.uid, minutes: 10, revision: started.snapshot.state.revision }),
  ).toMatchObject({ ok: false, error: { kind: 'invalid' } })
  const after = await openSessions(ports)
  expect(after.find((e) => e.uid === session.uid)).toEqual(session)
})
