import { Ajv2020 } from 'ajv/dist/2020.js'
import { describe, expect, test } from 'vitest'

import { fixtureBase, itemAt } from '../fixtures'
import { reviewOffers } from '../insights/reviews'
import { planStats } from '../insights/stats'
import { UPDATE_CHANGE_TYPES, UPDATE_SCHEMA } from '../protocol/schema'
import { parseUpdate, previewUpdate } from '../protocol/update'
import { blockedDays } from './blocked-days'
import { applyChange, parseChange, splitInHalves, type NewEvent, type PlanChange } from './changes'
import { addDays, DAY, HOUR, hm, parseLocal, toLocalString, toMinsk, ymd } from './dates'
import type { DayDraft } from './days'
import { deadlineEvent, deadlineOf } from './deadlines'
import { changedFields } from './diff'
import { applyEdits, emptyEdits, parseEdits, shownPlan, type PlanEdits } from './edits'
import { nextFreeSlot } from './free-slot'
import { weekOutcomes, weekReview } from './goals'
import { emptyHistory, recordChange } from './history'
import { isCheckpoint } from './kinds'
import { countsTwice, groupByLabel, planLabels } from './labels'
import { allDaySpan, daysOf, occurrences } from './occurrences'
import { courseProgress, doneWithoutTime, isSession } from './progress'
import { weeklyRule } from './recurrence'
import { TRASH_DAYS, purgeTrash, trashOf } from './trash'
import type { Plan, PlanEvent } from './types'

const base = fixtureBase
const NOW = Date.parse('2026-11-23T09:00:00Z')

const apply = (changes: PlanChange[], edits: PlanEdits = emptyEdits(), now = NOW) =>
  changes.reduce((sofar, change) => applyChange(base, sofar, change, now), edits)
const planOf = (edits: PlanEdits): Plan => applyEdits(base, edits).plan
const find = (plan: Plan, uid: string): PlanEvent | undefined => plan.events.find((e) => e.uid === uid)
const added = (edits: PlanEdits) => itemAt(edits.added, edits.added.length - 1)

const SESSION = 'certs-001@learning-curve'
const NEXT = 'certs-002@learning-curve'
const GYM = 'personal-001@learning-curve'
const session = (overrides: Partial<NewEvent> = {}): NewEvent => ({
  calendar: 'journey',
  title: 'Extra',
  start: '2026-12-03T20:00',
  end: '2026-12-03T21:00',
  description: '',
  availability: 'busy' as const,
  ...overrides,
})
/** A session of a new course: its calendar is the course */
const { calendar: _calendar, ...courseSession } = session()

/** Reads an `event.add` of a milestone on 16 February with the fields given replaced */
const milestone = (overrides: Record<string, unknown>) => () =>
  parseChange({
    type: 'event.add',
    event: { ...session({ start: '2027-02-16T00:00', end: '2027-02-16T00:00' }), kind: 'milestone', ...overrides },
  })

const length = (event: PlanEvent | undefined) => (event ? parseLocal(event.end) - parseLocal(event.start) : 0)
const shift = (by: { days?: number; hours?: number }): Extract<PlanChange, { type: 'events.shift' }> => ({
  type: 'events.shift',
  calendars: ['certs'],
  from: '2026-11-23',
  ...by,
})
const firstSessionOf = (calendar: string) =>
  base.events.find((e) => e.calendar === calendar && isSession(e) && e.start >= '2026-11-23')
/** A second deadline of the certs calendar, on `day` */
const milestoneOn = (day: string): PlanChange => ({
  type: 'event.add',
  event: {
    ...session({ calendar: 'certs', start: `${day}T00:00`, end: `${day}T00:00` }),
    availability: 'free',
    kind: 'milestone',
  },
})
const parseShift = (by: object) => () => parseChange({ type: 'events.shift', from: '2026-11-23', ...by })

const slid = base.events.find((e) => e.calendar === 'certs' && isSession(e) && !e.done && e.start >= '2026-11-24')
if (!slid) throw new Error('The fixture plan has no open session to slide')
/** A pause of the certs calendar on a day it has an open session */
const SLIDE_DAY: PlanChange = {
  type: 'calendar.pause',
  id: 'certs',
  pauses: [{ from: slid.start.slice(0, 10), to: slid.start.slice(0, 10) }],
}

/**
 * One example of every kind of change. The type makes a new kind fail to compile here until it has an example, so
 * the round trips below cover it.
 */
const EXAMPLES: { [K in PlanChange['type']]: Extract<PlanChange, { type: K }> } = {
  'event.patch': { type: 'event.patch', uid: SESSION, patch: { start: '2026-11-23T19:00', end: '2026-11-23T20:00' } },
  'event.add': { type: 'event.add', event: session() },
  'event.remove': { type: 'event.remove', uid: SESSION },
  'event.split': {
    type: 'event.split',
    uid: SESSION,
    parts: [
      { start: '2026-11-23T12:00', end: '2026-11-23T12:30' },
      { start: '2026-11-26T18:00', end: '2026-11-26T18:30' },
    ],
  },
  'event.following': {
    type: 'event.following',
    uid: GYM,
    day: '2026-12-03',
    patch: { start: '2026-12-03T18:00', end: '2026-12-03T20:00' },
  },
  'event.detach': {
    type: 'event.detach',
    uid: GYM,
    day: '2026-11-26',
    start: '2026-11-26T18:00',
    end: '2026-11-26T20:00',
  },
  'calendar.save': { type: 'calendar.save', id: 'journey', name: 'Journey', color: '#123456' },
  'calendar.remove': { type: 'calendar.remove', id: 'journey' },
  'calendar.clear': { type: 'calendar.clear', id: 'journey' },
  'calendars.order': { type: 'calendars.order', ids: ['personal', 'certs'] },
  'queue.order': { type: 'queue.order', ids: ['hfllm', 'certs'] },
  'calendar.hide': { type: 'calendar.hide', id: 'journey', hidden: true },
  'calendar.labels': { type: 'calendar.labels', id: 'journey', labels: ['Partners', 'Certification'] },
  'calendar.finish': { type: 'calendar.finish', id: 'journey', day: '2027-03-01' },
  'calendar.exam': { type: 'calendar.exam', id: 'journey', exam: { margin: 7 } },
  'calendar.aside': { type: 'calendar.aside', id: 'journey', aside: true },
  'calendar.pause': {
    type: 'calendar.pause',
    id: 'certs',
    pauses: [{ from: '2026-12-21', to: '2026-12-23' }],
    slide: true,
  },
  'label.rename': { type: 'label.rename', from: 'Partners', to: 'Google Partners' },
  'label.hide': { type: 'label.hide', label: 'Partners', hidden: true },
  'week.review': { type: 'week.review', week: '2026-11-23', note: 'Two modules done, one missed' },
  'trash.restore': { type: 'trash.restore' },
  'trash.empty': { type: 'trash.empty' },
  'events.shift': { type: 'events.shift', calendars: ['certs', 'hfllm'], from: '2026-11-23', days: 1, hours: 0.5 },
  'events.move': {
    type: 'events.move',
    moves: [{ uid: SESSION, start: '2026-11-23T19:00', end: '2026-11-23T20:00' }],
    reason: 'rebalance',
    calendar: 'certs',
  },
  'events.done': { type: 'events.done', uids: [SESSION, NEXT], done: true, actual: { [SESSION]: 70 } },
  'session.finish': { type: 'session.finish', uid: SESSION, actual: 68, began: '2026-11-23T12:04', paused: 7 },
  'session.continue': { type: 'session.continue', uid: SESSION, start: '2026-11-26T18:00', end: '2026-11-26T18:35' },
  'session.pull': {
    type: 'session.pull',
    uid: NEXT,
    start: '2026-11-22T10:00',
    end: '2026-11-22T12:00',
    moves: [],
  },
  'plan.rename': { type: 'plan.rename', title: 'Another plan' },
  'plan.countdown': { type: 'plan.countdown', calendar: 'hfllm' },
  'plan.budget': { type: 'plan.budget', hours: 10 },
  'plan.dayLimit': { type: 'plan.dayLimit', hours: 3 },
  'plan.studyTime': { type: 'plan.studyTime', windows: [{ day: 1, from: '19:00', to: '22:00' }] },
  'plan.away': { type: 'plan.away', kind: 'busy', switches: { dayOff: true, study: false } },
  'plan.quiet': { type: 'plan.quiet', on: true },
  'plan.goodHours': { type: 'plan.goodHours', on: true },
  'plan.streak': { type: 'plan.streak', shown: false },
  'streak.pause': { type: 'streak.pause', week: '2026-11-23', paused: true },
  'week.capacity': { type: 'week.capacity', week: '2026-11-23', capacity: { share: 0.5 } },
  'reviews.plan': { type: 'reviews.plan', reviews: [session({ title: 'Review' })] },
  'course.add': { type: 'course.add', name: 'New course', color: '#0A7F5A', sessions: [courseSession] },
  'events.add': { type: 'events.add', events: [session(), session({ title: 'Extra 2' })] },
  'day.save': {
    type: 'day.save',
    entry: {
      id: 'day-trip',
      kind: 'vacation',
      from: '2026-12-14',
      to: '2026-12-16',
      name: 'Trip',
      repeat: { weeks: 4, until: '2027-03-01' },
    },
  },
  'day.remove': { type: 'day.remove', id: 'day-trip' },
  'events.slide': { type: 'events.slide', from: '2026-11-24', calendars: ['certs'] },
  'goal.draft': { type: 'goal.draft', goals: [{ uid: SESSION, goal: 'доступ есть, модули сверены' }] },
  'goal.decide': { type: 'goal.decide', keep: [{ uid: SESSION, goal: 'доступ есть' }], drop: [] },
}

const refuseStudyTime = (value: unknown) => () => parseChange({ type: 'plan.studyTime', windows: value })

describe('every kind of change', () => {
  test.each(Object.values(EXAMPLES))('$type survives a trip through JSON, as the history stores it', (change) => {
    const stored = JSON.stringify(change)
    expect(parseChange(JSON.parse(stored))).toEqual(change)
  })

  /** A label is renamed only where some calendar carries it */
  const before: Partial<Record<PlanChange['type'], PlanChange[]>> = {
    'label.rename': [EXAMPLES['calendar.labels']],
    'label.hide': [EXAMPLES['calendar.labels']],
    'day.remove': [EXAMPLES['day.save']],
    'events.slide': [SLIDE_DAY],
    'goal.decide': [EXAMPLES['goal.draft']],
    'calendar.exam': [
      {
        type: 'event.add',
        event: {
          calendar: 'journey',
          title: 'Дедлайн: Journey',
          start: '2027-03-01T00:00',
          end: '2027-03-01T00:00',
          description: '',
          availability: 'free',
          kind: 'milestone',
        },
      },
    ],
  }
  test.each(Object.values(EXAMPLES))('$type applies to the generated plan', (change) => {
    expect(() => apply([...(before[change.type] ?? []), change])).not.toThrow()
  })

  const validUpdate = new Ajv2020({ strict: false }).compile(UPDATE_SCHEMA)
  test.each(UPDATE_CHANGE_TYPES)('%s with all its fields fits the update schema', (type) => {
    expect(validUpdate({ changes: [EXAMPLES[type]] }), JSON.stringify(validUpdate.errors)).toBe(true)
  })

  test.each(UPDATE_CHANGE_TYPES)('%s goes from an update through the preview without a problem', (type) => {
    const update = parseUpdate(JSON.stringify({ summary: type, changes: [...(before[type] ?? []), EXAMPLES[type]] }))
    expect(previewUpdate(base, update.changes, NOW).problem).toBeNull()
  })
})

describe('event.patch', () => {
  test('moves an event and keeps only what differs from the original', () => {
    const edits = apply([EXAMPLES['event.patch']])
    expect(find(planOf(edits), SESSION)).toMatchObject({ start: '2026-11-23T19:00', end: '2026-11-23T20:00' })
    const original = itemAt(base.events)
    const back = apply(
      [{ type: 'event.patch', uid: SESSION, patch: { start: original.start, end: original.end } }],
      edits,
    )
    expect(back.events).toEqual({})
  })

  test('null drops the manual changes of a generated event', () => {
    const edits = apply([EXAMPLES['event.patch'], { type: 'event.patch', uid: SESSION, patch: null }])
    expect(edits.events).toEqual({})
  })

  test('refuses an end before the start and an unknown event', () => {
    expect(() => apply([{ type: 'event.patch', uid: SESSION, patch: { end: '2026-11-23T11:00' } }])).toThrow(
      /end after/,
    )
    expect(() => apply([{ type: 'event.patch', uid: 'nope', patch: { title: 'x' } }])).toThrow(/Unknown event/)
  })

  test('the real time of a session goes when it is no longer done', () => {
    const done = apply([{ type: 'event.patch', uid: SESSION, patch: { done: true, actual: 75 } }])
    expect(find(planOf(done), SESSION)).toMatchObject({ done: true, actual: 75 })
    const undone = apply([{ type: 'event.patch', uid: SESSION, patch: { done: false } }], done)
    expect(find(planOf(undone), SESSION)?.actual).toBeUndefined()
  })
})

const remind = (uid: string, reminder: number | 'off' | 'usual'): PlanChange => ({
  type: 'event.patch',
  uid,
  patch: { reminder },
})

describe("an event's own reminder", () => {
  test('a generated event keeps the minutes or the off it was given, and "usual" takes it back', () => {
    const early = apply([remind(SESSION, 30)])
    expect(find(planOf(early), SESSION)?.reminder).toBe(30)
    const off = apply([remind(SESSION, 'off')], early)
    expect(find(planOf(off), SESSION)?.reminder).toBe('off')
    const usual = apply([remind(SESSION, 'usual')], off)
    expect(find(planOf(usual), SESSION)?.reminder).toBeUndefined()
    expect(usual.events).toEqual({})
  })

  test('a new event carries its reminder, changes it and gives it up', () => {
    const edits = apply([{ type: 'event.add', event: session({ reminder: 0 }) }])
    const { uid } = added(edits)
    expect(added(edits).reminder).toBe(0)
    expect(added(apply([remind(uid, 60)], edits)).reminder).toBe(60)
    expect(added(apply([remind(uid, 'usual')], edits)).reminder).toBeUndefined()
  })

  test('survives the edits file', () => {
    const edits = apply([remind(SESSION, 'off'), { type: 'event.add', event: session({ reminder: 15 }) }])
    const read = parseEdits(structuredClone(edits))
    expect(read.events[SESSION]).toEqual({ reminder: 'off' })
    expect(read.added.at(-1)?.reminder).toBe(15)
  })

  test('refuses anything that is not minutes within a week, off or usual', () => {
    for (const reminder of [-5, 1.5, 10_081, 'soon', true]) {
      expect(() => parseChange({ type: 'event.patch', uid: SESSION, patch: { reminder } })).toThrow(/wrong type/)
    }
    expect(() => parseChange({ type: 'event.add', event: { ...session(), reminder: 'usual' } })).toThrow(/reminder/)
  })
})

describe('busy time away', () => {
  test('an event added to «Личное» is time away, not a session', () => {
    const edits = apply([{ type: 'event.add', event: session({ calendar: 'personal', title: 'Стоматолог' }) }])
    expect(added(edits)).toMatchObject({ kind: 'personal', availability: 'busy' })
    expect(isSession(added(edits))).toBe(false)
  })

  test('an event added as busy, not study keeps that kind in a course calendar, from a model too', () => {
    const change = parseChange({ type: 'event.add', event: session({ kind: 'personal' }) })
    expect(change).toMatchObject({ event: { kind: 'personal' } })
    const edits = apply([change])
    expect(added(edits)).toMatchObject({ calendar: 'journey', kind: 'personal' })
    expect(isSession(added(edits))).toBe(false)
  })

  test('a session becomes busy time away and back, and the change goes when it is undone', () => {
    const edits = apply([{ type: 'event.patch', uid: SESSION, patch: { kind: 'personal' } }])
    expect(find(planOf(edits), SESSION)?.kind).toBe('personal')
    expect(apply([{ type: 'event.patch', uid: SESSION, patch: { kind: 'study' } }], edits).events).toEqual({})
    expect(parseChange({ type: 'event.patch', uid: SESSION, patch: { kind: 'personal' } })).toMatchObject({
      patch: { kind: 'personal' },
    })
  })

  test('a repeat and a day without hours never turn into time away or out of it', () => {
    expect(() => apply([{ type: 'event.patch', uid: GYM, patch: { kind: 'study' } }])).toThrow(/busy time away/)
    const edits = apply([{ type: 'event.add', event: session({ rrule: 'FREQ=WEEKLY;BYDAY=TH' }) }])
    expect(() => apply([{ type: 'event.patch', uid: added(edits).uid, patch: { kind: 'personal' } }], edits)).toThrow(
      /busy time away/,
    )
  })

  test('the update schema lets a model add busy time away and turn a session into it', () => {
    const valid = new Ajv2020({ strict: false }).compile(UPDATE_SCHEMA)
    const changes = [
      { type: 'event.add', event: session({ kind: 'personal' }) },
      { type: 'event.patch', uid: SESSION, patch: { kind: 'personal' } },
    ]
    expect(valid({ changes }), JSON.stringify(valid.errors)).toBe(true)
  })
})

describe('checkpoints', () => {
  const ONLY_SESSIONS = 'Only a session (study, lab, quiz or exam) or busy time away with hours changes its kind'

  test('labs, quizzes and exams are checkpoints; other sessions and deadlines are not', () => {
    const kinds = ['study', 'lab', 'quiz', 'exam', 'review', 'buffer', 'personal', 'milestone'] as const
    expect(kinds.filter((kind) => isCheckpoint({ kind }))).toEqual(['lab', 'quiz', 'exam'])
  })

  test('a quiz and an exam are added as sessions and keep their kind in the edits file', () => {
    const edits = apply([
      { type: 'event.add', event: session({ title: 'Journey — Тест: агенты', kind: 'quiz' }) },
      { type: 'event.add', event: session({ start: '2026-12-04T10:00', end: '2026-12-04T12:00', kind: 'exam' }) },
    ])
    const plan = planOf(parseEdits(structuredClone(edits)))
    const read = edits.added.map((e) => find(plan, e.uid))
    expect(read.map((e) => e && [e.kind, isSession(e)])).toEqual([
      ['quiz', true],
      ['exam', true],
    ])
  })

  test('a session changes its kind, and the change goes when it is changed back', () => {
    expect(find(base, SESSION)?.kind).toBe('study')
    const edits = apply([{ type: 'event.patch', uid: SESSION, patch: { kind: 'exam' } }])
    expect(find(planOf(edits), SESSION)?.kind).toBe('exam')
    expect(apply([{ type: 'event.patch', uid: SESSION, patch: { kind: 'study' } }], edits).events).toEqual({})
  })

  test('an added session changes its kind', () => {
    const edits = apply([{ type: 'event.add', event: session() }])
    const patched = apply([{ type: 'event.patch', uid: added(edits).uid, patch: { kind: 'quiz' } }], edits)
    expect(added(patched).kind).toBe('quiz')
  })

  test('a deadline and a personal event keep their kind', () => {
    const deadline = deadlineEvent(base, 'certs')?.uid ?? ''
    expect(() => apply([{ type: 'event.patch', uid: deadline, patch: { kind: 'lab' } }])).toThrow(ONLY_SESSIONS)
    expect(() => apply([{ type: 'event.patch', uid: GYM, patch: { kind: 'quiz' } }])).toThrow(ONLY_SESSIONS)
  })

  test('a stored patch that would turn a deadline into a session is left out', () => {
    const deadline = deadlineEvent(base, 'certs')?.uid ?? ''
    const edits = parseEdits({ ...emptyEdits(), events: { [deadline]: { kind: 'lab', title: 'Сдать' } } })
    expect(find(planOf(edits), deadline)).toMatchObject({ kind: 'milestone', title: find(base, deadline)?.title })
  })

  test('parseChange reads a kind a session can take and refuses any other', () => {
    expect(parseChange({ type: 'event.patch', uid: SESSION, patch: { kind: 'quiz' } })).toEqual({
      type: 'event.patch',
      uid: SESSION,
      patch: { kind: 'quiz' },
    })
    expect(() => parseChange({ type: 'event.patch', uid: SESSION, patch: { kind: 'milestone' } })).toThrow(
      /wrong type or format/,
    )
    expect(parseChange({ type: 'event.add', event: session({ kind: 'exam' }) })).toMatchObject({
      event: { kind: 'exam' },
    })
  })

  test('a change of kind is a change a person sees', () => {
    const before = itemAt(base.events)
    expect(changedFields(before, { ...before, kind: 'quiz' })).toEqual(['kind'])
  })
})

describe('events.done', () => {
  test('logs the minutes given for each session it marks done; the others stay without a time', () => {
    const plan = planOf(apply([EXAMPLES['events.done']]))
    expect(find(plan, SESSION)).toMatchObject({ done: true, actual: 70 })
    expect(find(plan, NEXT)).toMatchObject({ done: true })
    expect(find(plan, NEXT)).not.toHaveProperty('actual')
  })

  test('refuses times out of range, for a session it does not name, or when it marks sessions not done', () => {
    const bad = [
      { actual: { [SESSION]: 4 } },
      { actual: { [SESSION]: 61.5 } },
      { actual: { [GYM]: 60 } },
      { actual: [60] },
      { done: false, actual: { [SESSION]: 60 } },
    ]
    for (const fields of bad) {
      expect(() => parseChange({ ...EXAMPLES['events.done'], ...fields }), JSON.stringify(fields)).toThrow()
    }
  })
})

describe('a session that is not finished', () => {
  const done = { type: 'event.patch', uid: SESSION, patch: { done: true, actual: 60 } } as const
  const mark = (unfinished: boolean): PlanChange => ({ type: 'event.patch', uid: SESSION, patch: { unfinished } })

  test('a done session can say its goal was not met, and take that back', () => {
    const marked = apply([done, mark(true)])
    expect(find(planOf(marked), SESSION)).toMatchObject({ done: true, actual: 60, unfinished: true })
    expect(find(planOf(apply([mark(false)], marked)), SESSION)).not.toHaveProperty('unfinished')
  })

  test('takes back a mark the plan was read with, as an opened plan file carries it', () => {
    const filed = planOf(apply([done, mark(true)]))
    const cleared = applyChange(filed, emptyEdits(), mark(false), NOW)
    expect(cleared.events[SESSION]).toEqual({ unfinished: false })
    expect(parseEdits(structuredClone(cleared))).toEqual(cleared)
    expect(find(applyEdits(filed, cleared).plan, SESSION)).not.toHaveProperty('unfinished')
    expect(applyChange(filed, emptyEdits(), mark(true), NOW).events).toEqual({})
  })

  test('keeps no mark in the edits of a session the plan was read without', () => {
    expect(apply([done, mark(false)]).events[SESSION]).toEqual({ done: true, actual: 60 })
    expect(apply([done, mark(true), mark(false)]).events[SESSION]).toEqual({ done: true, actual: 60 })
  })

  test('the mark goes when the session is no longer done, and a session not done cannot carry it', () => {
    const marked = apply([done, mark(true)])
    expect(
      find(planOf(apply([{ type: 'events.done', uids: [SESSION], done: false }], marked)), SESSION),
    ).not.toHaveProperty('unfinished')
    expect(find(planOf(apply([mark(true)])), SESSION)).not.toHaveProperty('unfinished')
  })

  test('is read back from the edits file, for generated and added sessions', () => {
    const extra = apply([EXAMPLES['event.add']])
    const { uid } = added(extra)
    const edits = apply(
      [done, mark(true), { type: 'event.patch', uid, patch: { done: true, unfinished: true } }],
      extra,
    )
    expect(added(edits)).toMatchObject({ done: true, unfinished: true })
    expect(parseEdits(structuredClone(edits))).toEqual(edits)
  })

  test('refuses a mark that is not true or false', () => {
    expect(() => parseChange({ type: 'event.patch', uid: SESSION, patch: { unfinished: 'yes' } })).toThrow()
  })

  test('an update may say so, as the person tells it, and the preview shows no warning for it', () => {
    const update = parseUpdate({ changes: [{ ...done, patch: { ...done.patch, unfinished: true } }] })
    const preview = previewUpdate(base, update.changes, NOW)
    expect(preview.problem).toBeNull()
    const marked = apply([done])
    expect(previewUpdate(planOf(marked), [mark(true)], NOW).warnings).toEqual([])
  })
})

const resize = (uid: string, end: string): PlanChange => ({ type: 'event.patch', uid, patch: { end } })

describe('the first planned length', () => {
  const original = itemAt(base.events.filter((e) => e.uid === SESSION))
  const later = (minutes: number, of: PlanEvent = original) => toLocalString(parseLocal(of.start) + minutes * 60_000)

  test('a resized generated session keeps the length it was planned with; a moved one has none to keep', () => {
    expect(find(planOf(apply([resize(SESSION, later(90))])), SESSION)?.estimate).toBe(60)
    expect(find(planOf(apply([EXAMPLES['event.patch']])), SESSION)).not.toHaveProperty('estimate')
  })

  test('an added session keeps its first length, however often it is resized after', () => {
    const extra = apply([EXAMPLES['event.add']])
    const event = added(extra)
    const resized = apply([resize(event.uid, later(90, event)), resize(event.uid, later(120, event))], extra)
    expect(added(resized)).toMatchObject({ estimate: 60, end: later(120, event) })
    expect(parseEdits(structuredClone(resized))).toEqual(resized)
  })

  test('a split keeps the whole length on its first part, and the other parts name the session they came from', () => {
    const edits = apply([EXAMPLES['event.split']])
    expect(find(planOf(edits), SESSION)?.estimate).toBe(60)
    expect(added(edits)).toMatchObject({ from: SESSION })
    expect(added(edits)).not.toHaveProperty('estimate')
    expect(parseEdits(structuredClone(edits))).toEqual(edits)
  })

  test('an event.patch cannot set them: the app keeps them', () => {
    for (const patch of [{ estimate: 30 }, { from: NEXT }]) {
      expect(() => parseChange({ type: 'event.patch', uid: SESSION, patch }), JSON.stringify(patch)).toThrow(/app/)
    }
  })
})

describe('session.finish', () => {
  const finish = EXAMPLES['session.finish']
  const STOPWATCH = ['measured', 'began', 'paused']
  const record = { done: true, actual: 68, measured: true, began: '2026-11-23T12:04', paused: 7 }
  const keepsNoRecord = (event: PlanEvent | undefined) => {
    for (const key of STOPWATCH) expect(event).not.toHaveProperty(key)
  }

  test('marks the session done with the stopwatch time, its first start and its pauses', () => {
    expect(find(planOf(apply([finish])), SESSION)).toMatchObject(record)
  })

  test('a stopwatch that never stood keeps no pause', () => {
    expect(find(planOf(apply([{ ...finish, paused: 0 }])), SESSION)).not.toHaveProperty('paused')
  })

  test('a time typed by hand replaces the stopwatch record', () => {
    const typed = apply([{ type: 'event.patch', uid: SESSION, patch: { actual: 75 } }], apply([finish]))
    const event = find(planOf(typed), SESSION)
    expect(event).toMatchObject({ done: true, actual: 75 })
    keepsNoRecord(event)
  })

  test('the record goes when the session is no longer done', () => {
    const undone = apply([{ type: 'event.patch', uid: SESSION, patch: { done: false } }], apply([finish]))
    keepsNoRecord(find(planOf(undone), SESSION))
  })

  test('works on an added session and goes with its done mark too', () => {
    const extra = apply([EXAMPLES['event.add']])
    const { uid } = added(extra)
    const finished = apply([{ ...finish, uid }], extra)
    expect(added(finished)).toMatchObject(record)
    keepsNoRecord(added(apply([{ type: 'event.patch', uid, patch: { done: false } }], finished)))
  })

  test('is read back from the edits file, for generated and added sessions', () => {
    const extra = apply([EXAMPLES['event.add']])
    const edits = apply([finish, { ...finish, uid: added(extra).uid }], extra)
    expect(parseEdits(structuredClone(edits))).toEqual(edits)
  })

  test('refuses a time out of range, a start that is not a time and a pause below zero', () => {
    for (const bad of [{ actual: 4 }, { actual: 1441 }, { began: '2026-11-23 12:04' }, { paused: -1 }]) {
      expect(() => parseChange({ ...finish, ...bad }), JSON.stringify(bad)).toThrow()
    }
  })

  test('an event.patch cannot claim stopwatch time', () => {
    const claims = { measured: true, began: '2026-11-23T12:04', paused: 5 }
    for (const [key, value] of Object.entries(claims)) {
      const patch = { done: true, actual: 60, [key]: value }
      expect(() => parseChange({ type: 'event.patch', uid: SESSION, patch }), key).toThrow(/stopwatch/)
    }
  })

  test('an update from a chat or a tool cannot carry it', () => {
    expect(() => parseUpdate({ changes: [finish] })).toThrow()
  })
})

describe('adding events', () => {
  test('event.add creates an event with its own uid: busy is study, free is personal', () => {
    const busy = added(apply([EXAMPLES['event.add']]))
    expect(busy).toMatchObject({ title: 'Extra', kind: 'study' })
    expect(busy.uid).toMatch(/^custom-.+@learning-curve$/)
    expect(added(apply([{ type: 'event.add', event: session({ availability: 'free' }) }])).kind).toBe('personal')
  })

  test("event.add of a milestone sets the calendar's deadline: all day and free", () => {
    const deadline = parseChange({
      type: 'event.add',
      event: session({
        title: 'Дедлайн: Journey',
        start: '2027-02-16T00:00',
        end: '2027-02-16T00:00',
        kind: 'milestone',
      }),
    })
    const edits = apply([deadline])
    expect(added(edits)).toMatchObject({ kind: 'milestone', allDay: true, availability: 'free' })
    expect(deadlineOf(planOf(edits), 'journey')).toBe('2027-02-16')
    const stored = JSON.stringify(edits)
    expect(deadlineOf(planOf(parseEdits(JSON.parse(stored))), 'journey')).toBe('2027-02-16')
  })

  test('a milestone is one day at midnight and never repeats', () => {
    expect(milestone({ end: '2027-02-17T00:00' })).toThrow(/a milestone starts and ends at 00:00 of its day/)
    expect(milestone({ start: '2027-02-16T10:00', end: '2027-02-16T10:00' })).toThrow(/00:00/)
    expect(milestone({ rrule: 'FREQ=WEEKLY;BYDAY=TU' })).toThrow(/a milestone never repeats/)
  })

  test('event.add refuses a calendar that does not exist', () => {
    expect(() => apply([{ type: 'event.add', event: session({ calendar: 'nope' }) }])).toThrow(/Unknown calendar/)
  })

  test('events.add adds several, reviews.plan adds reviews', () => {
    expect(apply([EXAMPLES['events.add']]).added).toHaveLength(2)
    expect(added(apply([EXAMPLES['reviews.plan']])).kind).toBe('review')
  })

  test('course.add creates the calendar with its sessions and refuses a name that is taken', () => {
    const edits = apply([EXAMPLES['course.add']])
    const calendar = planOf(edits).calendars.find((c) => c.name === 'New course')
    expect(calendar).toBeDefined()
    expect(added(edits).calendar).toBe(calendar?.id)
    expect(() => apply([EXAMPLES['course.add']], edits)).toThrow(/already exists/)
  })

  test('course.add keeps the short name of the course on its calendar', () => {
    const plan = planOf(apply([{ ...EXAMPLES['course.add'], short: 'New' }]))
    expect(plan.calendars.find((c) => c.name === 'New course')?.short).toBe('New')
    expect(parseChange({ ...EXAMPLES['course.add'], short: ' New ' })).toMatchObject({ short: 'New' })
  })

  test('a session course.add marks paced is stored paced, and only true is taken (IN-pace-once)', () => {
    const plan = planOf(apply([{ ...EXAMPLES['course.add'], sessions: [{ ...courseSession, paced: true }] }]))
    expect(plan.events.find((e) => e.title === courseSession.title)?.paced).toBe(true)
    const parsed = parseChange({ ...EXAMPLES['course.add'], sessions: [{ ...courseSession, paced: true }] })
    expect(parsed.type === 'course.add' && parsed.sessions[0]?.paced).toBe(true)
    expect(() => parseChange({ ...EXAMPLES['course.add'], sessions: [{ ...courseSession, paced: 1 }] })).toThrow(
      /paced/,
    )
  })

  test('a course.add session keeps the stated minutes it covers; the schema names them (IN-pace-once)', () => {
    const change: PlanChange = { ...EXAMPLES['course.add'], sessions: [{ ...courseSession, paced: true, stated: 25 }] }
    expect(new Ajv2020({ strict: false }).compile(UPDATE_SCHEMA)({ changes: [change] })).toBe(true)
    const plan = planOf(apply([change]))
    expect(plan.events.find((e) => e.title === courseSession.title)?.stated).toBe(25)
    for (const stated of [0, 2.5, '25', 2000]) {
      expect(() => parseChange({ ...change, sessions: [{ ...courseSession, stated }] })).toThrow(/stated/)
    }
  })

  test('calendar.save takes the course off the titles of its sessions, and off nothing else', () => {
    const course = apply([
      {
        ...EXAMPLES['course.add'],
        sessions: [
          { ...courseSession, title: 'New — Intro (1/2)' },
          { ...courseSession, title: 'Other — Intro (2/2)' },
          { ...courseSession, title: 'New — дедлайн', kind: 'milestone' },
        ],
      },
    ])
    const id = planOf(course).calendars.find((c) => c.name === 'New course')?.id
    const saved = apply([{ type: 'calendar.save', id, name: 'New course', color: '#0A7F5A', short: 'New' }], course)
    expect(saved.added.map((e) => e.title)).toEqual(['Intro (1/2)', 'Other — Intro (2/2)', 'New — дедлайн'])
    expect(planOf(saved).calendars.find((c) => c.id === id)?.short).toBe('New')
  })

  test('calendar.save keeps the short name when it is left out, and clears it when it is empty', () => {
    const named = apply([{ ...EXAMPLES['course.add'], short: 'New' }])
    const id = planOf(named).calendars.find((c) => c.name === 'New course')?.id
    const save = { type: 'calendar.save', id, name: 'Renamed', color: '#0A7F5A' } as const
    expect(planOf(apply([save], named)).calendars.find((c) => c.id === id)).toMatchObject({
      name: 'Renamed',
      short: 'New',
    })
    expect(planOf(apply([{ ...save, short: '' }], named)).calendars.find((c) => c.id === id)?.short).toBeUndefined()
    expect(parseEdits(structuredClone(named)).calendars[id ?? '']?.short).toBe('New')
  })
})

const gymDays = (plan: Plan) =>
  occurrences(plan, parseLocal('2026-11-30T00:00'), parseLocal('2026-12-12T00:00'), new Set())
    .filter((o) => o.title === 'Спортзал')
    .map((o) => `${ymd(o.s)} ${hm(o.s)}`)

describe('repeats', () => {
  test('event.detach moves one repeat and leaves the series', () => {
    const edits = apply([EXAMPLES['event.detach']])
    const plan = planOf(edits)
    expect(find(plan, GYM)).toMatchObject({ skip: ['2026-11-26'], rrule: 'FREQ=WEEKLY;BYDAY=TU,TH' })
    const single = added(edits)
    expect(single).toMatchObject({ title: 'Спортзал', start: '2026-11-26T18:00', end: '2026-11-26T20:00' })
    expect(single.rrule).toBeUndefined()
  })

  test('a repeat moved alone remembers its series and its day, and takes its own title', () => {
    const edits = apply([{ ...EXAMPLES['event.detach'], fields: { title: 'Бассейн' } }])
    expect(added(edits)).toMatchObject({ title: 'Бассейн', series: GYM, seriesDay: '2026-11-26' })
    expect(parseEdits(structuredClone(edits)).added.at(-1)).toMatchObject({ series: GYM })
    expect(() => parseChange({ ...EXAMPLES['event.detach'], fields: { rrule: 'FREQ=WEEKLY;BYDAY=MO' } })).toThrow(
      /fields may carry/,
    )
  })

  test('removing a series takes the repeats moved alone with it', () => {
    const moved = apply([EXAMPLES['event.detach']])
    const plan = planOf(apply([{ type: 'event.remove', uid: GYM }], moved))
    expect(plan.events.filter((e) => e.title === 'Спортзал')).toEqual([])
  })

  test('event.following ends the series and starts a new one with the change', () => {
    const edits = apply([EXAMPLES['event.following']])
    const plan = planOf(edits)
    expect(find(plan, GYM)?.rrule).toBe('FREQ=WEEKLY;BYDAY=TU,TH;UNTIL=20261202T205959Z')
    expect(added(edits)).toMatchObject({
      start: '2026-12-03T18:00',
      rrule: 'FREQ=WEEKLY;BYDAY=TU,TH',
      kind: 'personal',
    })
    expect(gymDays(plan)).toEqual(['2026-12-01 08:30', '2026-12-03 18:00', '2026-12-08 18:00', '2026-12-10 18:00'])
  })

  test('event.following without a patch stops the series, with the repeats moved from then on', () => {
    const moved = apply([
      { ...EXAMPLES['event.detach'], day: '2026-12-08', start: '2026-12-09T18:00', end: '2026-12-09T20:00' },
      { type: 'event.patch', uid: GYM, patch: { skip: ['2026-12-01', '2026-12-08', '2026-12-10'] } },
    ])
    const plan = planOf(apply([{ type: 'event.following', uid: GYM, day: '2026-12-03', patch: null }], moved))
    expect(gymDays(plan)).toEqual([])
    expect(find(plan, GYM)?.skip).toEqual(['2026-12-01'])
  })

  test('an event starts to repeat, a session never does, and a repeat becomes one event that stays', () => {
    const rrule = 'FREQ=WEEKLY;BYDAY=TH'
    const call = { ...session({ title: 'Созвон', start: '2026-12-03T18:00', end: '2026-12-03T19:00' }) }
    const one = apply([{ type: 'event.add', event: { ...call, kind: 'personal' } }])
    const { uid } = added(one)
    const start = (days: string) => apply([{ type: 'event.patch', uid, patch: { rrule: days } }], one)
    expect(() => start('FREQ=WEEKLY;BYDAY=MO')).toThrow(/must start on one of the days/)
    const series = start(rrule)
    expect(find(planOf(series), uid)?.rrule).toBe(rrule)

    const course = apply([{ type: 'event.add', event: call }])
    expect(() => apply([{ type: 'event.patch', uid: added(course).uid, patch: { rrule } }], course)).toThrow(
      /cannot repeat/,
    )

    const moved = apply(
      [{ type: 'event.detach', uid, day: '2026-12-17', start: '2026-12-18T18:00', end: '2026-12-18T19:00' }],
      series,
    )
    const stop = parseChange({ type: 'event.following', uid, day: '2026-12-10', patch: { rrule: null } })
    const calls = planOf(parseEdits(structuredClone(apply([stop], moved)))).events.filter((e) => e.title === 'Созвон')
    expect(calls.map((e) => [e.start, e.rrule])).toEqual([
      ['2026-12-03T18:00', `${rrule};UNTIL=20261209T205959Z`],
      ['2026-12-10T18:00', undefined],
    ])

    const gym = find(planOf(apply([{ type: 'event.patch', uid: GYM, patch: { rrule: null } }])), GYM)
    expect(gym).toMatchObject({ start: find(base, GYM)?.start, kind: 'personal' })
    expect(gym?.rrule).toBeUndefined()
  })

  test('event.following on the first repeat changes the whole series', () => {
    const first = find(base, GYM)?.start.slice(0, 10) ?? ''
    const edits = apply([{ type: 'event.following', uid: GYM, day: first, patch: { title: 'Зал' } }])
    expect(edits.added).toEqual([])
    expect(find(planOf(edits), GYM)).toMatchObject({ title: 'Зал', rrule: 'FREQ=WEEKLY;BYDAY=TU,TH' })
  })

  test('event.following leaves a counted series the repeats it has not used', () => {
    const counted = apply([{ type: 'event.patch', uid: GYM, patch: { rrule: 'FREQ=WEEKLY;BYDAY=TU,TH;COUNT=6' } }])
    const first = find(base, GYM)?.start.slice(0, 10) ?? ''
    const day = addDays(first, 7)
    const edits = apply([{ type: 'event.following', uid: GYM, day, patch: { title: 'Зал' } }], counted)
    expect(added(edits).rrule).toBe('FREQ=WEEKLY;BYDAY=TU,TH;COUNT=4')
  })

  test('event.following moved to an earlier day of the week has each day once, and a counted series all its repeats', () => {
    const rrule = 'FREQ=WEEKLY;BYDAY=MO,WE,FR'
    const three = apply([
      { type: 'event.patch', uid: GYM, patch: { start: '2026-11-30T08:30', end: '2026-11-30T10:30', rrule } },
    ])
    const move = (start: string, days: string): PlanChange => ({
      type: 'event.following',
      uid: GYM,
      day: '2026-12-04',
      patch: { start: `${start}T18:00`, end: `${start}T20:00`, rrule: `FREQ=WEEKLY;BYDAY=${days};COUNT=4` },
    })
    expect(gymDays(planOf(apply([move('2026-12-01', 'MO,TU,WE')], three)))).toEqual([
      '2026-11-30 08:30',
      '2026-12-01 18:00',
      '2026-12-02 08:30',
      '2026-12-07 18:00',
      '2026-12-08 18:00',
      '2026-12-09 18:00',
    ])
    expect(gymDays(planOf(apply([move('2026-12-02', 'MO,WE')], three))).slice(0, 3)).toEqual([
      '2026-11-30 08:30',
      '2026-12-02 18:00',
      '2026-12-07 18:00',
    ])
  })

  test('event.following refuses a day the series has no repeat on, and fields a series does not have', () => {
    expect(() => apply([{ ...EXAMPLES['event.following'], day: '2026-12-04' }])).toThrow(/no repeat on/)
    expect(() => parseChange({ ...EXAMPLES['event.following'], patch: { done: true } })).toThrow(/patch may carry/)
  })

  test('event.detach refuses an event that does not repeat', () => {
    expect(() => apply([{ ...EXAMPLES['event.detach'], uid: SESSION }])).toThrow(/repeating/)
  })
})

describe('trash', () => {
  test('a removed event leaves the plan and comes back on restore', () => {
    const removed = apply([EXAMPLES['event.remove']])
    expect(find(planOf(removed), SESSION)).toBeUndefined()
    expect(trashOf(base, removed, NOW).events.map((t) => t.event.uid)).toEqual([SESSION])
    expect(find(planOf(apply([{ type: 'trash.restore', events: [SESSION] }], removed)), SESSION)).toBeDefined()
  })

  test('calendar.clear empties the calendar and keeps it; calendar.remove takes both', () => {
    const cleared = planOf(apply([EXAMPLES['calendar.clear']]))
    expect(cleared.calendars.some((c) => c.id === 'journey')).toBe(true)
    expect(cleared.events.some((e) => e.calendar === 'journey')).toBe(false)
    const removed = planOf(apply([EXAMPLES['calendar.remove']]))
    expect(removed.calendars.some((c) => c.id === 'journey')).toBe(false)
    expect(removed.events.some((e) => e.calendar === 'journey')).toBe(false)
  })

  test('trash.empty removes for good: a restore no longer brings it back', () => {
    const emptied = apply([EXAMPLES['event.remove'], EXAMPLES['trash.empty'], EXAMPLES['trash.restore']])
    expect(find(planOf(emptied), SESSION)).toBeUndefined()
    expect(trashOf(base, emptied, NOW).events).toEqual([])
  })

  test('trash.empty with lists removes only those', () => {
    const removed = apply([EXAMPLES['event.remove'], { type: 'event.remove', uid: NEXT }])
    const emptied = apply([{ type: 'trash.empty', events: [SESSION] }], removed)
    expect(trashOf(base, emptied, NOW).events.map((t) => t.event.uid)).toEqual([NEXT])
    const restored = planOf(apply([EXAMPLES['trash.restore']], emptied))
    expect(find(restored, SESSION)).toBeUndefined()
    expect(find(restored, NEXT)).toBeDefined()
  })

  test('a listed calendar goes with its events', () => {
    const removed = apply([EXAMPLES['calendar.remove'], EXAMPLES['event.remove']])
    const emptied = planOf(apply([{ type: 'trash.empty', calendars: ['journey'] }, EXAMPLES['trash.restore']], removed))
    expect(emptied.calendars.some((c) => c.id === 'journey')).toBe(false)
    expect(emptied.events.some((e) => e.calendar === 'journey')).toBe(false)
    expect(find(emptied, SESSION)).toBeDefined()
  })

  test('a listed added calendar goes with its events and labels', () => {
    const course = apply([{ ...EXAMPLES['course.add'], labels: ['Partners'] }])
    const [id = ''] = Object.keys(course.calendars)
    expect(course.added.some((e) => e.calendar === id)).toBe(true)
    const removed = apply([{ type: 'calendar.remove', id }, EXAMPLES['event.remove']], course)
    const emptied = apply([{ type: 'trash.empty', calendars: [id] }], removed)
    expect(trashOf(base, emptied, NOW).events.map((t) => t.event.uid)).toEqual([SESSION])
    expect(emptied.calendars[id]).toBeUndefined()
    expect(emptied.labels).toBeUndefined()
    expect(emptied.added.some((e) => e.calendar === id)).toBe(false)
  })

  test('unknown and already deleted ids are ignored', () => {
    const removed = apply([EXAMPLES['event.remove'], { type: 'event.remove', uid: NEXT }])
    const once = apply([{ type: 'trash.empty', events: [SESSION] }], removed)
    expect(trashOf(base, once, NOW).events).toHaveLength(1)
    expect(apply([{ type: 'trash.empty', events: [SESSION, 'nope'], calendars: ['nope'] }], once)).toEqual(once)
  })

  test('parseChange reads the lists of trash.empty and refuses anything else', () => {
    expect(parseChange({ type: 'trash.empty', events: ['a'], calendars: [] })).toEqual({
      type: 'trash.empty',
      events: ['a'],
      calendars: [],
    })
    expect(() => parseChange({ type: 'trash.empty', events: 'a' })).toThrow('events must be a list of ids')
  })

  test(`the trash keeps a removed event for ${TRASH_DAYS} days`, () => {
    const removed = apply([EXAMPLES['event.remove']])
    expect(trashOf(base, removed, NOW + (TRASH_DAYS - 1) * 86_400_000).events).toHaveLength(1)
    expect(trashOf(base, removed, NOW + (TRASH_DAYS + 1) * 86_400_000).events).toHaveLength(0)
  })
})

const ids = (plan: Plan) => plan.calendars.map((c) => c.id)

describe('calendar order and visibility', () => {
  const natural = ids(base)

  test('calendars.order puts the calendars named first and keeps the others after them, in their own order', () => {
    expect(ids(planOf(apply([EXAMPLES['calendars.order']])))).toEqual([
      'personal',
      'certs',
      ...natural.filter((id) => id !== 'personal' && id !== 'certs'),
    ])
  })

  test('the natural order again is no edit at all', () => {
    const edits = apply([EXAMPLES['calendars.order'], { type: 'calendars.order', ids: natural }])
    expect(edits.order).toBeUndefined()
  })

  test('calendars.order refuses a calendar that is not in the plan, and a calendar named twice', () => {
    expect(() => apply([{ type: 'calendars.order', ids: ['certs', 'nope'] }])).toThrow(/nope/)
    expect(() => parseChange({ type: 'calendars.order', ids: ['certs', 'certs'] })).toThrow(/each once/)
  })

  test('a hidden calendar keeps its events in the plan; showing it again leaves no edit', () => {
    const hidden = apply([EXAMPLES['calendar.hide']])
    const plan = planOf(hidden)
    expect(plan.calendars.find((c) => c.id === 'journey')?.hidden).toBe(true)
    expect(plan.events.some((e) => e.calendar === 'journey')).toBe(true)
    expect(apply([{ type: 'calendar.hide', id: 'journey', hidden: false }], hidden).hidden).toBeUndefined()
  })

  test('every course calendar may be hidden, and «Личное» stays shown', () => {
    const courses = natural.filter((id) => id !== 'personal')
    const all = courses.map((id): PlanChange => ({ type: 'calendar.hide', id, hidden: true }))
    expect(shownPlan(planOf(apply(all))).calendars.map((c) => c.id)).toEqual(['personal'])
  })

  test('the order and the hidden calendars survive a trip through the edits file', () => {
    const edits = apply([EXAMPLES['calendars.order'], EXAMPLES['calendar.hide']])
    const stored = JSON.stringify(edits)
    expect(parseEdits(JSON.parse(stored))).toEqual(edits)
  })

  test('shownPlan leaves out a hidden calendar and its events, and nothing else', () => {
    const plan = planOf(apply([EXAMPLES['calendar.hide']]))
    const shown = shownPlan(plan)
    expect(ids(shown)).toEqual(natural.filter((id) => id !== 'journey'))
    expect(shown.events).toEqual(plan.events.filter((e) => e.calendar !== 'journey'))
    expect(shownPlan(base)).toBe(base)
  })
})

const labelsOf = (edits: PlanEdits, id: string) => planOf(edits).calendars.find((c) => c.id === id)?.labels
const tag = (id: string, labels: string[]): PlanChange => ({ type: 'calendar.labels', id, labels })

describe('labels', () => {
  test('a label is kept trimmed, once per calendar whatever its case, and the first spelling wins', () => {
    expect(
      parseChange({ type: 'calendar.labels', id: 'journey', labels: ['  Google   Skills ', 'google skills', 7] }),
    ).toEqual(tag('journey', ['Google Skills']))
    expect(() => parseChange({ type: 'calendar.labels', id: 'journey', labels: 'Partners' })).toThrow(/labels/)
  })

  test('calendar.labels gives the whole list; an empty one takes every label off and leaves no edit', () => {
    const tagged = apply([EXAMPLES['calendar.labels']])
    expect(labelsOf(tagged, 'journey')).toEqual(['Partners', 'Certification'])
    expect(labelsOf(tagged, 'certs')).toBeUndefined()
    expect(apply([tag('journey', [])], tagged).labels).toBeUndefined()
    expect(() => apply([tag('nope', ['Partners'])])).toThrow('Unknown calendar "nope"')
  })

  test('label.rename renames the label on every calendar, merging it into one the calendar already has', () => {
    const tagged = apply([tag('journey', ['Partners', 'Google']), tag('certs', ['partners'])])
    const renamed = apply([{ type: 'label.rename', from: 'PARTNERS', to: 'Google' }], tagged)
    expect(labelsOf(renamed, 'journey')).toEqual(['Google'])
    expect(labelsOf(renamed, 'certs')).toEqual(['Google'])
  })

  test('label.rename to null takes the label off every calendar; an unknown label is refused', () => {
    const tagged = apply([tag('journey', ['Partners']), tag('certs', ['Partners', 'Exam'])])
    const removed = apply([{ type: 'label.rename', from: 'partners', to: null }], tagged)
    expect(removed.labels).toEqual({ certs: ['Exam'] })
    expect(() => apply([{ type: 'label.rename', from: 'Nope', to: null }], tagged)).toThrow('Unknown label "Nope"')
  })

  test('course.add gives the new calendar its labels', () => {
    const edits = apply([{ ...EXAMPLES['course.add'], labels: ['Partners'] }])
    const [id] = Object.keys(edits.calendars)
    expect(labelsOf(edits, id ?? '')).toEqual(['Partners'])
  })

  test('labels survive a trip through the edits file', () => {
    const edits = apply([EXAMPLES['calendar.labels']])
    const stored = JSON.stringify(edits)
    expect(parseEdits(JSON.parse(stored))).toEqual(edits)
  })

  test('a calendar purged from the trash takes its labels with it', () => {
    const course = apply([{ ...EXAMPLES['course.add'], labels: ['Partners'] }])
    const [id = ''] = Object.keys(course.calendars)
    const removed = apply([{ type: 'calendar.remove', id }], course)
    expect(removed.labels).toEqual({ [id]: ['Partners'] })
    expect(purgeTrash(base, removed, NOW + (TRASH_DAYS + 1) * 86_400_000).labels).toBeUndefined()
  })

  test('label.hide hides every calendar with the label as one step, and shows them again', () => {
    const tagged = apply([tag('journey', ['Partners']), tag('certs', ['partners'])])
    const hidden = apply([EXAMPLES['label.hide']], tagged)
    expect(hidden.hidden?.toSorted()).toEqual(['certs', 'journey'])
    expect(apply([{ ...EXAMPLES['label.hide'], hidden: false }], hidden).hidden).toBeUndefined()
    expect(() => apply([{ type: 'label.hide', label: 'Nope', hidden: true }], tagged)).toThrow('Unknown label "Nope"')
  })

  test('label.hide keeps «Личное» shown', () => {
    const all = ids(base).map((id) => tag(id, ['Everything']))
    const hidden = apply([...all, { type: 'label.hide', label: 'Everything', hidden: true }])
    expect(shownPlan(planOf(hidden)).calendars.map((c) => c.id)).toEqual(['personal'])
  })

  test('groupByLabel puts an item under each label of its calendar, then the ones without', () => {
    const items = [
      { id: 'a', labels: ['Partners', 'Exam'] },
      { id: 'b', labels: ['partners'] },
      { id: 'c', labels: [] },
    ]
    const groups = groupByLabel(items, (item) => item)
    expect(groups.map((g) => [g.label, g.items.map((item) => item.id)])).toEqual([
      ['Partners', ['a', 'b']],
      ['Exam', ['a']],
      [null, ['c']],
    ])
    expect(countsTwice(groups)).toBe(true)
    const plain: { id: string; labels?: string[] } = { id: 'd' }
    expect(groupByLabel([plain], (item) => item)).toEqual([{ label: null, items: [plain] }])
    expect(countsTwice(groupByLabel(items.slice(1), (item) => item))).toBe(false)
  })

  test('planLabels lists each label once, in the order of the first calendar carrying it', () => {
    const plan = planOf(apply([tag('certs', ['Exam', 'Partners']), tag('journey', ['partners', 'Own'])]))
    const firsts = plan.calendars.map((c) => c.id)
    expect(firsts.indexOf('certs')).toBeLessThan(firsts.indexOf('journey'))
    expect(planLabels(plan)).toEqual([
      { name: 'Exam', calendars: ['certs'] },
      { name: 'Partners', calendars: ['certs', 'journey'] },
      { name: 'Own', calendars: ['journey'] },
    ])
  })
})

const finishOf = (edits: PlanEdits, id: string) => planOf(edits).calendars.find((c) => c.id === id)?.finish
const finish = (id: string, day: string | null): PlanChange => ({ type: 'calendar.finish', id, day })
/** The calendar the last `course.add` created */
const newCourse = (edits: PlanEdits) => Object.keys(edits.calendars).at(-1) ?? ''

describe('planned finish', () => {
  test('a course added with its sessions gets the session day of its last session as its planned finish, unless the change names a day', () => {
    const sessions = [
      { ...courseSession, title: 'Intro (2/2)', start: '2026-12-10T23:30', end: '2026-12-11T00:30' },
      { ...courseSession, title: 'Intro (1/2)', start: '2026-12-08T20:00', end: '2026-12-08T21:00' },
      {
        ...courseSession,
        title: 'Дедлайн: New course',
        start: '2027-01-20T00:00',
        end: '2027-01-20T00:00',
        availability: 'free' as const,
        kind: 'milestone' as const,
      },
    ]
    const own = apply([{ ...EXAMPLES['course.add'], sessions }])
    expect(finishOf(own, newCourse(own))).toBe('2026-12-10')
    const named = apply([{ ...EXAMPLES['course.add'], sessions, finish: '2027-01-15' }])
    expect(finishOf(named, newCourse(named))).toBe('2027-01-15')
    expect(parseChange({ ...EXAMPLES['course.add'], finish: '2027-01-15' })).toMatchObject({ finish: '2027-01-15' })
    expect(() => parseChange({ ...EXAMPLES['course.add'], finish: '2027-02-30' })).toThrow(/finish/)
  })

  test('a re-balance never moves or splits a session done or skipped since it was worked out', () => {
    const slot = { start: '2026-12-29T20:00', end: '2026-12-29T21:00' }
    const moved: PlanChange = { type: 'events.move', moves: [{ uid: SESSION, ...slot }], reason: 'rebalance' }
    const halves = splitInHalves(
      itemAt(
        base.events.filter((e) => e.uid === SESSION),
        0,
      ),
    )
    if (!halves) throw new Error('the session cannot be split')
    const split: PlanChange = { type: 'events.move', moves: [], reason: 'rebalance', splits: [halves] }
    const done = apply([{ type: 'event.patch', uid: SESSION, patch: { done: true } }])
    const skipped = apply([{ type: 'event.patch', uid: SESSION, patch: { done: true, skipped: true } }])
    for (const edits of [done, skipped]) {
      expect(() => apply([moved], edits)).toThrow(/done/)
      expect(() => apply([split], edits)).toThrow(/done/)
    }
    // A move asked by name is the person's own: it may still move a done session.
    const byHand: PlanChange = { type: 'events.move', moves: [{ uid: SESSION, ...slot }] }
    expect(find(planOf(apply([byHand], done)), SESSION)?.start).toBe(slot.start)
    expect(find(planOf(apply([moved])), SESSION)?.start).toBe(slot.start)
  })

  test('moving, re-balancing or shifting sessions never changes a planned finish', () => {
    const course = apply([EXAMPLES['course.add']])
    const id = newCourse(course)
    const uid = added(course).uid
    const replans: PlanChange[] = [
      { type: 'event.patch', uid, patch: { start: '2026-12-17T20:00', end: '2026-12-17T21:00' } },
      { type: 'events.move', moves: [{ uid, start: '2026-12-22T20:00', end: '2026-12-22T21:00' }] },
      {
        type: 'events.move',
        moves: [{ uid, start: '2026-12-29T20:00', end: '2026-12-29T21:00' }],
        reason: 'rebalance',
        calendar: id,
      },
      { type: 'events.shift', calendars: [id], from: '2026-11-23', days: 7, deadlines: true },
    ]
    for (const change of replans) expect(finishOf(apply([change], course), id)).toBe('2026-12-03')
    expect(apply(replans, course).finishes).toEqual(course.finishes)

    const set = apply([finish('certs', '2026-12-20')])
    const shifted = apply(
      [{ type: 'events.shift', calendars: ['certs'], from: '2026-11-23', days: 3, deadlines: true }],
      set,
    )
    expect(finishOf(shifted, 'certs')).toBe('2026-12-20')
  })

  test('calendar.finish sets and changes the planned finish, and null clears it without leaving an edit', () => {
    const set = apply([EXAMPLES['calendar.finish']])
    expect(finishOf(set, 'journey')).toBe('2027-03-01')
    expect(finishOf(set, 'certs')).toBeUndefined()
    const changed = apply([finish('journey', '2027-04-15')], set)
    expect(finishOf(changed, 'journey')).toBe('2027-04-15')
    expect(changed.finishes).toEqual({ journey: '2027-04-15' })
    const cleared = apply([finish('journey', null)], changed)
    expect(finishOf(cleared, 'journey')).toBeUndefined()
    expect(cleared.finishes).toBeUndefined()
  })

  test('calendar.finish refuses a calendar that is not in the plan, or one in the trash', () => {
    expect(() => apply([finish('nope', '2027-03-01')])).toThrow('Unknown calendar "nope"')
    expect(() => apply([EXAMPLES['calendar.remove'], EXAMPLES['calendar.finish']])).toThrow(
      'Unknown calendar "journey"',
    )
  })

  test('calendar.finish takes a real day as YYYY-MM-DD, or null, and nothing else', () => {
    expect(parseChange({ type: 'calendar.finish', id: 'journey', day: null })).toEqual(finish('journey', null))
    for (const day of ['2027-02-30', '2027-3-01', '2027-03-01T00:00', 20270301, '', undefined]) {
      expect(() => parseChange({ type: 'calendar.finish', id: 'journey', day }), String(day)).toThrow(/day/)
    }
    expect(() => parseChange({ type: 'calendar.finish', day: '2027-03-01' })).toThrow('id is required')
  })

  test('the planned finish survives a trip through the edits file, and a day that is not real is dropped', () => {
    const edits = apply([EXAMPLES['calendar.finish']])
    const stored = JSON.stringify(edits)
    expect(parseEdits(JSON.parse(stored))).toEqual(edits)
    expect(parseEdits({ finishes: { journey: '2027-02-30', certs: 7 } }).finishes).toBeUndefined()
  })

  test('a calendar purged from the trash takes its planned finish with it', () => {
    const course = apply([EXAMPLES['course.add']])
    const id = newCourse(course)
    const removed = apply([{ type: 'calendar.remove', id }], course)
    expect(removed.finishes).toEqual({ [id]: '2026-12-03' })
    expect(purgeTrash(base, removed, NOW + (TRASH_DAYS + 1) * 86_400_000).finishes).toBeUndefined()
  })
})

const skip = (uid: string): PlanChange => ({ type: 'event.patch', uid, patch: { done: true, skipped: true } })
/** A session of a two-session module that ended before `NOW` */
const probe = (n: number) =>
  session({ title: `Probe — Probe module (${n}/2)`, start: `2026-11-2${n}T10:00`, end: `2026-11-2${n}T11:00` })
const offered = (edits: PlanEdits) => reviewOffers(planOf(edits), NOW).some((offer) => offer.title.includes('Probe'))

describe('skipped', () => {
  test('a skipped session is no open work, and every count of success takes it as missed', () => {
    const plan = planOf(apply([skip(SESSION), { type: 'events.done', uids: [NEXT], done: true }]))
    const skipped = find(plan, SESSION)
    expect(skipped).toMatchObject({ done: true, skipped: true })
    // Done with, so the planner does not ask for the time it took.
    expect(skipped && doneWithoutTime(skipped)).toBe(false)
    const certs = courseProgress(plan).find((c) => c.calendar.id === 'certs')
    expect(certs).toMatchObject({ doneSessions: 1, skippedSessions: 1 })
    const monday = parseLocal('2026-11-23T00:00')
    const review = weekReview(plan, monday, NOW)
    expect(review.skipped).toBe(1)
    expect(review.missed).toBeGreaterThanOrEqual(1)
    expect(planStats(plan, NOW).doneSessions).toBe(1)
  })

  test('marking it not done brings it back as open work and drops the skipped mark', () => {
    const edits = apply([skip(SESSION), { type: 'event.patch', uid: SESSION, patch: { done: false } }])
    expect(edits.events[SESSION]).toBeUndefined()
    expect(find(planOf(edits), SESSION)?.skipped).toBeUndefined()
  })

  test('skipped survives the edits file, and an added session keeps it too', () => {
    const edits = apply([EXAMPLES['event.add']])
    const { uid } = added(edits)
    const both = apply([skip(SESSION), skip(uid)], edits)
    const stored = JSON.stringify(both)
    const again = parseEdits(JSON.parse(stored))
    expect(again).toEqual(both)
    expect(find(planOf(again), uid)).toMatchObject({ done: true, skipped: true })
  })

  test('skipping drops the time logged for the session', () => {
    const edits = apply([
      { type: 'events.done', uids: [SESSION], done: true, actual: { [SESSION]: 45 } },
      skip(SESSION),
    ])
    expect(find(planOf(edits), SESSION)?.actual).toBeUndefined()
  })

  test('a module that was only skipped offers no reviews; one session done is enough', () => {
    const one = apply([{ type: 'event.add', event: probe(1) }])
    const first = added(one).uid
    const both = apply([{ type: 'event.add', event: probe(2) }], one)
    const second = added(both).uid
    expect(offered(apply([skip(first), skip(second)], both))).toBe(false)
    expect(offered(apply([skip(first), { type: 'events.done', uids: [second], done: true }], both))).toBe(true)
  })
})

/** The same time eight days on: past the end of the week */
const later = (t: string) => toLocalString(parseLocal(t) + 8 * DAY)
const REVIEW: PlanChange = { type: 'week.review', week: '2026-11-23', note: '  Two modules done, one missed ' }
const notesOf = (edits: PlanEdits) => planOf(edits).weekNotes ?? []

describe('week review', () => {
  test("keeps the note with the week's numbers as they are now, and saving again replaces it", () => {
    const done = apply([{ type: 'events.done', uids: [SESSION], done: true }])
    const once = apply([REVIEW], done)
    const [note] = notesOf(once)
    expect(notesOf(once)).toHaveLength(1)
    expect(note).toMatchObject({ week: '2026-11-23', note: 'Two modules done, one missed', missed: 0, skipped: 0 })
    expect(note?.done).toBeGreaterThan(0)
    expect(note?.planned).toBeGreaterThanOrEqual(note?.done ?? 0)
    const again = apply([{ type: 'week.review', week: '2026-11-23', note: 'Better' }], once)
    expect(notesOf(again).map((n) => n.note)).toEqual(['Better'])
  })

  test('the weeks stay in date order and survive the edits file', () => {
    const edits = apply([{ type: 'week.review', week: '2026-11-30', note: 'Later' }, REVIEW])
    expect(notesOf(edits).map((n) => n.week)).toEqual(['2026-11-23', '2026-11-30'])
    const stored = JSON.stringify(edits)
    expect(parseEdits(JSON.parse(stored))).toEqual(edits)
  })

  test('a reviewed week keeps the numbers of its review: a missed session moved on later stays missed there', () => {
    const sunday = Date.parse('2026-11-29T18:00:00Z')
    const missed = find(base, SESSION)
    const move: PlanChange = {
      type: 'event.patch',
      uid: SESSION,
      patch: { start: later(missed?.start ?? ''), end: later(missed?.end ?? '') },
    }
    const firstWeek = (edits: PlanEdits) => weekOutcomes(planOf(edits), toMinsk(sunday)).at(0)
    const kept = firstWeek(apply([REVIEW, move], emptyEdits(), sunday))
    const live = firstWeek(apply([move], emptyEdits(), sunday))
    expect(kept).toMatchObject({ monday: parseLocal('2026-11-23T00:00'), note: 'Two modules done, one missed' })
    expect(live).toMatchObject({ monday: parseLocal('2026-11-23T00:00'), note: null })
    expect(kept?.missed).toBe((live?.missed ?? 0) + 1)
  })

  test('a week is named by its Monday, and an update cannot carry a review: it stays with the person', () => {
    expect(() => parseChange({ type: 'week.review', week: '2026-11-24', note: '' })).toThrow(/Monday/)
    expect(() => parseUpdate({ changes: [REVIEW] })).toThrow()
  })
})

const off = (entry: object): PlanChange => ({ type: 'day.save', entry: { kind: 'off', from: '2026-12-14', ...entry } })
const pauseOf = (id: string, from = '2026-12-14'): PlanChange => ({
  type: 'calendar.pause',
  id,
  pauses: [{ from, to: from }],
})

describe('days set apart', () => {
  const [holiday] = base.meta.holidays
  if (!holiday) throw new Error('The fixture plan has no holiday')

  test("a day off for every calendar joins the days without study, beside the plan's own", () => {
    const plan = planOf(apply([off({ to: '2026-12-16', name: 'Trip' })]))
    expect(plan.meta.holidays).toEqual([...base.meta.holidays, '2026-12-14', '2026-12-15', '2026-12-16'].toSorted())
    expect(plan.meta.days?.find((entry) => entry.name === 'Trip')).toMatchObject({ kind: 'off', to: '2026-12-16' })
    expect(blockedDays(plan).has('2026-12-15')).toBe(true)
  })

  test('a label on a day never keeps study off it', () => {
    const plan = planOf(apply([off({ kind: 'note', name: 'Payday' })]))
    expect(plan.meta.holidays).toEqual(base.meta.holidays)
    expect(blockedDays(plan).has('2026-12-14')).toBe(false)
  })

  test('a pause of one calendar keeps that calendar alone off the day', () => {
    const plan = planOf(apply([pauseOf('certs')]))
    expect(plan.meta.holidays).toEqual(base.meta.holidays)
    expect(blockedDays(plan).has('2026-12-14')).toBe(false)
    expect(blockedDays(plan, 'certs').has('2026-12-14')).toBe(true)
    expect(blockedDays(plan, 'hfllm').has('2026-12-14')).toBe(false)
    expect(() => apply([pauseOf('nowhere')])).toThrow(/Unknown course/)
  })

  test('a free slot for a paused course skips its day, and another course may still take it', () => {
    const plan = planOf(apply([pauseOf('certs', '2026-12-15')]))
    const from = parseLocal('2026-12-15T00:00')
    const slot = (calendar: string) => nextFreeSlot(plan, { from, length: HOUR, calendar, days: 3 })
    expect(ymd(slot('hfllm')?.s ?? 0)).toBe('2026-12-15')
    expect(ymd(slot('certs')?.s ?? 0)).not.toBe('2026-12-15')
  })

  test('saving under an id changes that entry, and removing it leaves the plan as it was', () => {
    const set = apply([off({ id: 'day-a' }), off({ id: 'day-a', from: '2026-12-15', kind: 'sick' })])
    expect(planOf(set).meta.days?.filter((entry) => entry.id === 'day-a')).toEqual([
      { id: 'day-a', kind: 'sick', from: '2026-12-15' },
    ])
    const back = apply([{ type: 'day.remove', id: 'day-a' }], set)
    expect(back.days).toBeUndefined()
    expect(planOf(back).meta).toEqual(base.meta)
    expect(() => apply([{ type: 'day.remove', id: 'day-a' }])).toThrow(/Unknown day/)
  })

  test("a holiday of the plan's own can be taken away, and stays away when the edits are read again", () => {
    const edits = apply([{ type: 'day.remove', id: `holiday-${holiday}` }])
    expect(planOf(edits).meta.holidays).not.toContain(holiday)
    expect(planOf(parseEdits(structuredClone(edits))).meta.holidays).not.toContain(holiday)
  })

  test('an entry that ends before it starts, or runs past a year, is refused', () => {
    expect(() => parseChange(off({ to: '2026-12-01' }))).toThrow(/entry/)
    expect(() => parseChange(off({ to: '2028-12-14' }))).toThrow(/entry/)
    expect(() => parseChange(off({ from: '2026-02-30' }))).toThrow(/entry/)
    expect(parseChange(off({ to: '2026-12-14', name: '  ' }))).toEqual(off({}))
  })

  test('a session moved onto a day its calendar is paused on is warned about', () => {
    const moved = firstSessionOf('certs')
    if (!moved) throw new Error('No session')
    const paused = planOf(apply([pauseOf('certs')]))
    const move: PlanChange = {
      type: 'event.patch',
      uid: moved.uid,
      patch: { start: '2026-12-14T19:00', end: '2026-12-14T20:00' },
    }
    expect(previewUpdate(paused, [move], NOW).warnings.map((w) => w.rule)).toContain('holiday')
  })
})

const open = (plan: Plan, calendar: string) =>
  plan.events
    .filter((e) => e.calendar === calendar && isSession(e) && !e.done && !e.rrule && e.kind !== 'review')
    .toSorted((a, b) => a.start.localeCompare(b.start))

describe('events.slide', () => {
  const day = slid.start.slice(0, 10)
  const before = planOf(apply([SLIDE_DAY]))
  const after = planOf(apply([SLIDE_DAY, { type: 'events.slide', from: day, calendars: ['certs'] }]))

  test('no open session of the course stays on the day off, and their order is kept', () => {
    expect(open(before, 'certs').some((e) => e.start.startsWith(day))).toBe(true)
    expect(open(after, 'certs').some((e) => e.start.startsWith(day))).toBe(false)
    expect(open(after, 'certs').map((e) => e.uid)).toEqual(open(before, 'certs').map((e) => e.uid))
  })

  test('each session takes the slot of the one after it, and the last goes past the old end', () => {
    const was = open(before, 'certs').filter((e) => e.start >= day)
    const now = open(after, 'certs').filter((e) => e.start >= day)
    const freed = was.filter((e) => !e.start.startsWith(day)).map((e) => e.start)
    expect(now.slice(0, freed.length).map((e) => e.start)).toEqual(freed)
    expect(itemAt(now, now.length - 1).start > itemAt(was, was.length - 1).start).toBe(true)
    for (const [i, e] of now.entries()) {
      expect(parseLocal(e.end) - parseLocal(e.start)).toBe(
        parseLocal(itemAt(was, i).end) - parseLocal(itemAt(was, i).start),
      )
    }
  })

  test('sessions before the day, other calendars and everything done stay where they were', () => {
    const moved = after.events.filter((e) => find(before, e.uid)?.start !== e.start)
    expect(moved.length).toBeGreaterThan(0)
    expect(moved.every((e) => e.calendar === 'certs' && !e.done && e.start >= day)).toBe(true)
  })

  test('saving the day alone warns of each open session left on it, and sliding them clears the warning', () => {
    const left = previewUpdate(base, [SLIDE_DAY], NOW).warnings.filter((w) => w.rule === 'holiday')
    expect(left.map((w) => w.event.uid)).toEqual(
      open(before, 'certs')
        .filter((e) => e.start.startsWith(day))
        .map((e) => e.uid),
    )
    const slidden = previewUpdate(base, [SLIDE_DAY, { type: 'events.slide', from: day, calendars: ['certs'] }], NOW)
    expect(slidden.warnings.filter((w) => w.rule === 'holiday')).toEqual([])
  })

  test('a day saved with its slide is one change that does both, and is not refused when nothing is under it', () => {
    const together = planOf(apply([{ ...SLIDE_DAY, slide: true }]))
    expect(open(together, 'certs').map((e) => [e.uid, e.start])).toEqual(
      open(after, 'certs').map((e) => [e.uid, e.start]),
    )
    const empty: PlanChange = { type: 'day.save', entry: { kind: 'off', from: '2026-11-22' }, slide: true }
    expect(parseChange(structuredClone(empty))).toEqual(empty)
    expect(() => apply([empty])).not.toThrow()
  })

  test('nothing to slide is refused, so a slide never stores an empty step', () => {
    expect(() => apply([{ type: 'events.slide', from: day, calendars: ['certs'] }])).toThrow(/No session/)
  })
})

describe('a new day off and what happens to the sessions on it, as one change', () => {
  const day = slid.start.slice(0, 10)
  const entry: DayDraft = { kind: 'off', from: day }
  const week = addDays(day, 7)
  const moves = [{ uid: slid.uid, start: `${week}T19:00`, end: toLocalString(parseLocal(`${week}T19:00`) + HOUR) }]
  const busyDay = session({
    calendar: 'personal',
    title: 'Busy',
    start: `${day}T00:00`,
    end: `${addDays(day, 1)}T00:00`,
  })
  const wholeBusy: NewEvent = { ...busyDay, allDay: true }

  test('the days and the moves a re-balance worked out on them are stored together, as one step', () => {
    const change: PlanChange = { type: 'day.save', entry, moves }
    const history = recordChange(emptyHistory(), base, change, apply([change]), undefined, NOW)
    expect(history.steps).toHaveLength(1)
    const after = planOf(apply([change]))
    expect(after.meta.holidays).toContain(day)
    expect(find(after, slid.uid)).toMatchObject({ start: moves[0]?.start, end: moves[0]?.end })
    expect(parseChange(structuredClone(change))).toEqual(change)
  })

  test("the days carry the re-balance's sittings too, each split as event.split splits it, in the same step", () => {
    const half = length(slid) / 2
    const at = (from: string) => ({ start: from, end: toLocalString(parseLocal(from) + half) })
    const splits = [{ uid: slid.uid, parts: [at(`${week}T19:00`), at(`${week}T20:00`)] }]
    const change: PlanChange = { type: 'day.save', entry, splits }
    const history = recordChange(emptyHistory(), base, change, apply([change]), undefined, NOW)
    expect(history.steps).toHaveLength(1)
    const after = planOf(apply([change]))
    expect(find(after, slid.uid)).toMatchObject(at(`${week}T19:00`))
    expect(after.events.filter((e) => e.from === slid.uid).map((e) => e.start)).toEqual([`${week}T20:00`])
    const busy: PlanChange = { type: 'event.add', event: wholeBusy, splits }
    expect(find(planOf(apply([busy])), slid.uid)?.start).toBe(`${week}T19:00`)
    for (const carried of [change, busy]) expect(parseChange(structuredClone(carried))).toEqual(carried)

    const onDayOff = [{ uid: slid.uid, parts: [at(`${day}T19:00`), at(`${week}T20:00`)] }]
    expect(() => apply([{ type: 'day.save', entry, splits: onDayOff }])).toThrow(/without study/)
    expect(() => apply([{ type: 'day.save', entry, moves, splits }])).toThrow(/once/)
    expect(() => parseChange({ type: 'day.save', entry, slide: true, splits })).toThrow(/slide/)
    expect(() => parseChange({ type: 'day.save', entry, splits: [] })).toThrow(/splits/)
  })

  test('a busy whole day added by hand takes its slide or its moves in the same change', () => {
    const slide = planOf(apply([{ type: 'event.add', event: wholeBusy, slide: true }]))
    expect(blockedDays(slide).has(day)).toBe(true)
    expect(open(slide, 'certs').some((e) => e.start.startsWith(day))).toBe(false)
    const moved = planOf(apply([{ type: 'event.add', event: wholeBusy, moves }]))
    expect(find(moved, slid.uid)?.start).toBe(moves[0]?.start)
    for (const change of [
      { type: 'event.add', event: wholeBusy, slide: true },
      { type: 'event.add', event: wholeBusy, moves },
    ] satisfies PlanChange[]) {
      expect(parseChange(structuredClone(change))).toEqual(change)
    }
  })

  test('sliding and moving at once is refused, and so is a move that is not a slot', () => {
    expect(() => parseChange({ type: 'day.save', entry, slide: true, moves })).toThrow(/slide or moves/)
    expect(() => apply([{ type: 'event.add', event: wholeBusy, slide: true, moves }])).toThrow(/slide or moves/)
    expect(() => parseChange({ type: 'day.save', entry, moves: [{ uid: slid.uid, start: day }] })).toThrow(/Times/)
    expect(() => parseChange({ type: 'event.add', event: wholeBusy, moves: [] })).toThrow(/moves/)
  })

  test('moves are for open single sessions, each once, never onto a day kept off', () => {
    const slot = moves[0]?.start ?? ''
    const to = (uid: string, start = slot) => ({ uid, start, end: toLocalString(parseLocal(start) + HOUR) })
    const save =
      (...list: ReturnType<typeof to>[]) =>
      () =>
        apply([{ type: 'day.save', entry, moves: list }])
    const marked = apply([{ type: 'events.done', uids: [SESSION], done: true }])
    const deadline = itemAt(base.events.filter((e) => e.kind === 'milestone'))
    const trip = apply([{ type: 'day.save', entry: { id: 'trip', kind: 'vacation', from: addDays(day, 40) } }])
    const repeats = apply([{ type: 'event.add', event: session({ rrule: 'FREQ=WEEKLY;COUNT=3' }) }])
    const repeating = itemAt(repeats.added).uid
    expect(() => apply([{ type: 'day.save', entry, moves: [to(SESSION)] }], marked)).toThrow(/open session/)
    expect(save(to(deadline.uid))).toThrow(/open session/)
    expect(() => apply([{ type: 'day.save', entry, moves: [to('away-trip@learning-curve')] }], trip)).toThrow(
      /open session/,
    )
    expect(() => apply([{ type: 'day.save', entry, moves: [to(repeating)] }], repeats)).toThrow(/open session/)
    expect(save(to('nobody@learning-curve'))).toThrow(/open session/)
    expect(save(to(slid.uid), to(slid.uid))).toThrow(/once/)
    expect(save(to(slid.uid, `${day}T10:00`))).toThrow(/without study/)
    expect(() => apply([{ type: 'event.add', event: wholeBusy, moves: [to(slid.uid, `${day}T10:00`)] }])).toThrow(
      /without study/,
    )
  })

  test('only time away that keeps study off may take a slide or moves when it is added', () => {
    expect(() => apply([{ type: 'event.add', event: busyDay, slide: true }])).toThrow(/whole day/)
    expect(() => apply([{ type: 'event.add', event: { ...wholeBusy, availability: 'free' }, moves }])).toThrow(
      /whole day/,
    )
  })
})

const whole = (from: string, more: Partial<NewEvent> = {}): NewEvent =>
  session({ calendar: 'personal', title: 'Busy', start: `${from}T00:00`, end: `${addDays(from, 1)}T00:00`, ...more })
const roundTrip = (change: PlanChange) => expect(parseChange(structuredClone(change))).toEqual(change)
const busyOn = (from: string, more: Partial<NewEvent> = {}) =>
  apply([{ type: 'event.add', event: { ...whole(from, more), allDay: true } }])

describe('a re-balance keeps off the days without study, as the moves riding on a day off do', () => {
  const day = slid.start.slice(0, 10)
  const dayOff: PlanChange = { type: 'day.save', entry: { kind: 'off', from: day } }
  const long = length(find(base, SESSION))
  const at = (start: string) => ({ start, end: toLocalString(parseLocal(start) + long) })
  const half = (start: string) => ({ start, end: toLocalString(parseLocal(start) + long / 2) })
  const moved = (start: string): Extract<PlanChange, { type: 'events.move' }> => ({
    type: 'events.move',
    reason: 'rebalance',
    calendar: 'certs',
    moves: [{ uid: SESSION, ...at(start) }],
  })
  const split = (start: string): PlanChange => ({
    type: 'events.move',
    reason: 'rebalance',
    calendar: 'certs',
    moves: [],
    splits: [{ uid: SESSION, parts: [half(start), half(`${addDays(day, 7)}T07:00`)] }],
  })
  // Every day keeps a window from 22:00 to 01:00, so the hour after midnight is the evening's study.
  const nights: PlanChange = {
    type: 'plan.studyTime',
    windows: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ day: d, from: '22:00', to: '01:00' })),
  }

  test('a move or a sitting onto a day set apart earlier in the same update is refused', () => {
    expect(() => apply([dayOff, moved(`${day}T07:00`)])).toThrow(/without study/)
    expect(() => apply([dayOff, split(`${day}T07:00`)])).toThrow(/without study/)
    expect(() => apply([moved(`${day}T07:00`)])).not.toThrow()
    expect(() => apply([split(`${day}T07:00`)])).not.toThrow()
    // A move asked by name is the person's own: it stays a warning.
    expect(() => apply([dayOff, { ...moved(`${day}T07:00`), reason: undefined }])).not.toThrow()
  })

  test("after midnight inside the evening's window it is the evening's study, for a re-balance and a day off alike", () => {
    expect(() => apply([nights, dayOff, moved(`${day}T00:00`)])).not.toThrow()
    expect(() => apply([nights, dayOff, moved(`${day}T23:00`)])).toThrow(/without study/)
    expect(() => apply([nights, { ...dayOff, moves: [{ uid: SESSION, ...at(`${day}T00:00`) }] }])).not.toThrow()
    expect(() => apply([dayOff, moved(`${day}T00:00`)])).toThrow(/without study/)
  })
})

describe('a change that newly keeps study off days carries what happens to the sessions on them', () => {
  const day = slid.start.slice(0, 10)
  const week = addDays(day, 7)
  const moves = [{ uid: slid.uid, start: `${week}T19:00`, end: toLocalString(parseLocal(`${week}T19:00`) + HOUR) }]
  // A day no session is on, a week before the one with sessions: time away there lands on nothing.
  const quiet = itemAt(
    Array.from({ length: 60 }, (_, i) => addDays('2026-12-01', i)).filter(
      (d) => d > day && !base.events.some((e) => isSession(e) && e.start.startsWith(d)),
    ),
  )
  const onDay = { start: `${day}T00:00`, end: `${addDays(day, 1)}T00:00` }

  test('a busy whole day dragged onto sessions takes the moves in the same step', () => {
    const busy = busyOn(quiet)
    const uid = added(busy).uid
    const change: PlanChange = { type: 'event.patch', uid, patch: onDay, moves }
    const after = planOf(apply([change], busy))
    expect(find(after, uid)?.start).toBe(onDay.start)
    expect(find(after, slid.uid)?.start).toBe(moves[0]?.start)
    roundTrip(change)
  })

  test('a day set apart moved onto sessions slides them past it', () => {
    const trip = apply([{ type: 'day.save', entry: { id: 'trip', kind: 'vacation', from: quiet } }])
    const after = planOf(
      apply([{ type: 'event.patch', uid: 'away-trip@learning-curve', patch: onDay, slide: true }], trip),
    )
    expect(blockedDays(after).has(day)).toBe(true)
    expect(open(after, 'certs').some((e) => e.start.startsWith(day))).toBe(false)
  })

  test('study turned off on a whole day, a repeat moved one day, and a kind kept off by default carry them too', () => {
    const busy = busyOn(day)
    const uid = added(busy).uid
    const studyOn = apply([{ type: 'event.patch', uid, patch: { study: true } }], busy)
    const turnedOff: PlanChange = { type: 'event.patch', uid, patch: { study: false }, moves }
    expect(find(planOf(apply([turnedOff], studyOn)), slid.uid)?.start).toBe(moves[0]?.start)
    const repeats = busyOn(quiet, { rrule: 'FREQ=WEEKLY;COUNT=2' })
    const detach: PlanChange = { type: 'event.detach', uid: added(repeats).uid, day: quiet, ...onDay, moves }
    expect(find(planOf(apply([detach], repeats)), slid.uid)?.start).toBe(moves[0]?.start)
    const studying = apply([
      { type: 'plan.away', kind: 'vacation', switches: { dayOff: true, study: true } },
      { type: 'day.save', entry: { kind: 'vacation', from: day } },
    ])
    const usual: PlanChange = { type: 'plan.away', kind: 'vacation', switches: null, slide: true }
    expect(open(planOf(apply([usual], studying)), 'certs').some((e) => e.start.startsWith(day))).toBe(false)
    for (const change of [turnedOff, detach, usual]) roundTrip(change)
  })

  test('a change that keeps no new day off takes neither', () => {
    expect(() => apply([{ type: 'event.patch', uid: SESSION, patch: { title: 'Renamed' }, slide: true }])).toThrow(
      /keeps study off/,
    )
    expect(() => apply([{ type: 'plan.away', kind: 'note', switches: { dayOff: true, study: true }, moves }])).toThrow(
      /keeps study off/,
    )
    expect(() => parseChange({ type: 'event.patch', uid: SESSION, patch: onDay, slide: true, moves })).toThrow(
      /slide or moves/,
    )
  })
})

describe('settings', () => {
  test('the weekly budget and the day limit go into the meta, and back out', () => {
    const set = apply([
      { type: 'plan.budget', hours: 10 },
      { type: 'plan.dayLimit', hours: 3 },
    ])
    expect(planOf(set).meta).toMatchObject({ weeklyBudgetHours: 10, dayLimit: 3 })
    const back = apply(
      [
        { type: 'plan.budget', hours: base.meta.weeklyBudgetHours },
        { type: 'plan.dayLimit', hours: null },
      ],
      set,
    )
    expect(back.budget).toBeUndefined()
    expect(planOf(back).meta.dayLimit).toBeUndefined()
    expect(parseEdits(structuredClone(set))).toEqual(set)
  })

  test('the quiet switch, good hours, the streak shown and a paused week go into the meta, and back out', () => {
    const set = apply([
      { type: 'plan.quiet', on: true },
      { type: 'plan.goodHours', on: true },
      { type: 'plan.streak', shown: false },
      { type: 'streak.pause', week: '2026-12-07', paused: true },
      { type: 'streak.pause', week: '2026-11-30', paused: true },
    ])
    expect(planOf(set).meta).toMatchObject({
      quiet: true,
      goodHours: true,
      streak: { off: true, paused: ['2026-11-30', '2026-12-07'] },
    })
    expect(parseEdits(structuredClone(set))).toEqual(set)
    const back = apply(
      [
        { type: 'plan.quiet', on: false },
        { type: 'plan.goodHours', on: false },
        { type: 'plan.streak', shown: true },
        { type: 'streak.pause', week: '2026-12-07', paused: false },
        { type: 'streak.pause', week: '2026-11-30', paused: false },
      ],
      set,
    )
    expect(back.quiet).toBeUndefined()
    expect(back.streak).toBeUndefined()
    expect(() => parseChange({ type: 'streak.pause', week: '2026-12-08', paused: true })).toThrow(/Monday/)
    expect(() => parseChange({ type: 'week.capacity', week: '2026-12-08', capacity: { share: 0.5 } })).toThrow(/Monday/)
  })

  test('hours are kept to the half hour inside their range, and an update cannot carry them', () => {
    expect(parseChange({ type: 'plan.dayLimit', hours: 2.3 })).toEqual({ type: 'plan.dayLimit', hours: 2.5 })
    expect(() => parseChange({ type: 'plan.budget', hours: 0 })).toThrow(/hours/)
    expect(() => parseChange({ type: 'plan.dayLimit', hours: 20 })).toThrow(/hours/)
    expect(() => parseUpdate({ changes: [{ type: 'plan.budget', hours: 10 }] })).toThrow()
  })

  test('the study time is kept Monday first and given up with null', () => {
    const windows = [
      { day: 6, from: '10:00', to: '13:00' },
      { day: 1, from: '19:00', to: '22:30' },
    ]
    const parsed = parseChange({ type: 'plan.studyTime', windows })
    expect(parsed).toEqual({ type: 'plan.studyTime', windows: windows.toReversed() })
    const set = apply([parsed])
    expect(planOf(set).meta.studyTime).toEqual(windows.toReversed())
    expect(planOf(apply([{ type: 'plan.studyTime', windows: null }], set)).meta.studyTime).toBeUndefined()
    expect(refuseStudyTime([])).toThrow(/windows/)
    expect(refuseStudyTime([{ day: 1, from: '19:15', to: '22:00' }])).toThrow(/windows/)
    expect(refuseStudyTime([{ day: 1, from: '22:00', to: '22:00' }])).toThrow(/windows/)
    expect(refuseStudyTime([windows[0], windows[0]])).toThrow(/windows/)
  })

  test('a study day may keep several windows, earliest first, with a gap between each two', () => {
    const day = [
      { day: 1, from: '19:00', to: '22:00' },
      { day: 1, from: '07:00', to: '08:00' },
      { day: 1, from: '12:30', to: '13:30' },
    ]
    expect(parseChange({ type: 'plan.studyTime', windows: day })).toEqual({
      type: 'plan.studyTime',
      windows: [day[1], day[2], day[0]],
    })
    const overlapping = [
      { day: 1, from: '07:00', to: '09:00' },
      { day: 1, from: '08:30', to: '10:00' },
    ]
    const touching = [
      { day: 1, from: '07:00', to: '08:00' },
      { day: 1, from: '08:00', to: '09:00' },
    ]
    expect(refuseStudyTime(overlapping)).toThrow(/windows/)
    expect(refuseStudyTime(touching)).toThrow(/windows/)
  })
})

describe('several sessions', () => {
  test('events.shift moves the open sessions of one calendar and leaves the done ones', () => {
    const done = apply([{ type: 'events.done', uids: [SESSION], done: true }])
    const plan = planOf(apply([EXAMPLES['events.shift']], done))
    expect(find(plan, SESSION)?.start).toBe(itemAt(base.events).start)
    expect(find(plan, NEXT)?.start).toBe('2026-11-24T13:30')
    expect(find(plan, GYM)?.start).toBe(find(base, GYM)?.start)
  })

  test('events.shift moves the calendars named and leaves the others', () => {
    const [llm, python] = [firstSessionOf('hfllm'), firstSessionOf('pypy')]
    const plan = planOf(apply([{ ...shift({ days: 7 }), calendars: ['certs', 'hfllm'] }]))
    expect(find(plan, SESSION)?.start).toBe('2026-11-30T12:00')
    expect(find(plan, llm?.uid ?? '')?.start).toBe(toLocalString(parseLocal(llm?.start ?? '') + 7 * 86_400_000))
    expect(find(plan, python?.uid ?? '')?.start).toBe(python?.start)
  })

  test('events.shift reads the one calendar of a change stored before it took several', () => {
    expect(parseChange({ type: 'events.shift', calendar: 'certs', from: '2026-11-23', days: 1 })).toEqual({
      type: 'events.shift',
      calendars: ['certs'],
      from: '2026-11-23',
      days: 1,
    })
  })

  test('events.shift takes a list of calendars, each once, or none for all', () => {
    expect(parseShift({ days: 1, calendars: [] })).toThrow(/calendars/)
    expect(parseShift({ days: 1, calendars: 'certs' })).toThrow(/calendars/)
    expect(parseShift({ days: 1, calendars: ['certs', 'certs'] })).toThrow(/calendars/)
    expect(() => apply([{ ...shift({ days: 1 }), calendars: ['certs', 'nope'] }])).toThrow('Unknown calendar "nope"')
  })

  test('a shift of several calendars is one step, named after them', () => {
    const change = EXAMPLES['events.shift']
    const history = recordChange(emptyHistory(), base, change, apply([change]))
    expect(history.steps[0]?.subject).toBe('Gemini Certs, Hugging Face: LLM Course')
  })

  test('events.shift by hours moves the start and keeps the length', () => {
    const plan = planOf(apply([shift({ hours: 1 })]))
    expect(find(base, SESSION)?.start).toBe('2026-11-23T12:00')
    expect(find(plan, SESSION)?.start).toBe('2026-11-23T13:00')
    expect(length(find(plan, SESSION))).toBe(length(find(base, SESSION)))
  })

  test('events.shift combines days and hours', () => {
    expect(find(planOf(apply([shift({ days: 1, hours: -1 })])), SESSION)?.start).toBe('2026-11-24T11:00')
  })

  test('events.shift takes whole or half hours and something to shift by', () => {
    expect(parseShift({ hours: 0.25 })).toThrow(/hours must be whole or half/)
    expect(parseShift({ hours: 24 })).toThrow(/hours must be whole or half/)
    expect(parseShift({})).toThrow(/days or hours/)
    expect(parseShift({ days: 0, hours: 0 })).toThrow(/days or hours/)
    expect(parseShift({ hours: -1.5 })()).toEqual({ type: 'events.shift', from: '2026-11-23', hours: -1.5 })
  })

  test('events.shift refuses a session that would cross midnight and moves nothing', () => {
    const late = apply([
      { type: 'event.patch', uid: NEXT, patch: { start: '2026-11-23T22:30', end: '2026-11-23T23:30' } },
    ])
    const title = find(base, NEXT)?.title ?? ''
    expect(() => apply([shift({ hours: 1 })], late)).toThrow(`"${title}" would cross midnight`)
    expect(() => apply([shift({ hours: -13 })])).toThrow(/would cross midnight/)
  })

  test('events.shift with deadlines moves the deadline of each calendar named by the same days', () => {
    const before = deadlineOf(planOf(emptyEdits()), 'certs') ?? ''
    const plan = planOf(apply([{ ...shift({ days: 14 }), deadlines: true }]))
    expect(before).not.toBe('')
    expect(deadlineOf(plan, 'certs')).toBe(addDays(before, 14))
  })

  test('events.shift without deadlines leaves them', () => {
    const plan = planOf(apply([shift({ days: 14 })]))
    expect(deadlineOf(plan, 'certs')).toBe(deadlineOf(planOf(emptyEdits()), 'certs'))
  })

  test('a deadline already passed moves with the sessions after it', () => {
    const early = apply([milestoneOn('2026-11-01')])
    const plan = planOf(apply([{ ...shift({ days: 7 }), deadlines: true }], early))
    expect(deadlineOf(plan, 'certs')).toBe('2026-11-08')
  })

  test('every milestone of the calendar moves', () => {
    const before = deadlineOf(planOf(emptyEdits()), 'certs') ?? ''
    const two = apply([milestoneOn('2026-11-01')])
    const plan = planOf(apply([{ ...shift({ days: 7 }), deadlines: true }], two))
    const days = plan.events.filter((e) => e.calendar === 'certs' && e.kind === 'milestone').map((e) => e.start)
    expect(days.toSorted()).toEqual(['2026-11-08T00:00', `${addDays(before, 7)}T00:00`])
  })

  test('with days and hours the deadline moves by the days and stays at midnight', () => {
    const before = deadlineOf(planOf(emptyEdits()), 'certs') ?? ''
    const plan = planOf(apply([{ ...shift({ days: 7, hours: 1 }), deadlines: true }]))
    const moved = plan.events.find((e) => e.calendar === 'certs' && e.kind === 'milestone')
    expect([moved?.start, moved?.end]).toEqual([`${addDays(before, 7)}T00:00`, `${addDays(before, 7)}T00:00`])
  })

  test('deadlines needs days, and is true or left out', () => {
    expect(parseShift({ hours: 1, deadlines: true })).toThrow('deadlines needs days')
    expect(parseShift({ days: 1, deadlines: 'yes' })).toThrow('deadlines must be true or left out')
    expect(parseShift({ days: 1, deadlines: false })()).not.toHaveProperty('deadlines')
    expect(parseShift({ days: 1, deadlines: true })()).toMatchObject({ days: 1, deadlines: true })
  })

  test('events.shift refuses when nothing would move', () => {
    expect(() => apply([{ ...EXAMPLES['events.shift'], from: '2030-01-01' }])).toThrow(/No sessions/)
  })

  test('events.move moves all as one step and marks them paced when asked', () => {
    const plan = planOf(apply([{ ...EXAMPLES['events.move'], paced: true }]))
    expect(find(plan, SESSION)).toMatchObject({ start: '2026-11-23T19:00', paced: true })
  })

  test('a re-balance is one step of the history, named after its calendar', () => {
    const change = EXAMPLES['events.move']
    const history = recordChange(emptyHistory(), base, change, apply([change]))
    expect(history.steps).toHaveLength(1)
    expect(history.steps[0]?.subject).toBe(base.calendars.find((c) => c.id === 'certs')?.name)
  })

  test('a re-balance of several calendars is one step, named after all of them', () => {
    const change = parseChange({ ...EXAMPLES['events.move'], calendars: ['certs', 'hfllm'] })
    expect(change).toMatchObject({ calendar: 'certs', calendars: ['certs', 'hfllm'] })
    const history = recordChange(emptyHistory(), base, change, apply([change]))
    const name = (id: string) => base.calendars.find((c) => c.id === id)?.name
    expect(history.steps).toHaveLength(1)
    expect(history.steps[0]?.subject).toBe(`${name('certs')}, ${name('hfllm')}`)
    expect(() => apply([{ ...EXAMPLES['events.move'], calendars: ['certs', 'nope'] }])).toThrow(
      'Unknown calendar "nope"',
    )
    expect(() => parseChange({ ...EXAMPLES['events.move'], calendars: 'certs' })).toThrow('calendars must list')
  })

  test("a re-balance's sittings are the same step: the first part keeps the uid, the others link to it", () => {
    const { uid, parts } = EXAMPLES['event.split']
    const change = parseChange({ ...EXAMPLES['events.move'], moves: [], splits: [{ uid, parts }] })
    expect(change).toMatchObject({ type: 'events.move', moves: [], splits: [{ uid, parts }] })
    const history = recordChange(emptyHistory(), base, change, apply([change]))
    expect(history.steps).toHaveLength(1)
    const plan = planOf(apply([change]))
    expect(find(plan, uid)).toMatchObject(parts[0] ?? {})
    expect(plan.events.filter((e) => e.from === uid).map((e) => e.start)).toEqual([parts[1]?.start])
    expect(() => parseChange({ ...EXAMPLES['events.move'], splits: [{ uid, parts: parts.slice(0, 1) }] })).toThrow(
      'parts must list 2 to 8 slots',
    )
    expect(() => parseChange({ type: 'events.move', moves: [] })).toThrow('moves must be a list')
  })

  test('events.move takes one day of a repeat out of its series, in the same step', () => {
    const detach = EXAMPLES['event.detach']
    const move = { uid: detach.uid, day: detach.day, start: detach.start, end: detach.end }
    const change = parseChange({ type: 'events.move', moves: [...EXAMPLES['events.move'].moves, move] })
    expect(change.type === 'events.move' ? change.moves : []).toContainEqual(move)
    const edits = apply([change])
    const plan = planOf(edits)
    expect(plan.events.find((e) => e.series === detach.uid)).toMatchObject({
      seriesDay: detach.day,
      start: detach.start,
      end: detach.end,
    })
    expect(find(plan, detach.uid)?.skip).toContain(detach.day)
    expect(find(plan, SESSION)).toMatchObject({ start: '2026-11-23T19:00' })
    expect(recordChange(emptyHistory(), base, change, edits).steps).toHaveLength(1)
    expect(() => parseChange({ type: 'events.move', moves: [{ ...move, day: 'Tuesday' }] })).toThrow(/day/)
  })

  test('events.move refuses an unknown reason', () => {
    expect(() => parseChange({ ...EXAMPLES['events.move'], reason: 'tidy' })).toThrow(/reason/)
  })

  test('events.done marks the sessions it knows and skips the rest', () => {
    const plan = planOf(apply([{ type: 'events.done', uids: [SESSION, NEXT, 'nope'], done: true }]))
    expect([find(plan, SESSION)?.done, find(plan, NEXT)?.done]).toEqual([true, true])
  })
})

describe('names', () => {
  test('plan.rename sets the title, and the generated name again clears the edit', () => {
    const renamed = apply([EXAMPLES['plan.rename']])
    expect(planOf(renamed).meta.title).toBe('Another plan')
    expect(apply([{ type: 'plan.rename', title: base.meta.title }], renamed).title).toBeUndefined()
  })

  test('plan.countdown names the calendar whose deadline the countdown follows; null names none again', () => {
    const chosen = apply([EXAMPLES['plan.countdown']])
    expect(planOf(chosen).meta.countdown).toBe('hfllm')
    const cleared = apply([{ type: 'plan.countdown', calendar: null }], chosen)
    expect(cleared.countdown).toBeUndefined()
    expect(planOf(cleared).meta.countdown).toBeUndefined()
    expect(() => apply([{ type: 'plan.countdown', calendar: 'nope' }])).toThrow('Unknown calendar "nope"')
  })

  test('calendar.save renames a calendar, or creates one without an id', () => {
    expect(planOf(apply([EXAMPLES['calendar.save']])).calendars.find((c) => c.id === 'journey')?.name).toBe('Journey')
    const created = planOf(apply([{ type: 'calendar.save', name: 'Reading', color: '#445566' }]))
    expect(created.calendars.some((c) => c.name === 'Reading' && c.custom)).toBe(true)
  })
})

describe('event.split', () => {
  test('the first part keeps the event, the others are new events with its title', () => {
    const edits = apply([EXAMPLES['event.split']])
    expect(find(planOf(edits), SESSION)).toMatchObject({ start: '2026-11-23T12:00', end: '2026-11-23T12:30' })
    const part = added(edits)
    expect(part).toMatchObject({ title: itemAt(base.events).title, start: '2026-11-26T18:00', calendar: 'certs' })
    expect(part.uid).not.toBe(SESSION)
  })

  test('the parts must add up to the session, and a part may run past midnight', () => {
    const { parts } = EXAMPLES['event.split']
    const [first, second] = [itemAt(parts), itemAt(parts, 1)]
    const longer = {
      ...EXAMPLES['event.split'],
      parts: [first, { start: '2026-11-26T18:00', end: '2026-11-26T19:00' }],
    }
    expect(() => apply([longer])).toThrow(/add up/)
    const overnight = {
      ...EXAMPLES['event.split'],
      parts: [{ start: '2026-11-23T23:45', end: '2026-11-24T00:15' }, second],
    }
    expect(find(planOf(apply([overnight])), SESSION)).toMatchObject({
      start: '2026-11-23T23:45',
      end: '2026-11-24T00:15',
    })
  })

  test('a lab, a repeat and a finished session stay whole', () => {
    const lab = itemAt(base.events.filter((e) => e.kind === 'lab'))
    expect(() => apply([{ ...EXAMPLES['event.split'], uid: lab.uid }])).toThrow(/lab/)
    expect(() => apply([{ ...EXAMPLES['event.split'], uid: GYM }])).toThrow(/repeating/)
    const done = apply([{ type: 'events.done', uids: [SESSION], done: true }])
    expect(() => apply([EXAMPLES['event.split']], done)).toThrow(/finished/)
  })

  test('splitInHalves cuts on the half hour and leaves out what cannot be split', () => {
    const event = itemAt(base.events)
    const long = { ...event, start: '2026-11-23T12:00', end: '2026-11-23T13:30' }
    expect(splitInHalves(long)?.parts).toEqual([
      { start: '2026-11-23T12:00', end: '2026-11-23T13:00' },
      { start: '2026-11-23T13:00', end: '2026-11-23T13:30' },
    ])
    expect(splitInHalves({ ...event, end: '2026-11-23T12:30' })).toBeNull()
    expect(splitInHalves({ ...event, kind: 'lab' })).toBeNull()
  })
})

/** The stopwatch stopped after 25 minutes */
const finish25 = (uid: string, began: string): PlanChange => ({
  type: 'session.finish',
  uid,
  actual: 25,
  began,
  paused: 0,
})

describe('session.pull', () => {
  const pull = EXAMPLES['session.pull']

  test('moves the session, keeps the day it left and slides the others', () => {
    const next = find(planOf(emptyEdits()), NEXT)
    const moves = [{ uid: SESSION, start: next?.start ?? '', end: next?.end ?? '' }]
    const plan = planOf(apply([{ ...pull, uid: NEXT, moves }]))
    expect(find(plan, NEXT)).toMatchObject({ start: pull.start, end: pull.end, pulled: next?.start.slice(0, 10) })
    expect(find(plan, SESSION)).toMatchObject({ start: next?.start, end: next?.end })
    expect(find(plan, SESSION)).not.toHaveProperty('pulled')
  })

  test('taken ahead again, it keeps the day it was first planned on', () => {
    const first = find(planOf(emptyEdits()), NEXT)?.start.slice(0, 10)
    const twice = apply([pull, { ...pull, start: '2026-11-21T10:00', end: '2026-11-21T12:00' }])
    expect(find(planOf(twice), NEXT)).toMatchObject({ start: '2026-11-21T10:00', pulled: first })
  })

  test('a done session, a later slot and a mark sent in a patch are refused', () => {
    expect(() => apply([{ type: 'events.done', uids: [NEXT], done: true }, pull])).toThrow(/not done/)
    expect(() => apply([{ ...pull, start: '2027-01-01T10:00', end: '2027-01-01T12:00' }])).toThrow(/earlier day/)
    expect(() => parseChange({ type: 'event.patch', uid: NEXT, patch: { pulled: '2026-11-24' } })).toThrow(/never sent/)
  })
})

describe('session.continue', () => {
  const continued = EXAMPLES['session.continue']
  const tryOn = (uid: string) => () => apply([{ ...continued, uid }])

  test('adds a sitting linked to the session and marks the latest done sitting unfinished', () => {
    const edits = apply([finish25(SESSION, '2026-11-23T12:00'), continued])
    const root = itemAt(base.events.filter((e) => e.uid === SESSION))
    expect(added(edits)).toMatchObject({
      from: SESSION,
      start: '2026-11-26T18:00',
      end: '2026-11-26T18:35',
      kind: 'study',
      calendar: root.calendar,
      title: root.title,
      description: root.description,
      availability: root.availability,
    })
    expect(added(edits).uid).toMatch(/^custom-.+@learning-curve$/)
    for (const key of ['done', 'actual', 'estimate', 'unfinished']) expect(added(edits)).not.toHaveProperty(key)
    expect(find(planOf(edits), SESSION)?.unfinished).toBe(true)
    expect(parseEdits(structuredClone(edits))).toEqual(edits)
  })

  test('a sitting continued from a sitting links to the root', () => {
    const first = apply([finish25(SESSION, '2026-11-23T12:00'), continued])
    const { uid } = added(first)
    const renamed = apply(
      [{ type: 'event.patch', uid, patch: { title: 'Renamed' } }, finish25(uid, '2026-11-26T18:00')],
      first,
    )
    const again = { ...continued, uid, start: '2026-11-27T18:00', end: '2026-11-27T18:15' }
    const second = apply([again], renamed)
    expect(added(second)).toMatchObject({ from: SESSION, start: '2026-11-27T18:00', title: find(base, SESSION)?.title })
    expect(find(planOf(second), uid)?.unfinished).toBe(true)
    // Without its root in the plan the group is named by the sitting asked for.
    const orphan = apply([{ type: 'event.remove', uid: SESSION }, again], renamed)
    expect(added(orphan)).toMatchObject({ from: SESSION, title: 'Renamed' })
  })

  test('the mark goes on the latest sitting worked, not on a skipped one', () => {
    const split = apply([EXAMPLES['event.split'], { type: 'events.done', uids: [SESSION], done: true }])
    const part = added(split).uid
    const edits = apply(
      [
        { type: 'event.patch', uid: part, patch: { done: true, skipped: true } },
        { ...continued, start: '2026-11-27T18:00', end: '2026-11-27T18:30' },
      ],
      split,
    )
    expect(find(planOf(edits), SESSION)?.unfinished).toBe(true)
  })

  test('the history names it after the session', () => {
    const history = recordChange(emptyHistory(), base, continued, apply([continued]))
    expect(history.steps[0]?.subject).toBe(find(base, SESSION)?.title)
  })

  test('may end at the next midnight and not later', () => {
    const late = { ...continued, start: '2026-11-26T23:40' }
    expect(() => apply([{ ...late, end: '2026-11-27T00:00' }])).not.toThrow()
    expect(() => apply([{ ...late, end: '2026-11-27T00:15' }])).toThrow(/midnight/)
  })

  test('a repeat, an all-day event and a free event cannot be continued', () => {
    const allDay = itemAt(base.events.filter((e) => e.allDay))
    const free = itemAt(base.events.filter((e) => e.availability === 'free' && !e.allDay))
    expect(tryOn(GYM)).toThrow(/repeating/)
    expect(tryOn(allDay.uid)).toThrow(/all-day/)
    expect(tryOn(free.uid)).toThrow(/only a session/)
  })

  test('a lab gets another sitting as a lab: a sitting is not a pause', () => {
    const lab = itemAt(base.events.filter((e) => e.kind === 'lab'))
    expect(added(apply([{ ...continued, uid: lab.uid }]))).toMatchObject({ kind: 'lab', from: lab.uid })
  })

  test('an unknown uid, a time that is not one and an end before the start are refused', () => {
    expect(tryOn('nope')).toThrow('Unknown event "nope"')
    expect(() => parseChange({ ...continued, start: '2026-11-26 18:00' })).toThrow(/2026-11-23T12:00/)
    expect(() => parseChange({ ...continued, end: undefined })).toThrow(/end/)
    expect(() => apply([{ ...continued, end: '2026-11-26T17:30' }])).toThrow(/end after/)
    expect(() => apply([{ ...continued, end: continued.start }])).toThrow(/end after/)
  })
})

const between = (plan: Plan, from: string, to: string) => occurrences(plan, parseLocal(from), parseLocal(to), new Set())

const week = (plan: Plan) => between(plan, '2026-11-30T00:00', '2026-12-07T00:00')
const addRepeat = (event: NewEvent, rrule: string) => () =>
  parseChange({ type: 'event.add', event: { ...event, rrule } })

describe('all-day, multi-day and overnight events', () => {
  const trip = { ...session(), title: 'Поездка', allDay: true, start: '2026-12-01T00:00', end: '2026-12-04T00:00' }

  test('a three-day all-day event covers its three days', () => {
    const o = week(planOf(apply([{ type: 'event.add', event: trip }]))).find((x) => x.title === 'Поездка')
    expect(o && daysOf(o).map(ymd)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03'])
  })

  test('a multi-day event that began before the range is still listed', () => {
    const plan = planOf(apply([{ type: 'event.add', event: trip }]))
    expect(between(plan, '2026-12-03T00:00', '2026-12-04T00:00').some((x) => x.title === 'Поездка')).toBe(true)
    expect(between(plan, '2026-12-04T00:00', '2026-12-05T00:00').some((x) => x.title === 'Поездка')).toBe(false)
  })

  test('an all-day event whose end equals its start is that one day', () => {
    expect(daysOf(allDaySpan({ start: '2026-12-25T00:00', end: '2026-12-25T00:00' })).map(ymd)).toEqual(['2026-12-25'])
  })

  test('an all-day event starts and ends at 00:00, after its start', () => {
    const message = 'an all-day event starts at 00:00 of its first day and ends at 00:00 after its last'
    expect(() => parseChange({ type: 'event.add', event: { ...trip, start: '2026-12-01T09:00' } })).toThrow(message)
    expect(() => parseChange({ type: 'event.add', event: { ...trip, end: '2026-12-01T00:00' } })).toThrow(message)
  })

  test('an overnight event is valid and touches both days', () => {
    const late = { ...session(), title: 'Ночной деплой', start: '2026-12-01T22:00', end: '2026-12-02T01:00' }
    const o = week(planOf(apply([{ type: 'event.add', event: late }]))).find((x) => x.title === 'Ночной деплой')
    expect(o && daysOf(o).map(ymd)).toEqual(['2026-12-01', '2026-12-02'])
  })

  test('an all-day event survives a trip through the edits file', () => {
    const edits = apply([{ type: 'event.add', event: trip }])
    expect(parseEdits(structuredClone(edits)).added.at(-1)?.allDay).toBe(true)
  })
})

describe('a repeat with an end', () => {
  const gym = {
    ...session(),
    title: 'Бассейн',
    start: '2026-12-01T19:00',
    end: '2026-12-01T20:00',
    rrule: 'FREQ=WEEKLY;BYDAY=TU,TH;UNTIL=20261210T205959Z',
  }
  const days = (plan: Plan) =>
    occurrences(plan, parseLocal('2026-11-30T00:00'), parseLocal('2026-12-31T00:00'), new Set())
      .filter((o) => o.title === gym.title)
      .map((o) => ymd(o.s))

  test('repeats through its last day and not after', () => {
    expect(days(planOf(apply([{ type: 'event.add', event: gym }])))).toEqual([
      '2026-12-01',
      '2026-12-03',
      '2026-12-08',
      '2026-12-10',
    ])
  })

  test('every second week counts its weeks from the week of the first repeat', () => {
    const rule = 'FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH'
    expect(days(planOf(apply([{ type: 'event.add', event: { ...gym, rrule: rule } }])))).toEqual([
      '2026-12-01',
      '2026-12-03',
      '2026-12-15',
      '2026-12-17',
      '2026-12-29',
    ])
  })

  test('a counted repeat stops after its number, and a skipped day still uses one up', () => {
    const counted = apply([{ type: 'event.add', event: { ...gym, rrule: 'FREQ=WEEKLY;BYDAY=TU,TH;COUNT=3' } }])
    expect(days(planOf(counted))).toEqual(['2026-12-01', '2026-12-03', '2026-12-08'])
    const uid = planOf(counted).events.find((e) => e.title === gym.title)?.uid ?? ''
    const skipped = apply([{ type: 'event.patch', uid, patch: { skip: ['2026-12-03'] } }], counted)
    expect(days(planOf(skipped))).toEqual(['2026-12-01', '2026-12-08'])
    const late = occurrences(planOf(counted), parseLocal('2026-12-07T00:00'), parseLocal('2026-12-31T00:00'), new Set())
    expect(late.filter((o) => o.title === gym.title).map((o) => ymd(o.s))).toEqual(['2026-12-08'])
  })

  test('a count beside a last day, or an interval of one, is refused', () => {
    expect(addRepeat(gym, 'FREQ=WEEKLY;BYDAY=TU;UNTIL=20261210T205959Z;COUNT=3')).toThrow(/rrule must look like/)
    expect(addRepeat(gym, 'FREQ=WEEKLY;INTERVAL=1;BYDAY=TU')).toThrow(/rrule must look like/)
  })

  test('an end before the first repeat, or one that is no date, is refused', () => {
    expect(addRepeat(gym, 'FREQ=WEEKLY;BYDAY=TU;UNTIL=20261130T205959Z')).toThrow(/ends before its first repeat/)
    expect(addRepeat(gym, 'FREQ=WEEKLY;BYDAY=TU;UNTIL=soon')).toThrow(/rrule must look like/)
  })

  test('a night repeat that began yesterday reaches into today', () => {
    const night = {
      ...gym,
      title: 'Смена',
      start: '2026-11-29T23:00',
      end: '2026-11-30T01:00',
      rrule: 'FREQ=WEEKLY;BYDAY=SU',
    }
    const plan = planOf(apply([{ type: 'event.add', event: night }]))
    const monday = between(plan, '2026-12-07T00:00', '2026-12-08T00:00').filter((o) => o.title === 'Смена')
    expect(monday.map((o) => ymd(o.s))).toEqual(['2026-12-06'])
  })

  test('a rule is rewritten with its interval and its end', () => {
    expect(weeklyRule([2], { interval: 2, count: 6 })).toBe('FREQ=WEEKLY;INTERVAL=2;BYDAY=TU;COUNT=6')
    expect(weeklyRule([2], { interval: 1 }, 'FREQ=WEEKLY;INTERVAL=3;BYDAY=TU;COUNT=6')).toBe('FREQ=WEEKLY;BYDAY=TU')
  })

  test('a rule rewritten with new days keeps what else it said', () => {
    expect(
      weeklyRule([2, 3], { until: '2026-12-31' }, 'FREQ=WEEKLY;INTERVAL=2;BYDAY=TU;UNTIL=20261201T205959Z;WKST=MO'),
    ).toBe('FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,WE;WKST=MO;UNTIL=20261231T205959Z')
    expect(weeklyRule([2], {}, 'FREQ=WEEKLY;BYDAY=TU,TH;UNTIL=20261201T205959Z')).toBe('FREQ=WEEKLY;BYDAY=TU')
  })

  test('a repeating all-day event that spans days keeps its length', () => {
    const camp = { ...gym, title: 'Сборы', allDay: true, start: '2026-12-05T00:00', end: '2026-12-07T00:00' }
    const plan = planOf(apply([{ type: 'event.add', event: { ...camp, rrule: 'FREQ=WEEKLY;BYDAY=SA' } }]))
    const first = occurrences(plan, parseLocal('2026-12-05T00:00'), parseLocal('2026-12-08T00:00'), new Set()).find(
      (o) => o.title === 'Сборы',
    )
    expect(first && daysOf(first).map(ymd)).toEqual(['2026-12-05', '2026-12-06'])
  })
})
