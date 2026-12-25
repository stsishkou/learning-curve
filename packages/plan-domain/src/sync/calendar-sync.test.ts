import { expect, test } from 'vitest'

import { applyChange } from '../core/changes'
import type { PlanChange } from '../core/changes'
import { courseShort } from '../core/course-title'
import { applyEdits, emptyEdits } from '../core/edits'
import { isSession } from '../core/progress'
import type { Plan, PlanCalendar, PlanEvent } from '../core/types'
import { fixturePlan, itemAt } from '../fixtures'
import {
  fileProposals,
  parseCalendarSync,
  planPush,
  readRemote,
  repeatSlot,
  rowOf,
  triage,
  writtenHash,
  writtenOf,
  type Proposal,
  type RemoteEvent,
  type SyncState,
} from './calendar-sync'
import type { CalendarChoice, SyncChoices } from './choices'

const session = itemAt(fixturePlan.events.filter((e) => isSession(e) && !e.done))
const repeat = itemAt(fixturePlan.events.filter((e) => e.rrule))

/** Every calendar and event written to a calendar app as the plan has them now. */
function synced(plan: Plan): SyncState {
  const state: SyncState = { calendars: {}, events: {} }
  for (const c of plan.calendars) state.calendars[c.id] = { id: `c-${c.id}`, summary: c.name }
  for (const e of plan.events)
    state.events[e.uid] = rowOf(writtenOf(e, plan), `c-${e.calendar}`, `id-${e.uid}`, `v-${e.uid}`)
  return state
}
const retitledIn = (event: PlanEvent): PlanChange => ({
  type: 'event.patch',
  uid: event.uid,
  patch: { title: `${event.title} (moved on)` },
})
const changed = (plan: Plan, ...changes: Parameters<typeof applyChange>[2][]) => {
  let edits = emptyEdits()
  for (const change of changes) edits = applyChange(plan, edits, change)
  return applyEdits(plan, edits).plan
}
/** The event as the app would return it after it was written, with a person's edit on top. */
const remote = (uid: string, edit: Partial<RemoteEvent> = {}): RemoteEvent => {
  const written = writtenOf(itemAt(fixturePlan.events.filter((e) => e.uid === uid)))
  const { summary, start, end } = written
  return { id: `id-${uid}`, uid, etag: 'edited', cancelled: false, summary, start, end, ...edit }
}

test('an all-day event is written from its first day to the day after its last', () => {
  const trip = { ...session, allDay: true, start: '2026-12-01T00:00', end: '2026-12-04T00:00' }
  expect(writtenOf(trip)).toMatchObject({ start: '2026-12-01', end: '2026-12-04', allDay: true })
  expect(writtenOf({ ...trip, end: trip.start })).toMatchObject({ start: '2026-12-01', end: '2026-12-02' })
})

test('a skipped session is written as free time, without the ✓ of a done one', () => {
  const written = writtenOf({ ...session, done: true, skipped: true })
  expect(written.summary).toBe(session.title)
  expect(written.free).toBe(true)
})

test('a done session is written with ✓, as free time, with how long it took first in its notes', () => {
  const written = writtenOf({ ...session, done: true, actual: 75 })
  expect(written.summary).toBe(`✓ ${session.title}`)
  expect(written.free).toBe(true)
  expect(written.description.startsWith('✓ 1:15 / ')).toBe(true)
  expect(written).toMatchObject({ start: session.start, end: session.end, allDay: false })
  expect(writtenOf(repeat).repeat).toEqual({ rule: repeat.rrule, skip: repeat.skip ?? [] })
})

test('the first round writes every calendar and event; a plan in step writes nothing', () => {
  const first = planPush(fixturePlan, { calendars: {}, events: {} })
  expect(first.create).toHaveLength(fixturePlan.calendars.length)
  expect(first.insert).toHaveLength(0)
  const state = synced(fixturePlan)
  expect(planPush(fixturePlan, state)).toEqual({
    create: [],
    rename: [],
    insert: [],
    move: [],
    patch: [],
    remove: [],
    drop: [],
  })
  const { calendars } = state
  expect(planPush(fixturePlan, { calendars, events: {} }).insert).toHaveLength(fixturePlan.events.length)
})

test('a change in the plan writes only what it touched, and a waiting proposal holds its event back', () => {
  const state = synced(fixturePlan)
  const moved = changed(fixturePlan, {
    type: 'event.patch',
    uid: session.uid,
    patch: { start: `${session.start.slice(0, 11)}06:00`, end: `${session.start.slice(0, 11)}07:00` },
  })
  const push = planPush(moved, state)
  expect(push.patch.map((p) => p.uid)).toEqual([session.uid])
  expect(push.patch[0]?.written.start).toBe(`${session.start.slice(0, 11)}06:00`)
  expect(planPush(moved, state, new Set([session.uid])).patch).toEqual([])

  const removed = changed(fixturePlan, { type: 'event.remove', uid: session.uid })
  expect(planPush(removed, state).remove).toEqual([{ uid: session.uid, row: state.events[session.uid] }])
  const elsewhere = itemAt(fixturePlan.calendars.filter((c) => c.id !== session.calendar))
  const recalendared = changed(fixturePlan, {
    type: 'event.patch',
    uid: session.uid,
    patch: { calendar: elsewhere.id },
  })
  expect(planPush(recalendared, state).move).toMatchObject([{ uid: session.uid, to: `c-${elsewhere.id}` }])
})

test('the app reading back its own write proposes nothing', () => {
  const state = synced(fixturePlan)
  const own = remote(session.uid, { etag: `v-${session.uid}` })
  expect(readRemote(own, fixturePlan, state)).toEqual({ kind: 'seen', uid: session.uid, etag: own.etag })
  expect(readRemote(remote(session.uid), fixturePlan, state).kind).toBe('seen')
  expect(readRemote({ ...remote(session.uid), uid: null }, fixturePlan, state)).toEqual({ kind: 'none' })
})

test('a ✓ typed in the app proposes done, and a move proposes the new slot', () => {
  const state = synced(fixturePlan)
  const ticked = readRemote(remote(session.uid, { summary: `✓ ${session.title}` }), fixturePlan, state)
  expect(ticked).toMatchObject({
    kind: 'proposal',
    proposals: [{ uid: session.uid, change: { type: 'events.done', uids: [session.uid], done: true }, etag: 'edited' }],
  })
  const day = session.start.slice(0, 10)
  const moved = readRemote(remote(session.uid, { start: `${day}T06:00`, end: `${day}T07:30` }), fixturePlan, state)
  expect(moved).toMatchObject({
    kind: 'proposal',
    proposals: [
      { change: { type: 'event.patch', uid: session.uid, patch: { start: `${day}T06:00`, end: `${day}T07:30` } } },
    ],
  })
  if (moved.kind === 'proposal') expect(moved.proposals[0]?.basis).toBe(writtenHash(writtenOf(session)))
})

test('a session is written with its course first, and the course is not read back into its title', () => {
  const topic = { ...session, title: 'Токенизаторы (1/2)' }
  const plan = { ...fixturePlan, events: fixturePlan.events.map((e) => (e.uid === session.uid ? topic : e)) }
  const lead = courseShort(itemAt(plan.calendars.filter((c) => c.id === session.calendar)))
  const written = writtenOf(topic, plan)
  expect(written.summary).toBe(`${lead} — Токенизаторы (1/2)`)
  const state: SyncState = { calendars: {}, events: { [session.uid]: rowOf(written, 'c', 'id', 'v') } }
  const edited = {
    id: 'id',
    uid: session.uid,
    etag: 'edited',
    cancelled: false,
    start: written.start,
    end: written.end,
  }
  expect(readRemote({ ...edited, summary: `${lead} — Токены` }, plan, state)).toMatchObject({
    kind: 'proposal',
    proposals: [{ change: { type: 'event.patch', uid: session.uid, patch: { title: 'Токены' } } }],
  })
  expect(readRemote({ ...edited, summary: 'Токены' }, plan, state)).toMatchObject({
    proposals: [{ change: { patch: { title: 'Токены' } } }],
  })
})

test('a title edited in the app renames the session; a cleared one is written back; deletions are read', () => {
  const state = synced(fixturePlan)
  expect(readRemote(remote(session.uid, { summary: '✓ Something else ' }), fixturePlan, state)).toMatchObject({
    kind: 'proposal',
    proposals: [
      { change: { type: 'events.done', done: true } },
      { change: { type: 'event.patch', uid: session.uid, patch: { title: 'Something else' } } },
    ],
  })
  expect(readRemote(remote(session.uid, { summary: '' }), fixturePlan, state).kind).toBe('reset')
  expect(readRemote(remote(session.uid, { cancelled: true }), fixturePlan, state)).toMatchObject({
    kind: 'proposal',
    proposals: [{ uid: session.uid, change: null }],
  })
  const day = '2026-12-08'
  const cancelled = remote(repeat.uid, { id: 'one-repeat', cancelled: true, day })
  expect(readRemote(cancelled, fixturePlan, state)).toMatchObject({
    kind: 'proposal',
    proposals: [{ change: { type: 'event.patch', uid: repeat.uid, patch: { skip: [...(repeat.skip ?? []), day] } } }],
  })
  const slot = repeatSlot(repeat, day)
  const back = { ...cancelled, cancelled: false, ...slot }
  expect(readRemote(back, fixturePlan, state)).toEqual({ kind: 'none' })
  const longer = `${day}T23:30`
  expect(readRemote({ ...back, end: longer }, fixturePlan, state)).toMatchObject({
    proposals: [{ change: { type: 'event.detach', day, start: slot.start, end: longer } }],
  })
  expect(
    readRemote({ ...cancelled, cancelled: false, start: `${day}T06:00`, end: `${day}T07:00` }, fixturePlan, state),
  ).toMatchObject({ proposals: [{ change: { type: 'event.detach', uid: repeat.uid, day, start: `${day}T06:00` } }] })
})

test('a calendar gone from the plan is dropped; a new reading of an event replaces what it proposed', () => {
  const state = synced(fixturePlan)
  const gone = itemAt(fixturePlan.calendars)
  const without = { ...fixturePlan, calendars: fixturePlan.calendars.filter((c) => c.id !== gone.id) }
  expect(planPush(without, state).drop).toEqual([gone.id])

  const ticked = readRemote(remote(session.uid, { summary: `✓ ${session.title}` }), fixturePlan, state)
  const proposals = ticked.kind === 'proposal' ? ticked.proposals : []
  const source = `id-${session.uid}`
  const inbox = fileProposals([], source, proposals)
  expect(inbox).toHaveLength(1)
  expect(inbox[0]?.source).toBe(source)
  expect(fileProposals(inbox, source, [])).toEqual([])
  expect(fileProposals(inbox, 'other', [])).toEqual(inbox)
})

test('an unticked calendar is dropped and its events are neither written nor removed one by one', () => {
  const state = synced(fixturePlan)
  const off = itemAt(fixturePlan.calendars)
  const moved = changed(fixturePlan, ...fixturePlan.events.filter((e) => e.calendar === off.id).map(retitledIn))
  const push = planPush(moved, state, new Set(), {
    calendars: { [off.id]: 'off' },
    sendNew: true,
    saved: true,
    shown: [],
  })
  expect(push.drop).toEqual([off.id])
  const theirs = new Set(fixturePlan.events.filter((e) => e.calendar === off.id).map((e) => e.uid))
  expect(theirs.size).toBeGreaterThan(0)
  for (const list of [push.insert, push.patch, push.move, push.remove]) {
    expect(list.filter((item) => theirs.has(item.uid))).toEqual([])
  }
})

test('an event moved into a calendar that is not sent leaves the app, unless its edit there waits for an answer', () => {
  const kept = session.calendar
  const off = itemAt(fixturePlan.calendars.filter((c) => c.id !== kept))
  const state = synced({
    ...fixturePlan,
    calendars: fixturePlan.calendars.filter((c) => c.id !== off.id),
    events: fixturePlan.events.filter((e) => e.calendar !== off.id),
  })
  const plan = {
    ...fixturePlan,
    events: fixturePlan.events.map((e) => (e.uid === session.uid ? { ...e, calendar: off.id } : e)),
  }
  const choices: SyncChoices = { calendars: { [off.id]: 'off' }, sendNew: true, saved: true, shown: [] }
  const push = planPush(plan, state, new Set(), choices)
  expect(push.remove.map(({ uid, row }) => [uid, row.calendar])).toEqual([[session.uid, `c-${kept}`]])
  expect([push.insert, push.move, push.drop]).toEqual([[], [], []])
  expect(planPush(plan, state, new Set([session.uid]), choices).remove).toEqual([])
})

test('a new plan calendar is made only where new calendars are sent', () => {
  const state = synced(fixturePlan)
  const added: PlanCalendar = { id: 'new-one', name: 'New', color: '#000000', isNew: false }
  const plan = { ...fixturePlan, calendars: [...fixturePlan.calendars, added] }
  expect(planPush(plan, state, new Set(), { calendars: {}, sendNew: true, saved: true, shown: [] }).create).toEqual([
    added,
  ])
  expect(planPush(plan, state, new Set(), { calendars: {}, sendNew: false, saved: true, shown: [] })).toMatchObject({
    create: [],
    // Calendars made before, never chosen since, stop being sent once new ones are not.
    drop: fixturePlan.calendars.map((c) => c.id),
  })
})

test('a One-way calendar is pushed like a Two-way one', () => {
  const state = synced(fixturePlan)
  const plan = changed(fixturePlan, retitledIn(session))
  const calendars: Record<string, CalendarChoice> = {}
  for (const c of fixturePlan.calendars) calendars[c.id] = 'one-way'
  expect(planPush(plan, state, new Set(), { calendars, sendNew: false, saved: true, shown: [] })).toEqual(
    planPush(plan, state),
  )
})

test('a sync part keeps its choices', () => {
  const choices: SyncChoices = { calendars: { a: 'one-way' }, sendNew: false, saved: true, shown: [] }
  expect(parseCalendarSync({ choices }).choices).toEqual(choices)
  expect(parseCalendarSync({}).choices).toBeUndefined()
})

test('the stored state is read back, rows of the time before ids were kept included', () => {
  const state = synced(fixturePlan)
  const inbox = fileProposals([], 'x', [])
  const stored = structuredClone({ ...state, inbox, lastRound: 5, junk: 1 })
  expect(parseCalendarSync(stored)).toEqual({ ...state, inbox, lastRound: 5, error: undefined })
  expect(parseCalendarSync(null)).toEqual({ calendars: {}, events: {}, inbox: [] })

  const { id: _id, ...old } = rowOf(writtenOf(session), 'c', 'id', 'v')
  const before = { calendars: { a: { id: 'c', summary: 'A', syncToken: 't' } }, events: { [session.uid]: old } }
  expect(parseCalendarSync(before, (uid) => `made-${uid}`)).toMatchObject({
    calendars: { a: { cursor: 't' } },
    events: { [session.uid]: { id: `made-${session.uid}` } },
  })
  expect(parseCalendarSync(before).events).toEqual({})
})

test('a round stopped by a taken calendar name keeps the name; a file written before has none', () => {
  expect(parseCalendarSync({ error: 'name-taken', errorCalendar: 'AI Journey' })).toMatchObject({
    error: 'name-taken',
    errorCalendar: 'AI Journey',
  })
  expect(parseCalendarSync({ error: 'offline', errorCalendar: 5 }).errorCalendar).toBeUndefined()
  expect(parseCalendarSync({ error: 'offline' }).errorCalendar).toBeUndefined()
})

/** What reading `edit` of the session in the app proposes. */
const proposed = (edit: Partial<RemoteEvent>, state = synced(fixturePlan)): Proposal[] => {
  const reading = readRemote(remote(session.uid, edit), fixturePlan, state)
  return reading.kind === 'proposal' ? reading.proposals : []
}

test('an edit made in the app is taken unless the planner changed the same thing since it was written', () => {
  const day = session.start.slice(0, 10)
  const move = { start: `${day}T06:00`, end: `${day}T07:00` }
  const tick = { summary: `✓ ${session.title}` }
  expect(triage(fixturePlan, synced(fixturePlan), proposed(move))).toMatchObject({ take: [{}], hold: [] })

  // The planner renamed the session since it was written: a move in the app does not touch the title.
  const renamed = changed(fixturePlan, { type: 'event.patch', uid: session.uid, patch: { title: 'Renamed' } })
  const state = synced(fixturePlan)
  expect(triage(renamed, state, proposed(move, state)).take).toHaveLength(1)
  expect(triage(renamed, state, proposed(tick, state)).take).toHaveLength(1)
  expect(triage(renamed, state, proposed({ summary: 'Other' }, state)).hold).toMatchObject([{ hold: 'both' }])

  // The planner moved it too: the app's move waits, and so does a deletion of what the planner changed.
  const later = { start: session.start.replace(/T\d\d/, 'T20'), end: session.end.replace(/T\d\d/, 'T21') }
  const moved = changed(fixturePlan, { type: 'event.patch', uid: session.uid, patch: later })
  expect(triage(moved, state, proposed(move, state)).hold).toMatchObject([{ hold: 'both' }])
  expect(triage(moved, state, proposed({ cancelled: true }, state)).hold).toHaveLength(1)
  expect(triage(fixturePlan, state, proposed({ cancelled: true }, state)).take).toHaveLength(1)

  // One the plan cannot take waits too.
  const backwards = { start: `${day}T08:00`, end: `${day}T07:00` }
  expect(triage(fixturePlan, state, proposed(backwards, state)).hold).toMatchObject([{ hold: 'misfit' }])
})

test('a session made a whole day in the app is written back as the plan has it, not stretched to 24 hours', () => {
  const state = synced(fixturePlan)
  const day = session.start.slice(0, 10)
  const reading = readRemote(remote(session.uid, { start: day, end: '2099-01-01' }), fixturePlan, state)
  expect(reading).toEqual({ kind: 'reset', uid: session.uid, etag: 'edited' })
})

test('a whole-day event given hours in the app is written back as a whole day', () => {
  const trip = { ...session, allDay: true, start: '2026-12-01T00:00', end: '2026-12-04T00:00' }
  const plan = { ...fixturePlan, events: fixturePlan.events.map((e) => (e.uid === trip.uid ? trip : e)) }
  const item: RemoteEvent = {
    id: `id-${trip.uid}`,
    uid: trip.uid,
    etag: 'edited',
    cancelled: false,
    summary: writtenOf(trip, plan).summary,
    start: '2026-12-01T10:00',
    end: '2026-12-01T11:00',
  }
  expect(readRemote(item, plan, synced(plan))).toEqual({ kind: 'reset', uid: trip.uid, etag: 'edited' })
})

/** What a whole-day event of the plan means once it is `start`–`end` in the app. */
const readDays = (event: PlanEvent, start: string, end: string) => {
  const plan = { ...fixturePlan, events: fixturePlan.events.map((e) => (e.uid === event.uid ? event : e)) }
  return readRemote({ ...remote(event.uid), summary: writtenOf(event, plan).summary, start, end }, plan, synced(plan))
}

test('a whole-day event resized in the app takes the new length; a deadline moved there stays a deadline', () => {
  const trip = { ...session, allDay: true, start: '2026-12-21T00:00', end: '2026-12-26T00:00' }
  expect(readDays(trip, '2026-12-21', '2026-12-29')).toMatchObject({
    proposals: [{ change: { type: 'event.patch', patch: { start: '2026-12-21T00:00', end: '2026-12-29T00:00' } } }],
  })
  expect(readDays({ ...trip, end: trip.start }, '2026-12-22', '2026-12-23')).toMatchObject({
    proposals: [{ change: { patch: { start: '2026-12-22T00:00', end: '2026-12-22T00:00' } } }],
  })
})

test('one repeat made a whole day in the app proposes nothing the plan cannot hold', () => {
  const state = synced(fixturePlan)
  const day = repeat.start.slice(0, 10)
  const item = remote(repeat.uid, { id: 'one', day, start: day, end: day })
  expect(readRemote(item, fixturePlan, state)).toEqual({ kind: 'none' })
})
