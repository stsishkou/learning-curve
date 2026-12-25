import { parseLocal, toMinsk, type Plan, type PlanEvent, type PushDevice } from '@lc/plan-domain'
import { fixtureBase } from '@lc/plan-domain/fixtures'
import { parseCalendarSync, type AccountRead, type AccountEvent } from '@lc/plan-domain/sync'
import { expect, test } from 'vitest'

import { DEFAULT_PLAN, LOCAL_ACTOR, LOCAL_OWNER } from '../actor'
import type { PlanPorts } from '../ports'
import { createMemoryPorts, createMemoryPusher } from '../testing'
import { createPlanServices } from './create'

const device: Pick<PushDevice, 'endpoint' | 'p256dh' | 'auth' | 'locale' | 'lead'> = {
  endpoint: 'https://push.example/phone',
  p256dh: 'p',
  auth: 'a',
  locale: 'en',
  lead: 10,
}

const session = (n: number, day: string): PlanEvent => ({
  uid: `adk-${n}`,
  calendar: 'course',
  title: `ADK: tools (${n}/4)`,
  start: `${day}T14:00`,
  end: `${day}T15:00`,
  description: '',
  kind: 'study',
  availability: 'busy',
})
/** Four sessions of one course, Tuesday to Friday at two, in a week with room; the clock is the Monday before. */
const base: Plan = {
  ...fixtureBase,
  meta: { ...fixtureBase.meta, weeklyBudgetHours: 12, holidays: [] },
  calendars: [...fixtureBase.calendars, { id: 'course', name: 'Course', color: '#0a7d4f', isNew: false }],
  events: [session(1, '2026-12-08'), session(2, '2026-12-09'), session(3, '2026-12-10'), session(4, '2026-12-11')],
}
const sessions = base.events

const onTop = (uid: string, title: string): AccountEvent => {
  const found = base.events.find((e) => e.uid === uid)
  if (!found) throw new Error(`no session ${uid}`)
  return { title, s: parseLocal(found.start), e: parseLocal(found.end) }
}

/** A plan whose owner shows one connected calendar, with `events` as its last read; the clock is ten in the morning. */
async function world(events: AccountEvent[]) {
  const clock = { wall: parseLocal('2026-12-07T10:00') }
  const pusher = createMemoryPusher()
  const memory = createMemoryPorts({ pusher, base })
  const ports: PlanPorts = {
    ...memory,
    clock: { now: () => clock.wall - toMinsk(0) },
    calendarSignIn: {
      ...memory.calendarSignIn,
      connections: () =>
        Promise.resolve([
          { id: 'outlook', provider: 'outlook', account: 'me@work.example', connectedAt: 1, reads: true },
        ]),
    },
  }
  await memory.syncState.saveCalendarSync(DEFAULT_PLAN, 'outlook', {
    ...parseCalendarSync(null),
    choices: { calendars: {}, sendNew: true, saved: true, shown: ['main'] },
  })
  const read = async (found: AccountEvent[]) => {
    const next: AccountRead = {
      calendars: [{ id: 'main', name: 'Work', color: '#0078d4', main: true }],
      events: { main: found },
      readAt: 1,
      failed: [],
      gone: [],
    }
    await memory.syncState.saveAccountRead(DEFAULT_PLAN, 'outlook', next)
  }
  await read(events)
  const services = createPlanServices(ports)
  const saved = await services.push.save(LOCAL_ACTOR, device)
  expect(saved.ok).toBe(true)
  return { services, ports, pusher, read, clock }
}

async function start(services: ReturnType<typeof createPlanServices>, uid: string) {
  const plan = await services.plans.read(LOCAL_ACTOR)
  return plan.ok ? plan.value.events.find((e) => e.uid === uid)?.start : undefined
}

test('a meeting that lands on a session is told once and offered a place; Accept moves it as an edit, and a stale offer moves nothing', async () => {
  const [seen, landed, , moved] = sessions
  if (!seen || !landed || !moved) throw new Error('the plan has too few sessions')
  const before = onTop(seen.uid, 'Planning')
  const { services, ports, pusher, read, clock } = await world([before])

  // The conflict that was there before the first pass is marked, not told.
  expect(await services.conflicts.notify(LOCAL_ACTOR)).toEqual({ ok: true, value: 0 })
  expect(pusher.sent).toEqual([])

  await read([before, onTop(landed.uid, 'Budget review')])
  const found = await services.conflicts.offers(LOCAL_ACTOR)
  if (!found.ok) throw new Error('offers failed')
  expect(found.value.map((o) => o.session.uid)).toEqual([seen.uid, landed.uid])
  const offer = found.value.find((o) => o.session.uid === landed.uid)
  const place = offer?.slots[0]
  if (!offer || !place) throw new Error('no place offered')

  // Not at night: the notice is held until the morning, and nothing has moved by itself.
  clock.wall = parseLocal('2026-12-07T23:00')
  expect(await services.conflicts.notify(LOCAL_ACTOR)).toEqual({ ok: true, value: 0 })
  expect(await start(services, landed.uid)).toBe(landed.start)
  clock.wall = parseLocal('2026-12-07T10:00')
  expect(await services.conflicts.notify(LOCAL_ACTOR)).toEqual({ ok: true, value: 1 })
  expect(await services.conflicts.notify(LOCAL_ACTOR)).toEqual({ ok: true, value: 0 })
  const [message] = pusher.sent
  expect(message?.body).not.toContain('Budget review')
  const push: unknown = JSON.parse(message?.body ?? '{}')
  const id =
    typeof push === 'object' && push !== null && 'offer' in push && typeof push.offer === 'string' ? push.offer : ''
  expect(id).not.toBe('')
  expect(push).toMatchObject({ kind: 'conflict', title: landed.title, uid: landed.uid, locale: 'en' })

  const moves = await services.conflicts.accept(LOCAL_ACTOR, id)
  expect(moves).toMatchObject({ ok: true, value: { moved: true, s: place.s, e: place.e } })
  expect(await start(services, landed.uid)).not.toBe(landed.start)
  const view = await services.plans.view(LOCAL_ACTOR)
  if (!view.ok) throw new Error('no view')
  // An ordinary step of the history: undoing it puts the session back.
  await services.plans.travel(LOCAL_ACTOR, view.value.history.cursor - 1)
  expect(await start(services, landed.uid)).toBe(landed.start)
  await services.plans.travel(LOCAL_ACTOR, view.value.history.cursor)
  expect(await start(services, landed.uid)).not.toBe(landed.start)
  expect(await services.conflicts.accept(LOCAL_ACTOR, id)).toEqual({ ok: true, value: { moved: false } })

  // A conflict whose session the person moved by hand before pressing Accept: nothing moves, the offer is gone.
  await read([before, onTop(landed.uid, 'Budget review'), onTop(moved.uid, 'Interview')])
  expect(await services.conflicts.notify(LOCAL_ACTOR)).toEqual({ ok: true, value: 1 })
  const second: unknown = JSON.parse(pusher.sent.at(-1)?.body ?? '{}')
  const next =
    typeof second === 'object' && second !== null && 'offer' in second && typeof second.offer === 'string'
      ? second.offer
      : ''
  await services.plans.apply(LOCAL_ACTOR, [
    { type: 'event.patch', uid: moved.uid, patch: { start: '2026-12-11T07:00', end: '2026-12-11T08:00' } },
  ])
  expect(await services.conflicts.accept(LOCAL_ACTOR, next)).toEqual({ ok: true, value: { moved: false } })
  expect(await start(services, moved.uid)).toBe('2026-12-11T07:00')
  expect(await ports.conflicts.read(LOCAL_OWNER).then((state) => state.offers)).toEqual([])

  // Keep is remembered for the pair, and not told or offered again.
  const keeping = await services.conflicts.offers(LOCAL_ACTOR)
  const [first] = keeping.ok ? keeping.value : []
  if (!first) throw new Error('nothing left to keep')
  await services.conflicts.keep(LOCAL_ACTOR, first.key)
  const after = await services.conflicts.offers(LOCAL_ACTOR)
  expect(after.ok && after.value.map((o) => o.key)).not.toContain(first.key)
})
