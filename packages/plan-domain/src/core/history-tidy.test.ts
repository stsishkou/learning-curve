import { expect, test } from 'vitest'

import { fixtureBase, fixtureNow, itemAt } from '../fixtures'
import { applyChange, type PlanChange } from './changes'
import { DAY, parseLocal, toLocalString } from './dates'
import { applyEdits } from './edits'
import {
  HISTORY_KEEP_DAYS,
  HISTORY_LIMIT,
  KEPT_LIMIT,
  emptyHistory,
  historyEdits,
  historyView,
  parseHistory,
  recordChange,
  travel,
  type PlanHistory,
} from './history'
import {
  NAME_MAX,
  TIDY_RECIPES,
  foldTo,
  forgetRoad,
  nameStep,
  purgeHistory,
  putBack,
  tidy,
  tidyPreview,
} from './history-tidy'
import { isSession } from './progress'

const base = fixtureBase
const MINUTE = 60_000
const WEEK = (7 * DAY) / MINUTE
const rename = (title: string): PlanChange => ({ type: 'plan.rename', title })

/** One more change stored as the server stores it, made at `now`. */
function recordAt(history: PlanHistory, change: PlanChange, now = fixtureNow) {
  const edits = historyEdits(history)
  const after = applyChange(base, edits, change, now)
  return recordChange(history, applyEdits(base, edits).plan, change, after, undefined, now)
}

const record = (changes: PlanChange[], history = emptyHistory(), now = fixtureNow) =>
  changes.reduce((sofar, change) => recordAt(sofar, change, now), history)

const later = (time: string, minutes: number) => toLocalString(parseLocal(time) + minutes * MINUTE)
const moveOf =
  (event: { uid: string; start: string; end: string }) =>
  (minutes: number): PlanChange => ({
    type: 'event.patch',
    uid: event.uid,
    patch: { start: later(event.start, minutes), end: later(event.end, minutes) },
  })
/** The session moved by `minutes` from where the generated plan has it */
const moved = moveOf(
  itemAt(base.events.filter((e) => e.calendar === 'certs' && isSession(e) && e.start >= '2026-12-01')),
)
const outing = moveOf(itemAt(base.events.filter((e) => e.calendar === 'journey')))
const shift: PlanChange = { type: 'events.shift', calendars: ['certs'], from: '2026-12-03', days: 1 }

const changes = (history: PlanHistory) => history.steps.map((step) => step.change)
const insides = (history: PlanHistory) => history.steps.map((step) => step.inside?.map((line) => line.change) ?? [])
const subjects = (history: PlanHistory) => history.steps.map((step) => step.subject)
const tidiedAt = new Date(fixtureNow).toISOString()

/** Tidying, naming, folding and putting back never move the plan. */
function expectSamePlan(after: PlanHistory | null, before: PlanHistory) {
  if (!after) throw new Error('no history')
  expect(JSON.stringify(historyEdits(after))).toBe(JSON.stringify(historyEdits(before)))
}

test('tidying takes what each recipe says, keeps the kept points and leaves the plan', () => {
  const lastWeek = record([rename('W1'), rename('W2'), rename('W3')], emptyHistory(), fixtureNow - 7 * DAY)
  const named = nameStep(lastWeek, 0, 'Start')
  if (!named) throw new Error('not named')
  const hide: PlanChange = { type: 'calendar.hide', id: 'journey', hidden: true }
  // The session moved and moved back within a minute: a detour that is fidgeting too. The re-plan keeps the step
  // before it, which the finished course would otherwise take.
  const touched = recordAt(recordAt(named, moved(15)), moved(0), fixtureNow + MINUTE)
  const before = travel(
    record([outing(30), hide, shift, rename('Y'), rename('Z')], touched, fixtureNow + 2 * MINUTE),
    9,
  )
  expect(before.steps[6]?.auto).toBe('replan')
  const view = historyView(before)
  expect(view.detours).toEqual([[3, 4]])
  expect(view.fidgets).toEqual([[3, 4]])

  const none = tidyPreview(view, [], ['journey'], fixtureNow)
  expect(none.counts).toEqual({ detours: 2, fidgets: 1, undone: 1, weeks: 1, finished: 1 })
  expect(none.left).toBe(10)
  const all = tidyPreview(view, TIDY_RECIPES, ['journey'], fixtureNow)
  expect([...all.going]).toEqual([
    [1, 'weeks'],
    [3, 'detours'],
    [4, 'detours'],
    [5, 'finished'],
    [9, 'undone'],
  ])

  const after = tidy(before, TIDY_RECIPES, ['journey'], fixtureNow)
  expect(after.steps).toHaveLength(all.left)
  // The detour went whole; the others landed in the next step that stayed.
  expect(changes(after)).toEqual([rename('W1'), rename('W3'), hide, shift, rename('Y')])
  expect(insides(after)).toEqual([[], [rename('W2')], [outing(30)], [], []])
  expect(after.steps[0]?.name).toBe('Start')
  expect(after.steps[2]?.auto).toBe('replan')
  expect(after.cursor).toBe(5)
  expectSamePlan(after, before)
  expect(historyEdits(after, 2)).toEqual(historyEdits(before, 3))
  expect(historyView(after).cleared).toEqual({ at: tidiedAt, count: 5, kept: 5 })
  expect(tidy(after, ['detours', 'fidgets', 'weeks'], [], fixtureNow)).toBe(after)
  const again = record([moved(15), moved(0), rename('After')], after, fixtureNow + 3 * MINUTE)
  expect(tidy(again, ['detours'], [], fixtureNow).cleared?.steps).toEqual(again.steps)
})

test('a detour at the current step keeps that step, which holds the others and the weeks they froze', () => {
  const before = record([rename('One'), moved(WEEK), moved(0)])
  expect(historyEdits(before).weekPlans).toBeDefined()
  const after = tidy(before, ['detours'], [], fixtureNow)
  expect(changes(after)).toEqual([rename('One'), moved(0)])
  expect(insides(after)).toEqual([[], [moved(WEEK)]])
  expectSamePlan(after, before)
  expect(historyEdits(after, 1)).toEqual(historyEdits(before, 1))
  // In the middle it goes whole: the step after it carries its own edits.
  const middle = recordAt(before, rename('After'))
  const gone = tidy(middle, ['detours'], [], fixtureNow)
  expect(changes(gone)).toEqual([rename('One'), rename('After')])
  expect(insides(gone)).toEqual([[], []])
  expectSamePlan(gone, middle)
})

test('put back after new changes keeps them on top', () => {
  const before = travel(record([rename('One'), moved(30), moved(0), rename('Two'), rename('Gone')]), 4)
  const tidied = tidy(before, ['detours', 'undone'], [], fixtureNow)
  expect(subjects(tidied)).toEqual(['One', 'Two'])
  const stored = JSON.stringify(tidied)
  expect(parseHistory(JSON.parse(stored))).toEqual(tidied)
  expect(putBack(tidied, fixtureNow)).toEqual(before)

  const since = record([rename('Three'), rename('Four')], tidied)
  const back = putBack(since, fixtureNow)
  if (!back) throw new Error('nothing put back')
  // The undone step is not back: a change was made over it, and it is kept as a road.
  expect(changes(back)).toEqual([rename('One'), moved(30), moved(0), rename('Two'), rename('Three'), rename('Four')])
  expect(back.roads?.[0]?.steps.map((line) => line.subject)).toEqual(['Gone'])
  expect(back.cursor).toBe(6)
  expect(back.cleared).toBeUndefined()
  expectSamePlan(back, since)
  expect(historyEdits(back, 4)).toEqual(historyEdits(before))

  // The limit taking a tidied step: what goes back still ends on the same plan. With the first step kept, the limit
  // folds the last tidied step into the first one recorded since instead, and nothing is left to put back.
  const more = Array.from({ length: HISTORY_LIMIT - 1 }, (_, i) => rename(`Title ${i}`))
  const full = record(more, tidied)
  expect(full.cleared?.kept).toBe(1)
  expectSamePlan(putBack(full, fixtureNow), full)
  const pinned = nameStep(tidied, 0, 'Start')
  if (!pinned) throw new Error('not named')
  const edge = record(more, pinned)
  expect(edge.steps[1]?.inside?.map((line) => line.change)).toEqual([rename('Two')])
  expect(putBack(edge, fixtureNow)).toBeNull()

  // From before the end of the tidied steps there is nothing to put back, and a change made there forgets it.
  const undone = travel(since, 1)
  expect(historyView(undone).cleared).toBeNull()
  expect(putBack(undone, fixtureNow)).toBeNull()
  expect(historyView(travel(undone, 2)).cleared).toEqual({ at: tidiedAt, count: 3, kept: 2 })
  expect(record([rename('Other')], undone).cleared).toBeUndefined()
  expect(foldTo(since, 0).cleared).toBeUndefined()
  expect(purgeHistory(since, fixtureNow + (HISTORY_KEEP_DAYS + 1) * DAY).cleared).toBeUndefined()
})

test('naming the 21st point answers null; folding, forgetting a road and purging keep the plan', () => {
  const before = record(Array.from({ length: KEPT_LIMIT + 1 }, (_, i) => rename(`Title ${i}`)))
  let named: PlanHistory | null = before
  for (let i = 0; i < KEPT_LIMIT; i++) named = named && nameStep(named, i, `Point ${i}`)
  if (!named) throw new Error('not named')
  expect(nameStep(named, KEPT_LIMIT, 'One too many')).toBeNull()
  const freed = nameStep(named, 0, '  ')
  expect(freed?.steps[0]?.name).toBeUndefined()
  const last = freed && nameStep(freed, KEPT_LIMIT, `  ${'x'.repeat(NAME_MAX + 20)}  `)
  if (!last) throw new Error('not named')
  expect(last.steps[KEPT_LIMIT]?.name).toBe('x'.repeat(NAME_MAX))
  expectSamePlan(last, before)

  const folded = foldTo(last, 18)
  expect(subjects(folded).slice(17)).toEqual(['Title 17', 'Title 20'])
  expect(insides(folded)[18]).toEqual([rename('Title 18'), rename('Title 19')])
  expect(folded.cursor).toBe(19)
  expectSamePlan(folded, last)
  expect(historyEdits(folded, 18)).toEqual(historyEdits(last, 18))

  const branched = record([rename('Other')], travel(folded, 18))
  const twice = record([rename('Again')], travel(record([rename('Undone')], branched), branched.cursor))
  const [newest, oldest] = twice.roads ?? []
  if (!newest || !oldest) throw new Error('no roads')
  expect(oldest.steps.map((line) => line.subject)).toEqual(['Title 18', 'Title 19', 'Title 20'])
  expect(forgetRoad(twice, newest.id).roads).toEqual([oldest])
  const purged = purgeHistory(twice, fixtureNow + (HISTORY_KEEP_DAYS + 1) * DAY)
  expect(purged.roads).toBeUndefined()
  expect(purged.steps).toEqual(twice.steps)
  expectSamePlan(purged, twice)
})
