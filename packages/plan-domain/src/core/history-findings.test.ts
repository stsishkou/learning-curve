import { expect, test } from 'vitest'

import { fixtureBase, itemAt } from '../fixtures'
import { applyChange, type PlanChange } from './changes'
import { parseLocal, toLocalString, toMinsk, weekday } from './dates'
import { applyEdits } from './edits'
import { emptyHistory, historyEdits, historyView, recordChange, type PlanHistory } from './history'
import { FINDINGS_FROM, historyFindings } from './history-findings'
import { foldTo } from './history-tidy'
import type { PlanEvent } from './types'

const base = fixtureBase
const MINUTE = 60_000

type Act = (history: PlanHistory) => PlanHistory

/** A change stored as the server stores it, made at a Minsk wall-clock time */
const make =
  (change: PlanChange, made: string): Act =>
  (history) => {
    const now = parseLocal(made) - toMinsk(0)
    const edits = historyEdits(history)
    return recordChange(
      history,
      applyEdits(base, edits).plan,
      change,
      applyChange(base, edits, change, now),
      undefined,
      now,
    )
  }

const later = (time: string, minutes: number) => toLocalString(parseLocal(time) + minutes * MINUTE)
const patch = ({ uid }: PlanEvent, start: string, end: string): PlanChange => ({
  type: 'event.patch',
  uid,
  patch: { start, end },
})
const moveOut = (event: PlanEvent): Act =>
  make(patch(event, later(event.start, 24 * 60), later(event.end, 24 * 60)), '2026-11-24T10:00')
const stretch = (event: PlanEvent, minutes = 30): Act =>
  make({ type: 'event.patch', uid: event.uid, patch: { end: later(event.end, minutes) } }, '2026-11-25T13:00')
/** Half an hour earlier and back again two minutes later */
const detour = (event: PlanEvent, made: string): Act[] => [
  make(patch(event, later(event.start, -30), later(event.end, -30)), made),
  make(patch(event, event.start, event.end), later(made, 2)),
]
const rename = (n: number): Act => make({ type: 'plan.rename', title: `Plan ${n}` }, '2026-11-27T09:00')
const renames = (count: number) => Array.from({ length: count }, (_, n) => rename(n))

const hour = (event: PlanEvent) => Number(event.start.slice(11, 13))
const of = (calendar: string, day: number, from: number, to: number) =>
  base.events.filter(
    (e) => e.calendar === calendar && weekday(parseLocal(e.start)) === day && hour(e) >= from && hour(e) < to,
  )
const thursdayAfternoon = of('certs', 4, 12, 17)
const agents = base.events.filter((e) => e.calendar === 'hfagents')
const mondayMorning = of('hfllm', 1, 0, 12)
const three = (events: PlanEvent[]): [PlanEvent, PlanEvent, PlanEvent] => [
  itemAt(events, 0),
  itemAt(events, 1),
  itemAt(events, 2),
]
const [a, b, c] = three(thursdayAfternoon)
const [x, y, z] = three(agents)
const [m1, m2, m3] = three(mondayMorning)

const findings = (acts: Act[]) =>
  historyFindings(historyView(acts.reduce((history, act) => act(history), emptyHistory())))

const fold: Act = (history) => foldTo(history, 1)

/**
 * Three sessions out of Thursday afternoon, the last two folded into one step; three sessions of the agents course
 * made longer, one of them twice; two detours made at 21:00 and 22:30 and one made at 14:00; five renames: twenty
 * changes in 19 steps.
 */
const said: Act[] = [
  moveOut(a),
  moveOut(b),
  moveOut(c),
  fold,
  stretch(x),
  stretch(y),
  stretch(y, 60),
  stretch(z),
  ...detour(m1, '2026-11-25T21:00'),
  rename(100),
  ...detour(m2, '2026-11-26T22:30'),
  rename(101),
  ...detour(m3, '2026-11-27T14:00'),
  ...renames(5),
]

test('a slot left three times, three sessions of a course made longer and two late detours are what twenty changes say', () => {
  expect(said.filter((act) => act !== fold)).toHaveLength(FINDINGS_FROM)
  expect(findings(said)).toEqual([
    { type: 'slot', weekday: 4, part: 'day', moved: 3, steps: [0, 1] },
    { type: 'longer', calendar: 'hfagents', times: 3, steps: [2, 3, 4, 5] },
    { type: 'late-detours', detours: 2, changes: 4, steps: [6, 7, 9, 10] },
  ])
})

test('two sessions out of a slot, two made longer, one late detour or nineteen changes say nothing', () => {
  const below = [
    moveOut(a),
    moveOut(b),
    stretch(x),
    stretch(y),
    ...detour(m1, '2026-11-25T21:00'),
    rename(100),
    ...detour(m2, '2026-11-26T14:00'),
    ...renames(11),
  ]
  expect(below).toHaveLength(FINDINGS_FROM)
  expect(findings(below)).toEqual([])
  expect(findings(said.slice(0, -1))).toEqual([])
})
