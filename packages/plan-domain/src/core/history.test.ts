import { expect, test } from 'vitest'

import { fixtureBase, fixtureNow, itemAt } from '../fixtures'
import { applyChange, type PlanChange } from './changes'
import { DAY, parseLocal, toLocalString } from './dates'
import { applyEdits, emptyEdits, parseEdits } from './edits'
import {
  HISTORY_LIMIT,
  KEPT_LIMIT,
  ROADS_LIMIT,
  canTrim,
  detours,
  emptyHistory,
  fidgets,
  historyEdits,
  historyView,
  inSync,
  isKept,
  parseHistory,
  recordChange,
  stepSize,
  travel,
  trimHistory,
  type AutoPoint,
  type PlanHistory,
} from './history'
import { isSession } from './progress'

const base = fixtureBase
const rename = (title: string): PlanChange => ({ type: 'plan.rename', title })

/** The history after the changes, each stored as the server stores it. */
function record(changes: PlanChange[], history = emptyHistory()) {
  return changes.reduce((sofar, change) => {
    const edits = historyEdits(sofar)
    return recordChange(sofar, applyEdits(base, edits).plan, change, applyChange(base, edits, change))
  }, history)
}

const titleAt = (history: ReturnType<typeof emptyHistory>, cursor?: number) => historyEdits(history, cursor).title

const SECOND = 1000
const MINUTE = 60 * SECOND

/** One more change stored as the server stores it, made at `now`. */
function recordAt(history: PlanHistory, change: PlanChange, now: number, source?: string, mark?: AutoPoint) {
  const edits = historyEdits(history)
  const after = applyChange(base, edits, change, now)
  return recordChange(history, applyEdits(base, edits).plan, change, after, source, now, mark)
}

const session = itemAt(base.events.filter((e) => e.calendar === 'certs' && isSession(e) && e.start >= '2026-12-01'))
const later = (time: string, minutes: number) => toLocalString(parseLocal(time) + minutes * MINUTE)
/** The session moved by `minutes` from where the generated plan has it */
const moved = (minutes: number): PlanChange => ({
  type: 'event.patch',
  uid: session.uid,
  patch: { start: later(session.start, minutes), end: later(session.end, minutes) },
})
const shift: PlanChange = { type: 'events.shift', calendars: ['certs'], from: '2026-12-03', days: 1 }

/** The history as the next read of its file gives it */
function reread(history: PlanHistory) {
  const stored = JSON.stringify(history)
  return parseHistory(JSON.parse(stored))
}

/** Touches of the session `seconds` after `fixtureNow`; touch n is made in `sources[n]` */
const touches = (seconds: number[], sources: (string | undefined)[] = []) =>
  seconds.reduce(
    (history, second, i) => recordAt(history, moved(15 * (i + 1)), fixtureNow + second * SECOND, sources[i]),
    emptyHistory(),
  )

test('each change is a step, and travelling moves the edits back and forward', () => {
  const history = record([rename('One'), rename('Two')])
  expect(history.cursor).toBe(2)
  expect(titleAt(history)).toBe('Two')
  expect(titleAt(travel(history, 1))).toBe('One')
  expect(historyEdits(travel(history, 0))).toEqual(emptyEdits())
  expect(travel(history, 9).cursor).toBe(2)
})

test('a change after an undo drops the undone steps: they cannot be redone', () => {
  const undone = travel(record([rename('One'), rename('Two'), rename('Three')]), 1)
  const branched = record([rename('Other')], undone)
  expect(branched.steps.map((step) => step.subject)).toEqual(['One', 'Other'])
  expect(branched.cursor).toBe(2)
})

test(`after ${HISTORY_LIMIT} steps the oldest becomes the starting point`, () => {
  const many = Array.from({ length: HISTORY_LIMIT + 1 }, (_, i) => rename(`Title ${i}`))
  const history = record(many)
  expect(history.steps).toHaveLength(HISTORY_LIMIT)
  expect(history.origin.title).toBe('Title 0')
  expect(titleAt(history)).toBe(`Title ${HISTORY_LIMIT}`)
})

test('the history no longer describes edits changed past it', () => {
  const history = record([rename('One')])
  expect(inSync(history, historyEdits(history))).toBe(true)
  expect(inSync(history, { ...historyEdits(history), title: 'By hand' })).toBe(false)
})

test('a history survives JSON, and a broken one reads as empty', () => {
  const recorded = record([rename('One')])
  const fromGoogle = recordChange(
    recorded,
    base,
    rename('Two'),
    applyChange(base, historyEdits(recorded), rename('Two')),
    'google',
  )
  expect(fromGoogle.steps.map((step) => step.source)).toEqual([undefined, 'google'])
  const history = travel(fromGoogle, 1)
  const stored = JSON.stringify(history)
  expect(parseHistory(JSON.parse(stored))).toEqual(history)
  expect(parseHistory({ steps: [{ at: 'now', change: { type: 'nope' } }] })).toEqual(emptyHistory())
  expect(parseHistory(null)).toEqual(emptyHistory())
})

test('trimming keeps the first change and the current one, which takes back those between', () => {
  const history = record([rename('One'), rename('Two'), rename('Three'), rename('Four')])
  const trimmed = trimHistory(history)
  expect(trimmed.steps.map((step) => step.subject)).toEqual(['One', 'Four'])
  expect(historyView(trimmed).steps.map((step) => step.folded)).toEqual([undefined, 2])
  expect(trimmed.cursor).toBe(2)
  expect(historyEdits(trimmed)).toEqual(historyEdits(history))
  expect(titleAt(trimmed, 1)).toBe('One')
  expect(trimmed.origin).toEqual(history.origin)
})

test('trimming drops the undone steps and leaves the plan where it is', () => {
  const undone = travel(record([rename('One'), rename('Two'), rename('Three'), rename('Four')]), 3)
  const trimmed = trimHistory(undone)
  expect(trimmed.steps.map((step) => step.subject)).toEqual(['One', 'Three'])
  expect(titleAt(trimmed)).toBe('Three')
  expect(trimHistory(travel(undone, 0)).steps).toEqual([])
})

test('a history with only its ends left has nothing to trim', () => {
  const two = record([rename('One'), rename('Two')])
  expect(canTrim(historyView(two))).toBe(false)
  expect(trimHistory(two)).toEqual(two)
  expect(canTrim(historyView(travel(two, 1)))).toBe(true)
  expect(canTrim(historyView(record([rename('One'), rename('Two'), rename('Three')])))).toBe(true)
})

test('folded changes add up over trims and survive JSON', () => {
  const once = trimHistory(record([rename('One'), rename('Two'), rename('Three')]))
  const twice = trimHistory(record([rename('Four'), rename('Five')], once))
  expect(twice.steps.map((step) => [step.subject, step.folded])).toEqual([
    ['One', undefined],
    ['Five', 3],
  ])
  const stored = JSON.stringify(twice)
  expect(parseHistory(JSON.parse(stored))).toEqual(twice)
})

test('a session moved and moved back is a detour', () => {
  const back = recordAt(recordAt(emptyHistory(), moved(30), fixtureNow), moved(0), fixtureNow + MINUTE)
  expect(detours(back)).toEqual([[0, 1]])
  expect(historyView(back).loops).toEqual([[0, 1]])
  expect(detours(record([rename('After')], back))).toEqual([[0, 1]])
  expect(detours(reread(back))).toEqual([[0, 1]])
  const unkeyed = { ...back, steps: back.steps.map(({ key: _key, ...step }) => step) }
  expect(detours(unkeyed)).toEqual([[0, 1]])
  expect(detours(travel(back, 1))).toEqual([])
  expect(detours(record([rename('One'), rename('Two')]))).toEqual([])
})

test('a detour may differ from its start in the weeks it froze', () => {
  // A week later and back: the first move freezes the plan of the begun week, which the move back leaves.
  const there = recordAt(emptyHistory(), moved((7 * DAY) / MINUTE), fixtureNow)
  const back = recordAt(there, moved(0), fixtureNow + MINUTE)
  expect(detours(back)).toEqual([[0, 1]])
  expect(JSON.stringify(historyEdits(back))).not.toBe(JSON.stringify(historyEdits(back, 0)))
  expect(historyEdits(back, 0).weekPlans).toBeUndefined()
  expect(historyEdits(back).weekPlans).toEqual(historyEdits(there).weekPlans)
  const { weekPlans: _weekPlans, ...rest } = historyEdits(back)
  expect(rest).toEqual(historyEdits(back, 0))
})

test('a detour is found from edits read back from their file', () => {
  const settings: PlanChange[] = [
    { type: 'plan.budget', hours: 10 },
    { type: 'calendar.hide', id: 'journey', hidden: true },
  ]
  const edits = settings.reduce((sofar, change) => applyChange(base, sofar, change, fixtureNow), emptyEdits())
  // A file lists the fields in another order than a change writes them.
  const stored = JSON.stringify(edits)
  const read = emptyHistory(parseEdits(JSON.parse(stored)))
  const back = recordAt(recordAt(read, moved(30), fixtureNow), moved(0), fixtureNow)
  expect(detours(back)).toEqual([[0, 1]])
})

test('three touches of one event in five minutes are fidgeting', () => {
  const three = touches([0, 120, 240])
  expect(fidgets(three)).toEqual([[0, 1, 2]])
  expect(historyView(three).fidgets).toEqual([[0, 1, 2]])
  expect(fidgets(touches([0, 120, 240], [undefined, 'google']))).toEqual([])
  expect(fidgets(touches([0, 360]))).toEqual([])
  expect(fidgets(record([rename('Renamed')], three))).toEqual([[0, 1, 2]])
  expect(fidgets(travel(three, 1))).toEqual([])
})

test('the five minutes are counted from the touch before', () => {
  expect(fidgets(touches([0, 300]))).toEqual([[0, 1]])
  expect(fidgets(touches([0, 301]))).toEqual([])
  expect(fidgets(touches([0, 240, 480, 720]))).toEqual([[0, 1, 2, 3]])
})

test('a change of time records the slot it left', () => {
  const history = recordAt(emptyHistory(), moved(30), fixtureNow)
  const [step] = historyView(history).steps
  expect(step?.was).toEqual({ start: session.start, end: session.end })
  expect(step?.calendar).toBe('certs')
  expect(Object.keys(step ?? {})).not.toContain('edits')
  expect(Object.keys(step ?? {})).not.toContain('key')
  const done = recordAt(history, { type: 'event.patch', uid: session.uid, patch: { done: true } }, fixtureNow)
  expect(done.steps[1]?.was).toBeUndefined()
  const hidden = recordAt(done, { type: 'calendar.hide', id: 'certs', hidden: true }, fixtureNow)
  expect(hidden.steps[2]?.calendar).toBe('certs')
  expect(reread(hidden)).toEqual(hidden)
})

test('a change over undone steps keeps them as a road', () => {
  const undone = travel(record([rename('One'), rename('Two'), rename('Three')]), 1)
  const branched = record([rename('Other')], undone)
  expect(branched.roads?.[0]?.steps.map((step) => step.subject)).toEqual(['Two', 'Three'])
  expect(historyView(branched).roads).toEqual(branched.roads)
  expect(historyView(record([rename('One')])).roads).toEqual([])
  let history = branched
  for (const n of [1, 2, 3]) {
    history = record([rename(`Kept ${n}`)], travel(record([rename(`Undone ${n}`)], history), history.cursor))
  }
  expect(history.roads).toHaveLength(ROADS_LIMIT)
  expect(history.roads?.map((road) => road.steps.map((step) => step.subject))).toEqual([
    ['Undone 3'],
    ['Undone 2'],
    ['Undone 1'],
  ])
  expect(new Set(history.roads?.map((road) => road.id)).size).toBe(ROADS_LIMIT)
  expect(reread(history)).toEqual(history)
})

test('a change made from the middle marks the last applied step and keeps the rest as a road', () => {
  const middle = travel(record([rename('One'), rename('Two'), rename('Three')]), 2)
  const updated = recordAt(middle, rename('Update'), fixtureNow, undefined, 'update')
  expect(updated.steps.map((step) => [step.subject, step.auto])).toEqual([
    ['One', undefined],
    ['Two', 'update'],
    ['Update', undefined],
  ])
  expect(updated.roads?.map((road) => road.steps.map((step) => step.subject))).toEqual([['Three']])
})

test('a change made from the start keeps the whole history as a road', () => {
  const start = travel(record([rename('One'), rename('Two')]), 0)
  const updated = recordAt(start, rename('Fresh'), fixtureNow, undefined, 'update')
  expect(updated.steps.map((step) => [step.subject, step.auto])).toEqual([['Fresh', undefined]])
  expect(updated.origin).toEqual(start.origin)
  expect(updated.roads?.map((road) => road.steps.map((step) => step.subject))).toEqual([['One', 'Two']])
})

test('a re-plan keeps the point before it', () => {
  const replanned = recordAt(recordAt(emptyHistory(), moved(30), fixtureNow), shift, fixtureNow)
  expect(replanned.steps[0]?.auto).toBe('replan')
  expect(isKept(itemAt(replanned.steps))).toBe(true)
  const again = recordAt(replanned, shift, fixtureNow)
  expect(again.steps.map((step) => step.auto)).toEqual(['replan', undefined, undefined])
  expect(historyView(again).steps[0]?.auto).toBe('replan')
  expect(reread(again)).toEqual(again)
})

test("an app's edit and an update keep the point before them, not one already kept", () => {
  const fromApp = recordAt(recordAt(emptyHistory(), rename('One'), fixtureNow), rename('Two'), fixtureNow, 'google')
  expect(fromApp.steps[0]?.auto).toBe('app')
  const twice = recordAt(fromApp, rename('Three'), fixtureNow, 'google')
  expect(twice.steps[1]?.auto).toBeUndefined()
  const updated = recordAt(twice, rename('Four'), fixtureNow, undefined, 'update')
  expect(updated.steps[2]?.auto).toBe('update')
  const named = { ...fromApp, steps: fromApp.steps.map((step, i) => (i === 1 ? { ...step, name: 'mine' } : step)) }
  const kept = recordAt(named, shift, fixtureNow).steps[1]
  expect(kept?.name).toBe('mine')
  expect(kept?.auto).toBeUndefined()
})

test(`past ${KEPT_LIMIT} kept points the oldest automatic one is taken off`, () => {
  let history = emptyHistory()
  for (let i = 0; i <= KEPT_LIMIT; i++) {
    history = recordAt(history, rename(`Planner ${i}`), fixtureNow)
    history = recordAt(history, rename(`App ${i}`), fixtureNow, 'google')
  }
  expect(history.steps.filter(isKept)).toHaveLength(KEPT_LIMIT)
  expect(history.steps[0]?.auto).toBeUndefined()
  expect(history.steps[2]?.auto).toBe('app')
})

test('past the limit a named step stays and the next one folds', () => {
  const full = record(Array.from({ length: HISTORY_LIMIT }, (_, i) => rename(`Title ${i}`)))
  const [first, ...rest] = full.steps
  if (!first) throw new Error('no first step')
  const named = { ...full, steps: [{ ...first, name: 'start' }, ...rest] }
  const history = record([rename('One more')], named)
  expect(history.steps).toHaveLength(HISTORY_LIMIT)
  expect(history.steps[0]?.name).toBe('start')
  expect(stepSize(itemAt(history.steps, 1))).toBe(2)
  expect(history.steps[1]?.inside?.map((line) => line.subject)).toEqual(['Title 1'])
  expect(history.origin).toEqual(full.origin)
  expect(titleAt(history)).toBe('One more')
  expect(titleAt(history, 1)).toBe('Title 0')
  expect(titleAt(history, 2)).toBe('Title 2')
  const further = record([rename('And another')], history)
  expect(stepSize(itemAt(further.steps, 1))).toBe(3)
  expect(further.steps[1]?.inside?.map((line) => line.subject)).toEqual(['Title 1', 'Title 2'])
  expect(historyView(further).steps[1]?.inside).toHaveLength(2)
  expect(reread(further)).toEqual(further)
})

test('a history written before kept points parses', () => {
  const edits = applyChange(base, emptyEdits(), rename('One'))
  const written = {
    version: 1,
    origin: emptyEdits(),
    steps: [
      { at: '2026-12-01T08:00:00.000Z', change: rename('Zero'), subject: 'Zero', edits },
      { at: '2026-12-02T08:00:00.000Z', change: rename('One'), subject: 'One', folded: 40, edits },
    ],
    cursor: 2,
  }
  const history = parseHistory(written)
  expect(history.steps[1]?.folded).toBe(40)
  expect(history.steps[1]?.inside).toBeUndefined()
  expect(stepSize(itemAt(history.steps, 1))).toBe(41)
  expect(history.roads).toBeUndefined()
  expect(historyView(history)).toMatchObject({ loops: [], fidgets: [], roads: [] })
})

test('a malformed road leaves the steps alone', () => {
  const history = record([rename('Other')], travel(record([rename('One'), rename('Two')]), 1))
  const road = itemAt(history.roads ?? [])
  const roads = [{ id: 'bad', at: 'now', steps: 'nope' }, 'nope', { id: 'empty', at: 'now', steps: [] }, road]
  expect(parseHistory({ ...history, roads })).toEqual(history)
  const steps = [{ at: 'now', change: { type: 'nope' } }, ...road.steps]
  expect(parseHistory({ ...history, roads: [{ ...road, steps }] })).toEqual(history)
})

test('a malformed folded line is left out', () => {
  const full = record(Array.from({ length: HISTORY_LIMIT }, (_, i) => rename(`Title ${i}`)))
  const [first, ...rest] = full.steps
  if (!first) throw new Error('no first step')
  const folded = record([rename('One more')], { ...full, steps: [{ ...first, name: 'start' }, ...rest] })
  const steps = folded.steps.map((step, i) =>
    i === 1 ? { ...step, inside: ['nope', { at: 1 }, ...(step.inside ?? [])] } : step,
  )
  expect(parseHistory({ ...folded, steps })).toEqual(folded)
  const broken = [...steps, { at: 'now', change: { type: 'nope' } }]
  expect(parseHistory({ ...folded, steps: broken })).toEqual(emptyHistory())
})
