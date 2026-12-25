// The schemas, the guide and the parser describe one protocol in three places. These tests fail when they drift.
import { Ajv2020 } from 'ajv/dist/2020.js'
import { expect, test } from 'vitest'

import { applyChange, parseChange } from '../core/changes'
import { parseLocal, toLocalString } from '../core/dates'
import { applyEdits, emptyEdits } from '../core/edits'
import { isSession } from '../core/progress'
import type { Plan, PlanEvent } from '../core/types'
import { fixtureBase, fixtureNow, fixturePlan, itemAt } from '../fixtures'
import { compactPlan, planBrief, planGuide } from './guide'
import { PLAN_SCHEMA, UPDATE_CHANGE_TYPES, UPDATE_SCHEMA } from './schema'
import { parseUpdate, previewUpdate } from './update'

const ajv = new Ajv2020({ allErrors: true, strict: false })
const validPlan = ajv.compile(PLAN_SCHEMA)
const validUpdate = ajv.compile(UPDATE_SCHEMA)

/** The JSON code blocks of the guide: the examples a model copies. */
const examples = (guide: string): unknown[] =>
  [...guide.matchAll(/```json\n([\s\S]*?)```/g)]
    .flatMap((block) => block[1] ?? [])
    .map((json) => JSON.parse(json) as unknown)

test('the generated plan and its short copy fit the plan schema', () => {
  const plan = fixtureBase
  expect(validPlan(plan), JSON.stringify(validPlan.errors)).toBe(true)
  expect(validPlan(compactPlan(fixturePlan)), JSON.stringify(validPlan.errors)).toBe(true)
})

test('every example of the guide fits the update schema, parses and applies', () => {
  const plan = fixtureBase
  const found = examples(planGuide(plan, fixtureNow))
  expect(found.length).toBeGreaterThanOrEqual(3)
  for (const example of found) {
    // The repeating habit is shown as one change, the others as whole updates.
    const update =
      typeof example === 'object' && example !== null && 'changes' in example ? example : { changes: [example] }
    expect(validUpdate(update), JSON.stringify(validUpdate.errors)).toBe(true)
    const { changes } = parseUpdate(update, plan)
    expect(previewUpdate(plan, changes).problem).toBeNull()
  }
})

test('the guide lists every change an update may carry in its table', () => {
  const guide = planGuide(fixtureBase, fixtureNow)
  for (const type of UPDATE_CHANGE_TYPES) expect(guide, type).toContain(`| \`${type}\` |`)
})

test("the guide lists a calendar's planned finish next to its labels, and the plan schema takes it", () => {
  const plan = {
    ...fixtureBase,
    calendars: fixtureBase.calendars.map((c) =>
      c.id === 'hfllm' ? { ...c, labels: ['Partners'], finish: '2027-02-26' } : c,
    ),
  }
  expect(validPlan(plan), JSON.stringify(validPlan.errors)).toBe(true)
  expect(validPlan({ ...plan, calendars: [{ ...itemAt(plan.calendars), finish: '2027-2-26' }] })).toBe(false)
  expect(planGuide(plan, fixtureNow)).toMatch(/- `hfllm`: [^\n]*labels: "Partners", planned finish: 2027-02-26, queue/)
  expect(planGuide(fixtureBase, fixtureNow)).not.toMatch(/planned finish: \d/)
})

/** Every description a schema gives, however deep */
const descriptions = (node: unknown): string[] => {
  if (node === null || typeof node !== 'object') return []
  const entries: [string, unknown][] = Object.entries(node)
  return entries.flatMap(([key, value]) =>
    key === 'description' && typeof value === 'string' ? [value] : descriptions(value),
  )
}

test('the protocol says pace only of the pace: the factor read_course offers is the length factor (SC-one-pace)', () => {
  const texts = [...descriptions(PLAN_SCHEMA), ...descriptions(UPDATE_SCHEMA), planGuide(fixturePlan, fixtureNow)]
  const sentences = texts.flatMap((text) => text.split(/(?<=[.!?])\s+/))
  const pace = sentences.filter((sentence) => /\bpace\b/i.test(sentence))
  expect(pace.length).toBeGreaterThan(0)
  expect(pace.filter((sentence) => /read_course|new course|offered|before the pace/i.test(sentence))).toEqual([])
})

test('an update is read out of a chat answer', () => {
  const { uid } = itemAt(fixturePlan.events)
  const answer = `Sure! Here is the update:\n\n\`\`\`json\n${JSON.stringify({ summary: 'Renamed', changes: [{ type: 'event.patch', uid, patch: { title: 'New' } }] })}\n\`\`\`\nTell me if you want more.`
  const update = parseUpdate(answer)
  expect(update.summary).toBe('Renamed')
  expect(previewUpdate(fixturePlan, update.changes).diff.changed).toHaveLength(1)
})

test('the schema takes a done session whose goal was not met, as the parser does', () => {
  const update = {
    changes: [{ type: 'event.patch', uid: 'certs-001@learning-curve', patch: { done: true, unfinished: true } }],
  }
  expect(validUpdate(update), JSON.stringify(validUpdate.errors)).toBe(true)
  expect(parseUpdate(update).changes).toEqual(update.changes)
})

test('the schema takes a re-balance that only splits a session, as the parser does', () => {
  const update = {
    changes: [
      {
        type: 'events.move',
        moves: [],
        reason: 'rebalance',
        calendar: 'certs',
        splits: [
          {
            uid: 'certs-001@learning-curve',
            parts: [
              { start: '2026-11-25T12:30', end: '2026-11-25T13:30' },
              { start: '2026-11-26T12:30', end: '2026-11-26T13:30' },
            ],
          },
        ],
      },
    ],
  }
  expect(validUpdate(update), JSON.stringify(validUpdate.errors)).toBe(true)
  expect(parseUpdate(update).changes).toEqual(update.changes)
})

test('what the schema refuses the parser refuses too', () => {
  const bad: unknown[] = [
    { changes: [{ type: 'trash.empty' }] },
    {
      changes: [
        {
          type: 'event.add',
          event: { calendar: 'personal', title: 'x', start: '2026-11-25 07:00', end: '2026-11-25T08:00' },
        },
      ],
    },
    {
      changes: [
        {
          type: 'event.add',
          event: {
            calendar: 'personal',
            title: 'x',
            start: '2026-11-25T07:00',
            end: '2026-11-25T08:00',
            rrule: 'FREQ=DAILY',
          },
        },
      ],
    },
    {
      changes: [
        {
          type: 'course.add',
          name: 'A',
          color: 'green',
          sessions: [{ title: 'x', start: '2026-11-25T07:00', end: '2026-11-25T08:00' }],
        },
      ],
    },
    { changes: [] },
    { changes: [{ type: 'events.shift', from: '2026-11-25', hours: 0.25 }] },
    { changes: [{ type: 'events.shift', from: '2026-11-25' }] },
    { changes: [{ type: 'events.shift', from: '2026-11-25', hours: 1, deadlines: true }] },
    { changes: [{ type: 'events.move', moves: [], reason: 'tidy' }] },
    { changes: [{ type: 'events.move', moves: [] }] },
    // A week is lowered by a share of 5 % to 100 % or by hours, never both.
    { changes: [{ type: 'week.capacity', week: '2026-11-23', capacity: { share: 1.5 } }] },
    { changes: [{ type: 'week.capacity', week: '2026-11-23', capacity: { share: 0.5, hours: 4 } }] },
    { changes: [{ type: 'events.move', moves: [], splits: [] }] },
    // The first planned length is the app's to keep.
    { changes: [{ type: 'event.patch', uid: 'certs-001@learning-curve', patch: { estimate: 60 } }] },
    // Stopwatch time comes only from the Focus page.
    { changes: [{ type: 'event.patch', uid: 'certs-001@learning-curve', patch: { began: '2026-11-25T07:00' } }] },
    {
      changes: [
        { type: 'session.finish', uid: 'certs-001@learning-curve', actual: 60, began: '2026-11-25T07:00', paused: 0 },
      ],
    },
    { changes: [{ type: 'session.continue', uid: 'certs-001@learning-curve', start: '2026-11-25T07:00' }] },
  ]
  for (const update of bad) {
    expect(validUpdate(update), JSON.stringify(update)).toBe(false)
    expect(() => parseUpdate(update), JSON.stringify(update)).toThrow()
  }
})

test('a goal is drafted by an update and kept only by the person: an update with goal.decide is refused', () => {
  const uid = 'certs-001@learning-curve'
  const drafted = { changes: [{ type: 'goal.draft', goals: [{ uid, goal: 'доступ есть' }] }] }
  expect(validUpdate(drafted), JSON.stringify(validUpdate.errors)).toBe(true)
  expect(previewUpdate(fixtureBase, parseUpdate(drafted).changes).problem).toBeNull()
  const decided = { changes: [{ type: 'goal.decide', keep: [{ uid, goal: 'доступ есть' }], drop: [] }] }
  expect(validUpdate(decided)).toBe(false)
  expect(() => parseUpdate(decided)).toThrow("Change 1 (goal.decide): goal.decide is the person's answer")
  const patched = { changes: [{ type: 'event.patch', uid, patch: { goalDraft: 'x' } }] }
  expect(validUpdate(patched)).toBe(false)
  expect(() => parseUpdate(patched)).toThrow(/never patched/)
})

test("an update that writes a session's goal into its description is refused and points to goal.draft", () => {
  const session = fixtureBase.events.find((e) => e.uid === 'certs-001@learning-curve')
  if (!session) throw new Error('The fixture plan has no certs-001')
  const { uid, description } = session
  const written = {
    changes: [
      { type: 'goal.draft', goals: [{ uid, goal: 'доступ есть' }] },
      { type: 'event.patch', uid, patch: { description: `${description}\nDone: доступ есть` } },
    ],
  }
  expect(() => parseUpdate(written, fixtureBase)).toThrow(/^Change 2 \(event\.patch\): .*goal\.draft/)
  const replaced = { changes: [{ type: 'event.patch', uid, patch: { description: 'Done: другая цель' } }] }
  expect(() => parseUpdate(replaced, fixtureBase)).toThrow(/goal\.draft/)
  const dropped = { changes: [{ type: 'event.patch', uid, patch: { description: 'Course: https://a.test' } }] }
  expect(() => parseUpdate(dropped, fixtureBase)).toThrow(/goal\.draft/)
  // The goal left as it is, a new event's own text and the person's own edit all go through.
  const kept = { changes: [{ type: 'event.patch', uid, patch: { description: `Заметка\n${description}` } }] }
  expect(parseUpdate(kept, fixtureBase).changes).toHaveLength(1)
  const added = {
    changes: [
      {
        type: 'event.add',
        event: {
          calendar: 'certs',
          title: 'Extra',
          start: '2026-12-01T10:00',
          end: '2026-12-01T11:00',
          description: 'Done: x',
        },
      },
    ],
  }
  expect(previewUpdate(fixtureBase, parseUpdate(added, fixtureBase).changes).problem).toBeNull()
  const own = applyEdits(fixtureBase, applyChange(fixtureBase, emptyEdits(), parseChange(replaced.changes[0]))).plan
  expect(own.events.find((e) => e.uid === uid)?.description).toBe('Done: другая цель')
})

test("an agent's reset of a goal the person kept is refused, by patch: null or by the plan's own text", () => {
  const uid = 'certs-001@learning-curve'
  const generated = fixtureBase.events.find((e) => e.uid === uid)?.description ?? ''
  const own = { type: 'event.patch', uid, patch: { description: 'Done: моя цель' } }
  const kept = applyChange(fixtureBase, emptyEdits(), parseChange(own))
  const plan = applyEdits(fixtureBase, kept).plan
  const reset = { changes: [{ type: 'event.patch', uid, patch: null }] }
  // Applied for real, the reset goes back to the base and the person's goal is gone.
  const undone = applyEdits(fixtureBase, applyChange(fixtureBase, kept, parseChange(reset.changes[0]))).plan
  expect(undone.events.find((e) => e.uid === uid)?.description).toBe(generated)
  expect(validUpdate(reset)).toBe(false)
  expect(() => parseUpdate(reset, plan)).toThrow(/^Change 1 \(event\.patch\): patch: null .*goal\.draft/)
  expect(() => parseUpdate(reset)).toThrow(/goal\.draft/)
  const restored = { changes: [{ type: 'event.patch', uid, patch: { description: generated } }] }
  expect(() => parseUpdate(restored, plan)).toThrow(/^Change 1 \(event\.patch\): .*goal\.draft/)
})

test('an update is judged by what it does to the goals: a split, a removal and a repeat of a series pass', () => {
  const [first, second] = fixtureBase.events.filter(isSession)
  if (!first || !second) throw new Error('The fixture plan has fewer than two sessions')
  const half = toLocalString((parseLocal(first.start) + parseLocal(first.end)) / 2)
  // A repeat is not a session (goal.draft refuses one): what it gets is a new event's own text.
  const weekly: PlanEvent = {
    uid: 'weekly-review@learning-curve',
    calendar: first.calendar,
    title: 'Weekly review',
    start: '2026-12-07T10:00',
    end: '2026-12-07T11:00',
    description: 'Done: неделя разобрана',
    kind: 'study',
    availability: 'busy',
    rrule: 'FREQ=WEEKLY;BYDAY=MO;COUNT=4',
  }
  const plan: Plan = { ...fixtureBase, events: [...fixtureBase.events, weekly] }
  const at = { uid: weekly.uid, start: '2026-12-14T12:00', end: '2026-12-14T13:00' }
  const update = {
    changes: [
      {
        type: 'event.split',
        uid: first.uid,
        parts: [
          { start: first.start, end: half },
          { start: half, end: first.end },
        ],
      },
      { type: 'event.remove', uid: second.uid },
      { type: 'event.detach', ...at, day: '2026-12-14', fields: { description: 'Done: другое' } },
      { type: 'event.following', uid: weekly.uid, day: '2026-12-21', patch: { description: 'Done: новое' } },
    ],
  }
  const { changes } = parseUpdate(update, plan)
  expect(changes).toHaveLength(4)
  expect(previewUpdate(plan, changes).problem).toBeNull()
})

test('a change type that names a property of every object is unknown, not a crash', () => {
  for (const type of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
    expect(() => parseUpdate({ changes: [{ type }] })).toThrow(`Change 1 (${type}): an update cannot carry this type`)
  }
})

test('the guide counts the open sessions of each course without a goal, and those with a draft waiting', () => {
  const open = fixtureBase.events.filter((e) => e.calendar === 'hfllm' && isSession(e) && !e.done)
  const [first, second] = open
  if (!first || !second) throw new Error('The fixture plan has fewer than two open hfllm sessions')
  const plan = {
    ...fixtureBase,
    events: fixtureBase.events.map((e) =>
      e.calendar !== 'hfllm' || !isSession(e) || e.done
        ? e
        : e.uid === first.uid
          ? { ...e, description: 'Done: модель загружена' }
          : e.uid === second.uid
            ? { ...e, description: '', goalDraft: 'черновик' }
            : { ...e, description: '' },
    ),
  }
  expect(validPlan(plan), JSON.stringify(validPlan.errors)).toBe(true)
  expect(planGuide(plan, fixtureNow)).toContain(`, ${open.length - 1} not done without a goal (1 with a draft waiting)`)
  expect(planGuide(plan, fixtureNow)).toContain('## Goals of sessions')
})

test('the guide carries an example that continues a session', () => {
  const found = examples(planGuide(fixtureBase, fixtureNow))
  expect(found).toContainEqual(expect.objectContaining({ type: 'session.continue' }))
})

test('the guide keeps one booked sitting per session: a sitting already booked is moved, not added to', () => {
  const rule = /8\. \*\*Sittings\.\*\*[\s\S]*?\n\n/.exec(planGuide(fixtureBase, fixtureNow))?.[0] ?? ''
  expect(rule).toMatch(/already has a sitting booked,\s+move it\s+with\s+`event\.patch`/)
})

test('a plan whose study day keeps several windows fits the schema, and the guide names each window', () => {
  const studyTime = [
    { day: 1, from: '07:00', to: '08:00' },
    { day: 1, from: '20:00', to: '22:00' },
    { day: 3, from: '11:00', to: '14:00' },
  ]
  const plan = { ...fixtureBase, meta: { ...fixtureBase.meta, studyTime } }
  expect(validPlan(plan), JSON.stringify(validPlan.errors)).toBe(true)
  expect(planGuide(plan, fixtureNow)).toContain('Monday 07:00–08:00 and 20:00–22:00, Wednesday 11:00–14:00')
})

test('`from` inside a new event is refused by the schema and dropped by the parser', () => {
  const update = {
    changes: [
      {
        type: 'event.add',
        event: {
          calendar: 'personal',
          title: 'x',
          start: '2026-11-25T07:00',
          end: '2026-11-25T08:00',
          from: 'certs-001@learning-curve',
        },
      },
    ],
  }
  expect(validUpdate(update)).toBe(false)
  const [change] = parseUpdate(update).changes
  expect(change?.type).toBe('event.add')
  expect(change?.type === 'event.add' && 'from' in change.event).toBe(false)
})

test('continuing a finished session is logging, not a change to it', () => {
  const { uid } = itemAt(fixtureBase.events.filter((e) => e.kind === 'study' && !e.done))
  const { changes } = parseUpdate({
    changes: [
      { type: 'events.done', uids: [uid], done: true, actual: { [uid]: 25 } },
      { type: 'session.continue', uid, start: '2026-11-26T18:00', end: '2026-11-26T18:35' },
    ],
  })
  const preview = previewUpdate(fixtureBase, changes, fixtureNow)
  expect(preview.problem).toBeNull()
  expect(preview.warnings.filter((w) => w.rule === 'done')).toEqual([])
})

test('a change that does not fit the plan stops the update and names itself', () => {
  const { changes } = parseUpdate({
    changes: [
      { type: 'plan.rename', title: 'Next' },
      { type: 'event.remove', uid: 'nope@learning-curve' },
    ],
  })
  expect(previewUpdate(fixturePlan, changes).problem).toEqual({
    index: 1,
    message: 'Unknown event "nope@learning-curve"',
  })
})

test('a week filled past the budget is reported', () => {
  const day = '2026-11-28'
  const events = Array.from({ length: 6 }, (_, i) => ({
    calendar: itemAt(fixturePlan.calendars).id,
    title: `Extra — Session (${i + 1}/6)`,
    start: `${day}T${String(8 + 2 * i).padStart(2, '0')}:00`,
    end: `${day}T${String(10 + 2 * i).padStart(2, '0')}:00`,
  }))
  const { changes } = parseUpdate({ changes: [{ type: 'events.add', events }] })
  expect(previewUpdate(fixturePlan, changes).overBudget.map((w) => w.week)).toContain('2026-11-23')
})

test('the brief carries the guide, the plan and the request', () => {
  const brief = planBrief(fixturePlan, fixtureNow, { request: 'Add a course' })
  expect(brief).toContain('## How to add a new course')
  expect(brief).toContain(itemAt(fixturePlan.events).uid)
  expect(brief).toContain('Add a course')
})

test('an update may carry the revision it was previewed on: the schema takes it and the parser keeps it', () => {
  const update = { revision: 'r7', changes: [{ type: 'plan.rename', title: 'X' }] }
  expect(validUpdate(update), JSON.stringify(validUpdate.errors)).toBe(true)
  expect(parseUpdate(update).revision).toBe('r7')
  expect(parseUpdate({ changes: update.changes })).not.toHaveProperty('revision')
})

test('a day off and a busy whole day carry their slide or the moves and sittings of a re-balance, never both', () => {
  const move = { uid: 'certs-001@learning-curve', start: '2026-12-21T19:00', end: '2026-12-21T20:00' }
  const split = {
    uid: 'certs-002@learning-curve',
    parts: [
      { start: '2026-12-22T19:00', end: '2026-12-22T19:30' },
      { start: '2026-12-23T19:00', end: '2026-12-23T19:30' },
    ],
  }
  const entry = { kind: 'off', from: '2026-12-14' }
  const day = { calendar: 'personal', title: 'Busy', start: '2026-12-14T00:00', end: '2026-12-15T00:00', allDay: true }
  const good: unknown[] = [
    { changes: [{ type: 'day.save', entry, moves: [move] }] },
    { changes: [{ type: 'day.save', entry, moves: [move], splits: [split] }] },
    { changes: [{ type: 'event.add', event: day, splits: [split] }] },
    { changes: [{ type: 'event.add', event: day, slide: true }] },
    { changes: [{ type: 'event.add', event: day, moves: [move] }] },
    { changes: [{ type: 'event.patch', uid: 'personal-001@learning-curve', patch: { study: false }, moves: [move] }] },
    {
      changes: [
        {
          type: 'event.detach',
          uid: 'x@learning-curve',
          day: '2026-12-14',
          start: day.start,
          end: day.end,
          slide: true,
        },
      ],
    },
  ]
  for (const update of good) {
    expect(validUpdate(update), JSON.stringify(validUpdate.errors)).toBe(true)
    expect(() => parseUpdate(update)).not.toThrow()
  }
  const bad: unknown[] = [
    { changes: [{ type: 'day.save', entry, slide: true, moves: [move] }] },
    { changes: [{ type: 'day.save', entry, slide: false, moves: [move] }] },
    {
      changes: [
        {
          type: 'event.following',
          uid: 'x@learning-curve',
          day: '2026-12-14',
          patch: null,
          slide: true,
          moves: [move],
        },
      ],
    },
    { changes: [{ type: 'event.add', event: day, moves: [] }] },
    { changes: [{ type: 'day.save', entry, moves: [{ ...move, day: '2026-12-14' }] }] },
    { changes: [{ type: 'day.save', entry, slide: true, splits: [split] }] },
    { changes: [{ type: 'day.save', entry, splits: [] }] },
    { changes: [{ type: 'event.add', event: day, splits: [{ ...split, parts: split.parts.slice(0, 1) }] }] },
  ]
  for (const update of bad) {
    expect(validUpdate(update), JSON.stringify(update)).toBe(false)
    expect(() => parseUpdate(update), JSON.stringify(update)).toThrow()
  }
  expect(planGuide(fixtureBase, fixtureNow)).toMatch(/`moves`/)
  expect(planGuide(fixtureBase, fixtureNow)).toMatch(/`moves` and `splits`/)
})

test('the guide lists the courses in their queue order, each with its place, and «Личное» after them (SC-queue-guide)', () => {
  const queued = { ...fixtureBase, meta: { ...fixtureBase.meta, queue: ['pypy', 'hfllm'] } }
  const lines = planGuide(queued, fixtureNow)
    .split('\n')
    .map((line) => /^- `([a-z]+)`: /.exec(line)?.[1] ?? '')
    .filter((id) => fixtureBase.calendars.some((c) => c.id === id))
  const rest = fixtureBase.calendars.map((c) => c.id).filter((id) => !['pypy', 'hfllm', 'personal'].includes(id))
  expect(lines).toEqual(['pypy', 'hfllm', ...rest, 'personal'])
  expect(planGuide(queued, fixtureNow)).toMatch(/- `hfllm`: [^\n]*queue place 2\)/)
  expect(planGuide(queued, fixtureNow)).toContain('| `queue.order` |')
  expect(validPlan(queued), JSON.stringify(validPlan.errors)).toBe(true)
})
