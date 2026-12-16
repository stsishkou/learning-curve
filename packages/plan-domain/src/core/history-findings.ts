import { HOUR, parseLocal, startOfDay, toMinsk, weekday } from './dates'
import { stepSize, type HistoryStep, type HistoryView, type StepLine } from './history'

/** Fewer applied changes than this, the ones folded into a step included, say nothing */
export const FINDINGS_FROM = 20
/** Distinct events moved out of one weekday and part of day */
const SLOT_FROM = 3
/** Distinct sessions of one calendar made longer */
const LONGER_FROM = 3
/** Detours made late */
const LATE_FROM = 2
/** A detour made at or after this hour, Europe/Minsk, is late */
export const LATE_HOUR = 20
const MORNING_UNTIL = 12
const EVENING_FROM = 17

export type DayPart = 'morning' | 'day' | 'evening'

/**
 * What the history says about the person. `steps` index the view's steps, oldest first. `times` counts the sessions
 * made longer, each once however often it was.
 */
export type Finding =
  | { type: 'slot'; weekday: number; part: DayPart; moved: number; steps: number[] }
  | { type: 'longer'; calendar: string; times: number; steps: number[] }
  | { type: 'late-detours'; detours: number; changes: number; steps: number[] }

interface Line {
  line: StepLine
  /** The step that holds it */
  step: number
}

const hourOf = (wall: number) => Math.floor((wall - startOfDay(wall)) / HOUR)

function partOf(wall: number): DayPart {
  const hour = hourOf(wall)
  if (hour < MORNING_UNTIL) return 'morning'
  return hour < EVENING_FROM ? 'day' : 'evening'
}

const linesOf = (step: HistoryStep): StepLine[] => [...(step.inside ?? []), step]

const length = (start: string, end: string) => parseLocal(end) - parseLocal(start)

const sorted = (steps: Iterable<number>) => [...new Set(steps)].toSorted((a, b) => a - b)

/**
 * Events moved one at a time out of a weekday and part of day into another, by the slot they left. A change that
 * leaves an event longer or shorter, such as a drag of its top edge, resized it rather than moved it.
 */
function slots(lines: readonly Line[]): Finding[] {
  const found = new Map<string, { weekday: number; part: DayPart; uids: Set<string>; steps: number[] }>()
  for (const { line, step } of lines) {
    const { change, was } = line
    if (change.type !== 'event.patch' || !change.patch || !was) continue
    const { start: to, end = was.end } = change.patch
    if (to === undefined || length(to, end) !== length(was.start, was.end)) continue
    const from = parseLocal(was.start)
    const slot = { weekday: weekday(from), part: partOf(from) }
    const there = parseLocal(to)
    if (weekday(there) === slot.weekday && partOf(there) === slot.part) continue
    const key = `${slot.weekday} ${slot.part}`
    const entry = found.get(key) ?? { ...slot, uids: new Set<string>(), steps: [] }
    entry.uids.add(change.uid)
    entry.steps.push(step)
    found.set(key, entry)
  }
  return [...found.values()]
    .filter(({ uids }) => uids.size >= SLOT_FROM)
    .toSorted((a, b) => b.uids.size - a.uids.size)
    .map(({ weekday: day, part, uids, steps }) => ({
      type: 'slot',
      weekday: day,
      part,
      moved: uids.size,
      steps: sorted(steps),
    }))
}

/** Sessions a change of start or end left longer than the slot they had, by calendar */
function longer(lines: readonly Line[]): Finding[] {
  const found = new Map<string, { uids: Set<string>; steps: number[] }>()
  for (const { line, step } of lines) {
    const { change, was, calendar } = line
    if (change.type !== 'event.patch' || !change.patch || !was || calendar === undefined) continue
    const { start = was.start, end = was.end } = change.patch
    if (length(start, end) <= length(was.start, was.end)) continue
    const entry = found.get(calendar) ?? { uids: new Set<string>(), steps: [] }
    entry.uids.add(change.uid)
    entry.steps.push(step)
    found.set(calendar, entry)
  }
  return [...found.entries()]
    .filter(([, { uids }]) => uids.size >= LONGER_FROM)
    .toSorted(([, a], [, b]) => b.uids.size - a.uids.size)
    .map(([calendar, { uids, steps }]) => ({ type: 'longer', calendar, times: uids.size, steps: sorted(steps) }))
}

const isLate = (line: StepLine) => hourOf(toMinsk(Date.parse(line.at))) >= LATE_HOUR

/** Detours of the applied steps every change of which, the folded ones included, was made at or after `LATE_HOUR` */
function lateDetours({ steps, loops, cursor }: HistoryView): Finding[] {
  const late = loops
    .filter(([, last]) => last < cursor)
    .map(([first, last]) => Array.from({ length: last - first + 1 }, (_, i) => first + i))
    .filter((loop) => loop.every((i) => steps[i] !== undefined && linesOf(steps[i]).every(isLate)))
  if (late.length < LATE_FROM) return []
  const indexes = late.flat()
  const changes = indexes.flatMap((i) => steps[i] ?? []).reduce((sum, step) => sum + stepSize(step), 0)
  return [{ type: 'late-detours', detours: late.length, changes, steps: indexes }]
}

/**
 * What the applied steps and the changes folded into them say: a slot the person keeps moving sessions out of, a
 * calendar whose sessions keep being made longer, detours made late. A change folded into a step points at that step.
 * null below `FINDINGS_FROM` changes: too few to say anything, which is not the same as nothing found.
 */
export function historyFindings(view: HistoryView): Finding[] | null {
  const lines = view.steps.slice(0, view.cursor).flatMap((step, i) => linesOf(step).map((line) => ({ line, step: i })))
  if (lines.length < FINDINGS_FROM) return null
  return [...slots(lines), ...longer(lines), ...lateDetours(view)]
}
