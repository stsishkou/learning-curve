// The types, the parser, the schema and the fixtures describe one protocol; a Swift client decodes the same fixtures.
// These tests fail when they drift.
import { Ajv2020 } from 'ajv/dist/2020.js'
import { describe, expect, test } from 'vitest'

import { parseLocal, toMinsk, type DayEntry, type Plan, type PlanEvent } from '../core'
import { fixtureNow, fixturePlan, itemAt } from '../fixtures'
import { reduceFocus } from './commands'
import commands from './fixtures/commands.json'
import withAway from './fixtures/snapshot-away.json'
import idle from './fixtures/snapshot-idle.json'
import withProgress from './fixtures/snapshot-progress.json'
import withPutOff from './fixtures/snapshot-put-off.json'
import reader from './fixtures/snapshot-reader.json'
import resting from './fixtures/snapshot-resting.json'
import runningSnapshot from './fixtures/snapshot-running.json'
import transitions from './fixtures/transitions.json'
import { parseFocusCommand, parseFocusSnapshot, parseFocusState } from './parse'
import { focusQueue } from './queue'
import { FOCUS_COMMAND_SCHEMA, FOCUS_SNAPSHOT_SCHEMA } from './schema'
import { focusSnapshot } from './snapshot'
import { EMPTY_FOCUS, type FocusState } from './state'

const ajv = new Ajv2020({ allErrors: true, strict: false })
const validSnapshot = ajv.compile(FOCUS_SNAPSHOT_SCHEMA)
const validCommand = ajv.compile(FOCUS_COMMAND_SCHEMA)

const MINUTE = 60_000
/** `fixtureNow` is Minsk wall-clock; the server's clock is UTC, three hours behind */
const NOW = fixtureNow - 3 * 60 * MINUTE
const first = itemAt(focusQueue(fixturePlan, fixtureNow).queue)
const running: FocusState = {
  ...EMPTY_FOCUS,
  revision: 3,
  rhythm: { mode: 'short', work: 30, rest: 5 },
  watch: { uid: first.uid, startedAt: NOW - 10 * MINUTE, banked: 2 * MINUTE, began: NOW - 20 * MINUTE },
  sitting: { uid: first.uid, from: 4 * MINUTE, restUntil: null, rest: 0 },
}

describe('the snapshot', () => {
  test('the clock of the fixtures is the one the tests assume', () => {
    expect(toMinsk(NOW)).toBe(fixtureNow)
  })

  test.each([
    ['idle', idle],
    ['running', runningSnapshot],
    ['resting', resting],
    ['reader', reader],
  ])('the %s fixture fits the schema', (_name, fixture) => {
    expect(validSnapshot(fixture), JSON.stringify(validSnapshot.errors)).toBe(true)
  })

  test('the fixtures are what the plan and a state give', () => {
    expect(focusSnapshot(fixturePlan, EMPTY_FOCUS, NOW, true)).toEqual(idle)
    expect(focusSnapshot(fixturePlan, running, NOW, true)).toEqual(runningSnapshot)
    expect(focusSnapshot(fixturePlan, EMPTY_FOCUS, NOW, false)).toEqual(reader)
  })

  test('an idle snapshot lists the queue, names the session to time and has no block', () => {
    const snapshot = focusSnapshot(fixturePlan, EMPTY_FOCUS, NOW, true)
    expect(snapshot.queue).toHaveLength(6)
    expect(snapshot.block).toBeNull()
    expect(snapshot.current).not.toBeNull()
    const row = itemAt(snapshot.queue)
    const calendar = fixturePlan.calendars.find((c) => c.id === first.calendar)
    expect(row).toEqual({
      uid: first.uid,
      title: first.title,
      calendar: first.calendar,
      calendarName: calendar?.name,
      labels: calendar?.labels ?? [],
      state: 'open',
      allDay: false,
      color: calendar?.color,
      start: first.start,
      end: first.end,
      planned: 120,
    })
  })

  test('the sessions after the queue follow it in more, by start, and none is listed twice', () => {
    const { queue, more } = focusSnapshot(fixturePlan, EMPTY_FOCUS, NOW, true)
    expect(more.length).toBeGreaterThan(0)
    expect(more.length).toBeLessThanOrEqual(40)
    const listed = new Set(queue.map((row) => row.uid))
    expect(more.filter((row) => listed.has(row.uid))).toEqual([])
    expect(more.map((row) => row.start)).toEqual(more.map((row) => row.start).toSorted())
    expect(itemAt(more).start >= itemAt(queue, queue.length - 1).start).toBe(true)
  })

  test('a session of a labelled calendar carries its labels', () => {
    const [calendar] = fixturePlan.calendars
    if (!calendar) throw new Error('the fixture plan has no calendar')
    const labelled = {
      ...fixturePlan,
      calendars: fixturePlan.calendars.map((c) => (c.id === calendar.id ? { ...c, labels: ['Google', 'Cert'] } : c)),
    }
    const { queue, more } = focusSnapshot(labelled, EMPTY_FOCUS, NOW, true)
    const rows = [...queue, ...more].filter((row) => row.calendar === calendar.id)
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every((row) => row.labels.join() === 'Google,Cert' && row.calendarName === calendar.name)).toBe(true)
  })

  test('a session carries its own reminder, and none when the event has none', () => {
    const second = focusSnapshot(fixturePlan, EMPTY_FOCUS, NOW, true).queue.find((row) => row.uid !== first.uid)
    if (!second) throw new Error('the fixture plan has one open session only')
    const events = fixturePlan.events.map((e) =>
      e.uid === first.uid ? { ...e, reminder: 5 } : e.uid === second.uid ? { ...e, reminder: 'off' as const } : e,
    )
    const snapshot = focusSnapshot({ ...fixturePlan, events }, EMPTY_FOCUS, NOW, true)
    const rows = [...snapshot.queue, ...snapshot.more]
    expect(rows.find((row) => row.uid === first.uid)?.reminder).toBe(5)
    expect(rows.find((row) => row.uid === second.uid)?.reminder).toBe('off')
    expect(rows.filter((row) => 'reminder' in row)).toHaveLength(2)
    expect(validSnapshot(snapshot), JSON.stringify(validSnapshot.errors)).toBe(true)
    expect(parseFocusSnapshot(structuredClone(snapshot))).toEqual(snapshot)
  })

  test('a snapshot whose session has a reminder that is none is refused', () => {
    const snapshot = focusSnapshot(fixturePlan, EMPTY_FOCUS, NOW, true)
    const queue = snapshot.queue.map((row) => ({ ...row, reminder: -5 }))
    expect(() => parseFocusSnapshot({ ...snapshot, queue })).toThrow('queue must list sessions')
    expect(validSnapshot({ ...snapshot, queue })).toBe(false)
  })

  test('an event that began on an earlier day is on today from the start of today', () => {
    const [calendar] = fixturePlan.calendars
    if (!calendar) throw new Error('the fixture plan has no calendar')
    const away: PlanEvent = {
      uid: 'trip',
      calendar: calendar.id,
      title: 'trip',
      start: '2026-11-30T00:00',
      end: '2026-12-05T00:00',
      description: '',
      kind: 'personal',
      availability: 'busy',
      allDay: true,
    }
    const night: PlanEvent = {
      ...away,
      uid: 'night',
      allDay: false,
      start: '2026-12-01T22:00',
      end: '2026-12-02T01:00',
    }
    const { today } = focusSnapshot({ ...fixturePlan, events: [away, night] }, EMPTY_FOCUS, NOW, true)
    expect(today.map((row) => [row.uid, row.start])).toEqual([
      ['trip', '2026-12-02T00:00'],
      ['night', '2026-12-02T00:00'],
    ])
  })

  test('today lists everything on the day by start: what is done, what is open and what is no session', () => {
    const [calendar] = fixturePlan.calendars
    if (!calendar) throw new Error('the fixture plan has no calendar')
    const event = (uid: string, start: string, end: string, more: Partial<PlanEvent> = {}): PlanEvent => ({
      uid,
      calendar: calendar.id,
      title: uid,
      start,
      end,
      description: '',
      kind: 'study',
      availability: 'busy',
      ...more,
    })
    const plan: Plan = {
      ...fixturePlan,
      calendars: [
        ...fixturePlan.calendars,
        { id: 'parked', name: 'Parked', color: '#000000', isNew: false, hidden: true },
      ],
      events: [
        event('open', '2026-12-02T14:00', '2026-12-02T15:00'),
        event('done', '2026-12-02T09:00', '2026-12-02T10:00', { done: true }),
        event('skipped', '2026-12-02T10:00', '2026-12-02T11:00', { done: true, skipped: true }),
        event('gym', '2026-11-04T18:00', '2026-11-04T19:00', { kind: 'personal', rrule: 'FREQ=WEEKLY;BYDAY=WE' }),
        event('exam day', '2026-12-02T00:00', '2026-12-03T00:00', { kind: 'milestone', allDay: true }),
        event('tomorrow', '2026-12-03T09:00', '2026-12-03T10:00'),
        { ...event('hidden', '2026-12-02T11:00', '2026-12-02T12:00'), calendar: 'parked' },
      ],
    }
    const { today } = focusSnapshot(plan, EMPTY_FOCUS, NOW, true)
    expect(today.map((row) => [row.uid, row.state, row.start, row.allDay])).toEqual([
      ['exam day', 'event', '2026-12-02T00:00', true],
      ['done', 'done', '2026-12-02T09:00', false],
      ['skipped', 'skipped', '2026-12-02T10:00', false],
      ['open', 'open', '2026-12-02T14:00', false],
      ['gym', 'event', '2026-12-02T18:00', false],
    ])
    expect(itemAt(today, 4).end).toBe('2026-12-02T19:00')
    expect(validSnapshot(focusSnapshot(plan, EMPTY_FOCUS, NOW, true)), JSON.stringify(validSnapshot.errors)).toBe(true)
  })

  test('the progress is carried as given, fits the schema and parses to itself', () => {
    const { progress } = withProgress
    const snapshot = focusSnapshot(fixturePlan, EMPTY_FOCUS, NOW, true, progress)
    expect(snapshot).toEqual(withProgress)
    expect(validSnapshot(snapshot), JSON.stringify(validSnapshot.errors)).toBe(true)
    expect(parseFocusSnapshot(structuredClone(snapshot))).toEqual(snapshot)
    expect(() => parseFocusSnapshot({ ...idle, progress: { ...progress, days: 'none' } })).toThrow(/progress/)
  })

  test('the days away from today through the next six are carried by day, fit the schema and parse to themselves', () => {
    const trip = { id: 'trip', kind: 'vacation', from: '2026-12-02', to: '2026-12-03', name: 'Горы' } satisfies DayEntry
    const label = { id: 'pay', kind: 'note', from: '2026-12-09' } satisfies DayEntry
    const plan: Plan = { ...fixturePlan, meta: { ...fixturePlan.meta, days: [trip, label] } }
    const snapshot = focusSnapshot(plan, EMPTY_FOCUS, NOW, true)
    expect(snapshot).toEqual(withAway)
    expect(snapshot.away).toEqual([
      { day: '2026-12-02', kind: 'vacation', name: 'Горы', blocks: true },
      { day: '2026-12-03', kind: 'vacation', name: 'Горы', blocks: true },
    ])
    expect(validSnapshot(snapshot), JSON.stringify(validSnapshot.errors)).toBe(true)
    expect(parseFocusSnapshot(structuredClone(snapshot))).toEqual(snapshot)
    expect(() => parseFocusSnapshot({ ...idle, away: [{ day: '2026-12-02', kind: 'gym', blocks: true }] })).toThrow(
      /away/,
    )
  })

  test('a session put off grows its next step and names the evening’s end and the next free day', () => {
    const studyTime = [3, 4].flatMap((day) => [
      { day, from: '09:30', to: '10:30' },
      { day, from: '13:00', to: '19:00' },
    ])
    const open = fixturePlan.events.find((e) => e.start.startsWith('2026-12-02') && e.uid !== first.uid && !e.allDay)
    const session: PlanEvent = {
      ...(open ?? first),
      uid: 'late',
      kind: 'study',
      start: '2026-12-02T17:00',
      end: '2026-12-02T18:00',
    }
    const plan: Plan = {
      ...fixturePlan,
      meta: { ...fixturePlan.meta, studyTime },
      events: [...fixturePlan.events.filter((e) => !e.start.startsWith('2026-12-03')), session],
    }
    const put = (state: FocusState, minutes: number, at = NOW) =>
      reduceFocus(state, { type: 'postpone', uid: 'late', minutes, revision: 0, at }, at)
    const next = (state: FocusState, at = NOW) =>
      focusSnapshot(plan, state, at, true).today.find((row) => row.uid === 'late')?.putOff
    const once = put(EMPTY_FOCUS, 10)
    const day = { until: '2026-12-02T19:00', next: '2026-12-03T13:00' }
    expect(next(EMPTY_FOCUS)).toEqual(day)
    expect(next(once)).toEqual({ ...day, minutes: 30 })
    expect(next(put(once, 30))?.minutes).toBe(60)
    expect(next(put(put(once, 30), 60))?.minutes).toBe(120)
    expect(next(put(put(once, 60), 120))?.minutes).toBe(120)
    // Started, or on the next day, it begins again.
    expect(next(reduceFocus(once, { type: 'start', uid: 'late', revision: 0, at: NOW }, NOW))).toBeUndefined()
    expect(put(once, 10, NOW + 24 * 60 * MINUTE).putOffs?.day).toBe('2026-12-03')
    const busy = [{ s: parseLocal('2026-12-03T12:00'), e: parseLocal('2026-12-03T14:00'), allDay: false, title: 'x' }]
    const around = focusSnapshot(plan, once, NOW, true, undefined, busy).today.find((row) => row.uid === 'late')
    expect(around?.putOff?.next).toBe('2026-12-03T14:00')

    const snapshot = focusSnapshot(plan, once, NOW, true)
    expect(snapshot).toEqual(withPutOff)
    expect(validSnapshot(snapshot), JSON.stringify(validSnapshot.errors)).toBe(true)
    expect(parseFocusSnapshot(structuredClone(snapshot))).toEqual(snapshot)
  })

  test('a work block says where on the stopwatch it began', () => {
    const { block, current } = focusSnapshot(fixturePlan, running, NOW, true)
    expect(current).toBe(first.uid)
    expect(block).toEqual({
      kind: 'work',
      length: 25 * MINUTE,
      from: 4 * MINUTE,
      until: null,
      key: `${first.uid}:work:${4 * MINUTE}`,
    })
  })

  test('a rest block says when it ends', () => {
    const state: FocusState = {
      ...running,
      watch: { uid: first.uid, startedAt: null, banked: 25 * MINUTE, began: NOW - 30 * MINUTE },
      sitting: { uid: first.uid, from: 25 * MINUTE, restUntil: NOW + 3 * MINUTE, rest: 5 * MINUTE },
    }
    const snapshot = focusSnapshot(fixturePlan, state, NOW, true)
    expect(snapshot).toEqual(resting)
    expect(snapshot.block).toEqual({
      kind: 'rest',
      length: 5 * MINUTE,
      from: 25 * MINUTE,
      until: NOW + 3 * MINUTE,
      key: `${first.uid}:rest:${NOW + 3 * MINUTE}`,
    })
  })

  test('a timed session the queue does not reach is listed first', () => {
    const far = itemAt(focusQueue(fixturePlan, fixtureNow).open, 20)
    const state: FocusState = { ...EMPTY_FOCUS, watch: { uid: far.uid, startedAt: NOW, banked: 0, began: NOW } }
    const snapshot = focusSnapshot(fixturePlan, state, NOW, true)
    expect(itemAt(snapshot.queue).uid).toBe(far.uid)
    expect(snapshot.queue).toHaveLength(7)
    expect(validSnapshot(snapshot), JSON.stringify(validSnapshot.errors)).toBe(true)
  })
})

describe('a snapshot read from outside', () => {
  test.each([
    ['idle', idle],
    ['running', runningSnapshot],
    ['resting', resting],
    ['reader', reader],
  ])('the %s fixture parses to itself', (_name, fixture) => {
    expect(parseFocusSnapshot(structuredClone(fixture))).toEqual(fixture)
  })

  test.each([
    ['nothing', null, /snapshot/],
    ['no state', { ...idle, state: undefined }, /state/],
    ['a state that cannot be read', { ...idle, state: { ...idle.state, revision: 'x' } }, /state/],
    ['a queue that is not a list', { ...idle, queue: 'none' }, /queue/],
    ['a row with no uid', { ...idle, queue: [{ title: 'x' }] }, /queue/],
    ['more that is not a list', { ...idle, more: 7 }, /more/],
    ['today that is not a list', { ...idle, today: null }, /today/],
    ['a row of no known state', { ...idle, queue: [{ ...idle.queue[0], state: 'lost' }] }, /queue/],
    ['a block of no known kind', { ...runningSnapshot, block: { ...runningSnapshot.block, kind: 'nap' } }, /block/],
    ['no clock', { ...idle, now: 'now' }, /now/],
  ])('%s is refused', (_name, input, message) => {
    expect(() => parseFocusSnapshot(input)).toThrow(message)
  })
})

describe('a command', () => {
  test('every fixture fits the schema and parses to itself', () => {
    expect(commands.length).toBeGreaterThanOrEqual(10)
    for (const command of commands) {
      expect(validCommand(command), JSON.stringify(validCommand.errors)).toBe(true)
      expect(parseFocusCommand(command)).toEqual(command)
    }
  })

  test.each([
    ['an unknown type', { type: 'dance', revision: 1, at: 5 }, /type/],
    ['no revision', { type: 'pause', at: 5 }, /revision/],
    ['no moment', { type: 'pause', revision: 1 }, /at/],
    ['a uid that is not text', { type: 'start', uid: 7, revision: 1, at: 5 }, /uid/],
    [
      'minutes to put off by that are not offered',
      { type: 'postpone', uid: 'a', minutes: 7, revision: 1, at: 5 },
      /minutes/,
    ],
    ['a push that is not true', { type: 'postpone', uid: 'a', minutes: 10, push: false, revision: 1, at: 5 }, /push/],
    ['a pull that is not true', { type: 'start', uid: 'a', pull: false, revision: 1, at: 5 }, /pull/],
    ['recalled minutes under 5', { type: 'finish', as: { recalled: 4 }, revision: 1, at: 5 }, /recalled/],
    ['recalled minutes over a day', { type: 'finish', as: { recalled: 1441 }, revision: 1, at: 5 }, /recalled/],
    [
      'a rhythm of no known mode',
      { type: 'rhythm', rhythm: { mode: 'x', work: 1, rest: 1 }, revision: 1, at: 5 },
      /mode/,
    ],
    [
      'a stopwatch with negative time',
      { type: 'restore', watch: { uid: 'a', startedAt: null, banked: -1, began: 1 }, revision: 1, at: 5 },
      /watch/,
    ],
    ['something that is not an object', 'pause', /command/],
  ])('with %s is refused, by the parser and by the schema', (_name, input, message) => {
    expect(() => parseFocusCommand(input)).toThrow(message)
    expect(validCommand(input)).toBe(false)
  })
})

describe('a transition', () => {
  test('every fixture gives its state after', () => {
    const kinds = new Set(transitions.map((t) => t.command.type))
    expect([...kinds].toSorted()).toEqual(['break', 'pause', 'reset', 'skip', 'start'])
    for (const { name, state, command, at, after } of transitions) {
      const parsed = parseFocusCommand(command)
      if (parsed.type === 'finish') throw new Error(`${name}: finish is not a transition`)
      expect(reduceFocus(parseFocusState(state), parsed, at), name).toEqual(after)
    }
  })
})

describe('a stored state', () => {
  test('reads back as written', () => {
    expect(parseFocusState(structuredClone(running))).toEqual(running)
  })

  test.each([
    ['nothing', null],
    ['text', 'focus'],
    ['a revision that is not a number', { ...running, revision: 'x' }],
    ['negative banked time', { ...running, watch: { ...running.watch, banked: -5 } }],
    ['an unknown mode', { ...running, rhythm: { mode: 'never', work: 1, rest: 1 } }],
  ])('%s reads as the empty state', (_name, input) => {
    expect(parseFocusState(input)).toEqual(EMPTY_FOCUS)
  })
})
