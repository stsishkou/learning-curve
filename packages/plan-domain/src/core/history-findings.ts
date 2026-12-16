import { HOUR, parseLocal, startOfDay, toMinsk, weekday } from './dates'
import { stepSize, type HistoryStep, type HistoryView, type StepLine } from './history'

/** Fewer applied changes than this, the ones folded into a step included, say nothing */
export const FINDINGS_FROM = 20
/** Distinct events moved out of one weekday and part of day */
const SLOT_FROM = 3
/** Changes that made sessions of one calendar longer */
const LONGER_FROM = 3
/** Detours made late */
const LATE_FROM = 2
/** A detour made at or after this hour, Europe/Minsk, is late */
export const LATE_HOUR = 20
const MORNING_UNTIL = 12
const EVENING_FROM = 17

export type DayPart = 'morning' | 'day' | 'evening'

/** What the history says about the person. `steps` index the view's steps, oldest first. */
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

/** Events moved one at a time out of a weekday and part of day into another, by the slot they left */
function slots(lines: readonly Line[]): Finding[] {
  const found = new Map<string, { weekday: number; part: DayPart; uids: Set<string>; steps: number[] }>()
  for (const { line, step } of lines) {
    const { change, was } = line
    if (change.type !== 'event.patch' || !was) continue
    const to = change.patch?.start
    if (to === undefined) continue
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

/** Changes of an event's start or end that left it longer than the slot it had, by calendar */
function longer(lines: readonly Line[]): Finding[] {
  const found = new Map<string, number[]>()
  for (const { line, step } of lines) {
    const { change, was, calendar } = line
    if (change.type !== 'event.patch' || !change.patch || !was || calendar === undefined) continue
    const { start = was.start, end = was.end } = change.patch
    if (length(start, end) <= length(was.start, was.end)) continue
    found.set(calendar, [...(found.get(calendar) ?? []), step])
  }
  return [...found.entries()]
    .filter(([, steps]) => steps.length >= LONGER_FROM)
    .toSorted(([, a], [, b]) => b.length - a.length)
    .map(([calendar, steps]) => ({ type: 'longer', calendar, times: steps.length, steps: sorted(steps) }))
}

const isLate = (line: StepLine) => hourOf(toMinsk(Date.parse(line.at))) >= LATE_HOUR

/** Detours every change of which, the folded ones included, was made at or after `LATE_HOUR` */
function lateDetours({ steps, loops }: HistoryView): Finding[] {
  const late = loops
    .map(([first, last]) => Array.from({ length: last - first + 1 }, (_, i) => first + i))
    .filter((loop) => loop.every((i) => steps[i] !== undefined && linesOf(steps[i]).every(isLate)))
  if (late.length < LATE_FROM) return []
  const indexes = late.flat()
  const changes = indexes.flatMap((i) => steps[i] ?? []).reduce((sum, step) => sum + stepSize(step), 0)
  return [{ type: 'late-detours', detours: late.length, changes, steps: indexes }]
}

/**
 * What the applied steps and the changes folded into them say: a slot the person keeps moving sessions out of, a
 * calendar whose sessions keep being made longer, detours made late. Fewer than `FINDINGS_FROM` changes say nothing.
 * A change folded into a step points at that step.
 */
export function historyFindings(view: HistoryView): Finding[] {
  const lines = view.steps.slice(0, view.cursor).flatMap((step, i) => linesOf(step).map((line) => ({ line, step: i })))
  if (lines.length < FINDINGS_FROM) return []
  return [...slots(lines), ...longer(lines), ...lateDetours(view)]
}
