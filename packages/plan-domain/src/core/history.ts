import { parseChange, type PlanChange } from './changes'
import { splitCounter } from './course-title'
import { parseLocal } from './dates'
import { dayEntries } from './days'
import { emptyEdits, isRecord, parseEdits, type PlanEdits } from './edits'
import { isConnectionId } from './provider'
import { hashText } from './revisions'
import type { Plan } from './types'

/**
 * Past it the oldest step is dropped and the edits after it become the new starting point; a kept oldest step stays,
 * and the first step that is not kept folds into the one after it instead.
 */
export const HISTORY_LIMIT = 100
/** How long roads and cleared steps are kept */
export const HISTORY_KEEP_DAYS = 30
/** Named and automatic points together */
export const KEPT_LIMIT = 20
export const ROADS_LIMIT = 3
/** A step lists at most this many of the changes folded into it, the newest; it still counts them all */
export const INSIDE_LIMIT = 200
/** Touches of one event this close one after another are fidgeting */
export const FIDGET_MINUTES = 5
const MINUTE = 60_000

/**
 * Where a change was made, when not by the person in the planner: the calendar connection it was made in
 * (`isConnectionId`), which a step made before connections names by its app, the app's first connection; or
 * `assistant`, an AI assistant that stored it through the MCP server or the plan's HTTP API.
 */
export type StepSource = string

export const ASSISTANT_SOURCE = 'assistant'

export const isStepSource = (value: unknown): value is StepSource => isConnectionId(value) || value === ASSISTANT_SOURCE

/** Why the planner kept a point by itself: before a re-plan, an update of several changes, a calendar app's edit */
export type AutoPoint = 'replan' | 'update' | 'app'

const isAutoPoint = (value: unknown): value is AutoPoint => value === 'replan' || value === 'update' || value === 'app'

/** A change as the history lists it, without the edits it led to */
export interface StepLine {
  /** When it was made, an ISO instant */
  at: string
  change: PlanChange
  /** Title of the event or name of the calendar it touched, as it was then; empty when it touched neither */
  subject: string
  source?: StepSource | undefined
  /** The calendar it touched, when it touched one event or one calendar */
  calendar?: string | undefined
  /** For a change of an event's time: the slot it left */
  was?: { start: string; end: string } | undefined
}

/** One change in the history, as the viewer shows it. */
export interface HistoryStep extends StepLine {
  /** A point the person named: tidying and the limit keep it */
  name?: string | undefined
  auto?: AutoPoint | undefined
  /** Changes made before this one that the history no longer lists: undoing this step takes them back too */
  folded?: number | undefined
  /** The changes folded into this one, oldest first; fewer than `folded` for a history trimmed before 16 Dec 2026 */
  inside?: StepLine[] | undefined
  /** The event this step put off from its reminder: the next put-off of it joins the step */
  putOff?: string | undefined
}

export interface StoredStep extends HistoryStep {
  /** The edits right after this step */
  edits: PlanEdits
  /** `editsKey(edits)`; a step stored before 16 Dec 2026 has none */
  key?: string | undefined
}

/** Steps that were undone and then written over by a new change, oldest first, with the changes folded into them */
export interface HistoryRoad {
  id: string
  /** When they were written over, an ISO instant */
  at: string
  steps: StepLine[]
}

/** The history as it was before the last tidy, so that its steps can be put back */
export interface HistoryCleared {
  /** When it was tidied, an ISO instant */
  at: string
  origin: PlanEdits
  steps: StoredStep[]
  cursor: number
  /** How many applied steps the tidied history has: the steps after them were recorded since */
  kept: number
  /** How many steps went */
  count: number
  /** How many undone steps at the end it took with no step after them to hold them: put back late, they are a road */
  took: number
}

/** Every change with the edits it led to, so the plan can be moved back and forward. */
export interface PlanHistory {
  version: 1
  /** The edits before the first step */
  origin: PlanEdits
  steps: StoredStep[]
  /** How many steps are applied now; the steps after it were undone and can be redone */
  cursor: number
  /** Newest first, at most `ROADS_LIMIT` */
  roads?: HistoryRoad[]
  cleared?: HistoryCleared
}

export interface HistoryView {
  steps: HistoryStep[]
  cursor: number
  /** `detours()` of the history */
  detours: [number, number][]
  fidgets: number[][]
  roads: HistoryRoad[]
  /**
   * The last tidy while its steps can be put back, with `kept`, the point the tidied steps end at: a fold below it
   * forgets them. Null while the plan stands before that point.
   */
  cleared: { at: string; count: number; kept: number } | null
}

export const isKept = (step: HistoryStep) => step.name !== undefined || step.auto !== undefined

/** How long a slot lasts, in ms */
export const slotLength = (start: string, end: string) => parseLocal(end) - parseLocal(start)

/** How many changes undoing the step takes back */
export const stepSize = (step: HistoryStep) => 1 + (step.folded ?? 0)

/** `stepSize` as an undo counts it before it asks: put-offs of one event in a row are one change to the person */
export const undoSize = (step: HistoryStep) => (step.putOff === undefined ? stepSize(step) : 1)

export const emptyHistory = (origin: PlanEdits = emptyEdits()): PlanHistory => ({
  version: 1,
  origin,
  steps: [],
  cursor: 0,
})

/** What a change is about, read from the plan as it was before the change. */
function subjectOf(plan: Plan, change: PlanChange): string {
  switch (change.type) {
    case 'event.add':
      return change.event.title
    case 'event.patch':
    case 'event.detach':
    case 'event.following':
    case 'event.split':
    case 'event.remove':
    case 'session.finish':
    case 'session.pull':
    case 'session.continue':
      return plan.events.find((e) => e.uid === change.uid)?.title ?? ''
    case 'calendar.save':
    case 'course.add':
      return change.name
    case 'events.add': {
      const [only, ...others] = change.events
      return only && !others.length ? only.title : ''
    }
    case 'plan.rename':
      return change.title
    case 'plan.budget':
    case 'plan.dayLimit':
      return change.hours === null ? '' : String(change.hours)
    case 'plan.studyTime':
    case 'plan.away':
    case 'plan.quiet':
    case 'plan.goodHours':
    case 'plan.streak':
      return ''
    case 'streak.pause':
    case 'week.capacity':
      return change.week
    case 'day.save':
      return change.entry.name ?? ''
    case 'day.remove':
      return dayEntries(plan).find((entry) => entry.id === change.id)?.name ?? change.id.replace(/^holiday-/, '')
    case 'plan.countdown':
      return change.calendar === null ? '' : (plan.calendars.find((c) => c.id === change.calendar)?.name ?? '')
    case 'reviews.plan':
      return splitCounter(change.reviews[0]?.title ?? '').topic
    case 'calendar.remove':
    case 'calendar.clear':
    case 'calendar.hide':
    case 'calendar.labels':
    case 'calendar.finish':
    case 'calendar.exam':
    case 'calendar.aside':
    case 'calendar.pause':
      return plan.calendars.find((c) => c.id === change.id)?.name ?? ''
    case 'label.rename':
      return change.from
    case 'label.hide':
      return change.label
    case 'week.review':
      return change.week
    case 'calendars.order':
    case 'queue.order':
      return ''
    case 'events.shift':
    case 'events.slide':
      return (change.calendars ?? [])
        .map((id) => plan.calendars.find((c) => c.id === id)?.name ?? '')
        .filter(Boolean)
        .join(', ')
    case 'events.move':
      return (change.calendars ?? (change.calendar ? [change.calendar] : []))
        .map((id) => plan.calendars.find((c) => c.id === id)?.name ?? '')
        .filter(Boolean)
        .join(', ')
    case 'events.done': {
      const [only, ...others] = change.uids
      return only && !others.length ? (plan.events.find((e) => e.uid === only)?.title ?? '') : ''
    }
    case 'trash.restore':
    case 'trash.empty':
      return ''
    case 'goal.draft':
    case 'goal.decide': {
      const uids =
        change.type === 'goal.draft'
          ? change.goals.map((g) => g.uid)
          : [...change.keep.map((g) => g.uid), ...change.drop]
      const [only, ...others] = uids
      return only && !others.length ? (plan.events.find((e) => e.uid === only)?.title ?? '') : ''
    }
    default:
      // A new kind of change has to say what it is about, even when that is nothing.
      return change satisfies never
  }
}

/** The calendar of the one event or the one calendar a change touched, read from the plan before it. */
function calendarOf(plan: Plan, change: PlanChange): string | undefined {
  if (change.type === 'event.add') return change.event.calendar
  if ('uid' in change) return plan.events.find((e) => e.uid === change.uid)?.calendar
  return 'id' in change && change.type.startsWith('calendar.') ? change.id : undefined
}

function slotLeft(plan: Plan, change: PlanChange): StepLine['was'] {
  if (change.type !== 'event.patch' || (change.patch?.start === undefined && change.patch?.end === undefined)) {
    return undefined
  }
  const event = plan.events.find((e) => e.uid === change.uid)
  return event ? { start: event.start, end: event.end } : undefined
}

/**
 * A short hash of the edits, the same for the same plan. `weekPlans` is left out: the first change to a begun week
 * freezes its plan, so a change and its reverse leave one more frozen week than there was. Keys are sorted, since
 * parsed edits list them in another order than a change writes them.
 */
function editsKey({ weekPlans: _weekPlans, ...edits }: PlanEdits): string {
  return hashText(
    JSON.stringify(edits, (_key, value: unknown) =>
      isRecord(value) && !Array.isArray(value)
        ? Object.fromEntries(Object.entries(value).toSorted(([a], [b]) => (a < b ? -1 : 1)))
        : value,
    ),
  )
}

/** The history with a `key` on every step, so that a step stored before keys is hashed once, not on every view */
export const withKeys = (history: PlanHistory): PlanHistory =>
  history.steps.every((step) => step.key)
    ? history
    : { ...history, steps: history.steps.map((step) => (step.key ? step : { ...step, key: editsKey(step.edits) })) }

const lineOf = ({ at, change, subject, source, calendar, was }: StepLine): StepLine => ({
  at,
  change,
  subject,
  ...(source ? { source } : {}),
  ...(calendar ? { calendar } : {}),
  ...(was ? { was } : {}),
})

/** The lines a step stands for, oldest first: what was folded into it, then itself */
export const linesOf = (step: HistoryStep): StepLine[] => [...(step.inside ?? []), lineOf(step)]

const REPLANS: ReadonlySet<PlanChange['type']> = new Set(['events.move', 'events.shift', 'events.slide'])

/** The automatic point a step leaves before it */
function pointBefore(step: StepLine): AutoPoint | undefined {
  if (REPLANS.has(step.change.type)) return 'replan'
  return step.source && step.source !== ASSISTANT_SOURCE ? 'app' : undefined
}

function newRoad(undone: StoredStep[], now: number, roads: HistoryRoad[]): HistoryRoad {
  const taken = new Set(roads.map((road) => road.id))
  let id = now.toString(36)
  for (let n = 1; taken.has(id); n++) id = `${now.toString(36)}-${n}`
  return { id, at: new Date(now).toISOString(), steps: undone.flatMap(linesOf) }
}

/** `roads` with the `undone` steps, written over at `now`, as the newest road; at most `ROADS_LIMIT` */
export const withRoad = (roads: HistoryRoad[], undone: StoredStep[], now: number): HistoryRoad[] =>
  undone.length ? [newRoad(undone, now, roads), ...roads].slice(0, ROADS_LIMIT) : roads

/** The steps with at most `KEPT_LIMIT` kept: the oldest automatic marks are taken off first. */
export function withinKeptLimit(steps: StoredStep[]): StoredStep[] {
  let over = steps.filter(isKept).length - KEPT_LIMIT
  return steps.map((step) => {
    if (over <= 0 || step.auto === undefined || step.name !== undefined) return step
    over -= 1
    const { auto: _auto, ...unmarked } = step
    return unmarked
  })
}

/** `next` holding `step` too: the edits after it stay, and undoing it takes `step` back with it */
export const foldInto = (step: StoredStep, next: StoredStep): StoredStep => ({
  ...next,
  folded: (next.folded ?? 0) + stepSize(step),
  // Every view and every save carries the lines: a kept point at the front would otherwise fold without end.
  inside: [...linesOf(step), ...(next.inside ?? [])].slice(-INSIDE_LIMIT),
})

/** A step the limit took, at its index as the list stood then: dropped into the origin, or folded into the next */
interface Removal {
  index: number
  fold: boolean
}

export function withinLimit(
  origin: PlanEdits,
  steps: StoredStep[],
): { origin: PlanEdits; steps: StoredStep[]; removed: Removal[] } {
  let start = origin
  let list = steps
  const removed: Removal[] = []
  while (list.length > HISTORY_LIMIT) {
    const [oldest, ...rest] = list
    if (oldest && !isKept(oldest)) {
      start = oldest.edits
      list = rest
      removed.push({ index: 0, fold: false })
      continue
    }
    const index = list.findIndex((step) => !isKept(step))
    const step = list[index]
    const next = list[index + 1]
    if (!step || !next) break
    list = [...list.slice(0, index), foldInto(step, next), ...list.slice(index + 2)]
    removed.push({ index, fold: true })
  }
  return { origin: start, steps: list, removed }
}

/** What was cleared while it can be put back: from a cursor before the tidied steps end the plan would move */
export const restorable = (history: PlanHistory): HistoryCleared | undefined =>
  history.cleared && history.cursor >= history.cleared.kept ? history.cleared : undefined

/**
 * How many tidied steps are left after the limit took `removed`. undefined once it folded the last of them into a
 * step recorded since: undone to there, the plan would stand on edits that put back has no step for.
 */
function keptAfter(kept: number, removed: Removal[]): number | undefined {
  let left = kept
  for (const { index, fold } of removed) {
    if (fold && index === left - 1) return undefined
    if (index < left) left -= 1
  }
  return left
}

/**
 * The history after one more change. Steps that were undone make way for it and are kept as a road. The step before
 * a re-plan or a calendar app's edit becomes a kept point unless it is one of the same kind. The step before a
 * `mark`ed change (an update) becomes one every time it is not kept yet: no step records that it came from an update.
 * A change made before the end of the tidied steps forgets what the tidy cleared: those steps could no longer be put
 * back under it.
 * A put-off made `again` the same day joins the step of the one before it when nothing came between them.
 */
export function recordChange(
  history: PlanHistory,
  before: Plan,
  change: PlanChange,
  after: PlanEdits,
  source?: StepSource,
  now = Date.now(),
  mark?: AutoPoint,
  putOff?: { uid: string; again: boolean },
): PlanHistory {
  const calendar = calendarOf(before, change)
  const was = slotLeft(before, change)
  const step: StoredStep = {
    at: new Date(now).toISOString(),
    change,
    subject: subjectOf(before, change),
    ...(source ? { source } : {}),
    ...(calendar ? { calendar } : {}),
    ...(was ? { was } : {}),
    ...(putOff ? { putOff: putOff.uid } : {}),
    edits: after,
    key: editsKey(after),
  }
  const applied = history.steps.slice(0, history.cursor)
  const undone = history.steps.slice(history.cursor)
  const roads = withRoad(history.roads ?? [], undone, now)
  const point = mark ?? pointBefore(step)
  const last = applied.at(-1)
  const marked =
    last && point && !isKept(last) && pointBefore(last) !== point
      ? [...applied.slice(0, -1), { ...last, auto: point }]
      : applied
  const tidied = restorable(history)
  const joins =
    last !== undefined &&
    putOff?.again === true &&
    last.putOff === putOff.uid &&
    !isKept(last) &&
    undone.length === 0 &&
    applied.length > (tidied?.kept ?? 0)
  const list = joins ? [...applied.slice(0, -1), foldInto(last, step)] : [...marked, step]
  const { origin, steps, removed } = withinLimit(history.origin, withinKeptLimit(list))
  const kept = tidied && keptAfter(tidied.kept, removed)
  const cleared = tidied && kept !== undefined ? { ...tidied, kept } : undefined
  const { cleared: _cleared, ...rest } = history
  return {
    ...rest,
    origin,
    steps,
    cursor: steps.length,
    ...(roads.length ? { roads } : {}),
    ...(cleared ? { cleared } : {}),
  }
}

/** The edits at a point of the history: 0 is the start, `steps.length` the latest. */
export const historyEdits = (history: PlanHistory, cursor = history.cursor): PlanEdits =>
  (cursor > 0 ? history.steps[cursor - 1]?.edits : undefined) ?? history.origin

export const travel = (history: PlanHistory, cursor: number): PlanHistory => ({
  ...history,
  cursor: Math.max(0, Math.min(history.steps.length, Math.round(cursor))),
})

/** False when the edits were changed past the history, by hand or by another tool: it no longer describes them. */
export const inSync = (history: PlanHistory, edits: PlanEdits) =>
  JSON.stringify(historyEdits(history)) === JSON.stringify(edits)

/**
 * The history once the trash's purge turned the edits at its point, `was`, into `edits`: the point holds them instead,
 * without the key of the edits it had. A history that does not describe `was` is left as it is.
 */
export function afterPurge(history: PlanHistory, was: PlanEdits, edits: PlanEdits): PlanHistory {
  if (!inSync(history, was) || JSON.stringify(was) === JSON.stringify(edits)) return history
  const index = history.cursor - 1
  const step = history.steps[index]
  if (!step) return { ...history, origin: edits }
  const { key: _key, ...rest } = step
  return { ...history, steps: history.steps.with(index, { ...rest, edits }) }
}

/**
 * Runs of applied steps that end on the edits they began with: `[first, last]` step indexes from 0. An outer run takes
 * an inner one in. Edits that differ only in the weeks they froze (`weekPlans`) count as the same, so a caller that
 * drops a detour must keep the edits of its last step.
 */
export function detours(history: PlanHistory): [number, number][] {
  const applied = history.steps.slice(0, history.cursor)
  // The edits before step i are at i, the edits after it at i + 1.
  const keys = [editsKey(history.origin), ...applied.map((step) => step.key ?? editsKey(step.edits))]
  const found: [number, number][] = []
  let first = 0
  while (first < applied.length) {
    const last = keys.lastIndexOf(keys[first] ?? '') - 1
    if (last > first) {
      found.push([first, last])
      first = last + 1
    } else first += 1
  }
  return found
}

/**
 * Runs of two or more applied steps on one event, each within `FIDGET_MINUTES` of the touch before it, none from an
 * app: indexes, oldest first
 */
export function fidgets(history: PlanHistory): number[][] {
  const runs: number[][] = []
  let run: number[] = []
  let previous: { uid: string; at: number } | undefined
  for (const [index, step] of history.steps.slice(0, history.cursor).entries()) {
    const uid = step.source || !('uid' in step.change) ? undefined : step.change.uid
    const at = Date.parse(step.at)
    if (uid !== undefined && previous?.uid === uid && at - previous.at <= FIDGET_MINUTES * MINUTE) run.push(index)
    else {
      if (run.length > 1) runs.push(run)
      run = uid === undefined ? [] : [index]
    }
    previous = uid === undefined ? undefined : { uid, at }
  }
  if (run.length > 1) runs.push(run)
  return runs
}

/** A slot an event left */
export interface TrailStop {
  /** When the event left it, an ISO instant */
  at: string
  start: string
  end: string
}

/**
 * The slots the event `uid` was moved out of in the applied steps and the changes folded into them, oldest first. A
 * change that left it longer or shorter resized it in place: only a new start with the same length moved it.
 */
const movesOf = (view: HistoryView, uid: string): TrailStop[] =>
  view.steps
    .slice(0, view.cursor)
    .flatMap(linesOf)
    .flatMap(({ at, change, was }) => {
      if (!was || change.type !== 'event.patch' || change.uid !== uid || !change.patch) return []
      const { start, end = was.end } = change.patch
      const moved = start !== undefined && start !== was.start
      return moved && slotLength(start, end) === slotLength(was.start, was.end)
        ? [{ at, start: was.start, end: was.end }]
        : []
    })

/** The slots the event `uid` left, newest first, from steps and their `inside`; the same slot once */
export function sessionTrail(view: HistoryView, uid: string): TrailStop[] {
  const seen = new Set<string>()
  return movesOf(view, uid)
    .toReversed()
    .filter(({ start, end }) => {
      const slot = `${start} ${end}`
      if (seen.has(slot)) return false
      seen.add(slot)
      return true
    })
}

/** How many applied changes moved the event `uid`, back to a slot it had included */
export const sessionMoves = (view: HistoryView, uid: string): number => movesOf(view, uid).length

const shownStep = ({ name, auto, folded, inside, putOff, ...step }: StoredStep): HistoryStep => ({
  ...lineOf(step),
  ...(name === undefined ? {} : { name }),
  ...(auto ? { auto } : {}),
  ...(folded ? { folded } : {}),
  ...(inside?.length ? { inside } : {}),
  ...(putOff === undefined ? {} : { putOff }),
})

export function historyView(history: PlanHistory): HistoryView {
  const cleared = restorable(history)
  return {
    cursor: history.cursor,
    steps: history.steps.map(shownStep),
    detours: detours(history),
    fidgets: fidgets(history),
    roads: history.roads ?? [],
    cleared: cleared ? { at: cleared.at, count: cleared.count, kept: cleared.kept } : null,
  }
}

function parseLine(raw: unknown): StepLine {
  if (!isRecord(raw) || typeof raw.at !== 'string') throw new Error('malformed step')
  const { was } = raw
  return lineOf({
    at: raw.at,
    change: parseChange(raw.change),
    subject: typeof raw.subject === 'string' ? raw.subject : '',
    ...(isStepSource(raw.source) ? { source: raw.source } : {}),
    ...(typeof raw.calendar === 'string' ? { calendar: raw.calendar } : {}),
    ...(isRecord(was) && typeof was.start === 'string' && typeof was.end === 'string'
      ? { was: { start: was.start, end: was.end } }
      : {}),
  })
}

/** The lines that read, without the others: a bad folded line or line of a road must not cost the steps around it */
const parseLines = (raw: unknown): StepLine[] =>
  Array.isArray(raw)
    ? raw.flatMap((line: unknown) => {
        try {
          return [parseLine(line)]
        } catch {
          return []
        }
      })
    : []

function parseStep(raw: unknown): StoredStep {
  if (!isRecord(raw)) throw new Error('malformed step')
  const name = typeof raw.name === 'string' ? raw.name.trim() : ''
  const inside = parseLines(raw.inside)
  return {
    ...parseLine(raw),
    ...(name ? { name } : {}),
    ...(isAutoPoint(raw.auto) ? { auto: raw.auto } : {}),
    ...(typeof raw.folded === 'number' && Number.isInteger(raw.folded) && raw.folded > 0 ? { folded: raw.folded } : {}),
    ...(inside.length ? { inside } : {}),
    ...(typeof raw.putOff === 'string' ? { putOff: raw.putOff } : {}),
    edits: parseEdits(raw.edits),
    ...(typeof raw.key === 'string' && raw.key ? { key: raw.key } : {}),
  }
}

function parseRoad(raw: unknown): HistoryRoad[] {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.at !== 'string') return []
  const steps = parseLines(raw.steps)
  return steps.length ? [{ id: raw.id, at: raw.at, steps }] : []
}

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0

/** `length`: how many steps the history has, which the tidied ones are among */
function parseCleared(raw: unknown, length: number): HistoryCleared | undefined {
  if (!isRecord(raw) || typeof raw.at !== 'string' || !Array.isArray(raw.steps)) return undefined
  const { at, cursor, kept, count, took } = raw
  try {
    const steps = raw.steps.map((step: unknown) => parseStep(step))
    if (!isCount(cursor) || cursor > steps.length || !isCount(kept) || kept > cursor || kept > length) return undefined
    if (!isCount(count) || count === 0) return undefined
    const tail = isCount(took) && took <= steps.length - cursor ? took : 0
    return { at, origin: parseEdits(raw.origin), steps, cursor, kept, count, took: tail }
  } catch {
    return undefined
  }
}

/**
 * Reads a history from untrusted input. A malformed step gives an empty one; a malformed road, folded line or record
 * of a tidy is left out.
 */
export function parseHistory(value: unknown): PlanHistory {
  if (!isRecord(value) || !Array.isArray(value.steps)) return emptyHistory()
  try {
    const steps = value.steps.map((raw: unknown) => parseStep(raw))
    const roads = Array.isArray(value.roads)
      ? value.roads.flatMap((raw: unknown) => parseRoad(raw)).slice(0, ROADS_LIMIT)
      : []
    const cleared = parseCleared(value.cleared, steps.length)
    const history: PlanHistory = {
      version: 1,
      origin: parseEdits(value.origin),
      steps,
      cursor: 0,
      ...(roads.length ? { roads } : {}),
      ...(cleared ? { cleared } : {}),
    }
    return travel(history, typeof value.cursor === 'number' ? value.cursor : steps.length)
  } catch {
    return emptyHistory()
  }
}
