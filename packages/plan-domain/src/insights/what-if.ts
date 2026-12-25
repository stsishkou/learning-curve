import type { BusyBlock } from '../core/busy'
import type { PlanChange } from '../core/changes'
import { applyChange } from '../core/changes'
import { addDays, DAY, mondayOf, parseLocal, ymd } from '../core/dates'
import { deadlineChange, examOf } from '../core/deadlines'
import { diffPlans } from '../core/diff'
import { applyEdits, emptyEdits, hiddenCalendarIds, isRecord, type PlanEdits } from '../core/edits'
import { occurrences } from '../core/occurrences'
import { placeOnward } from '../core/place-onward'
import { isSession } from '../core/progress'
import type { Plan, SessionMove } from '../core/types'
import { weekBudget, weeklyHours } from '../core/weekly-hours'
import { fitWeeks } from './capacity'
import { calendarLanes, type CalendarLane } from './lanes'
import { finishOdds } from './odds'
import { comingSessions, lengthOf, oneByOne, onMeeting } from './one-by-one'
import { courseTarget, gapTo } from './schedule'

/**
 * One thing a person asks "what if" about. Each is a small value, and `leverChanges` turns it into ordinary changes
 * of the plan (WIF-levers).
 */
export type WhatIfLever =
  /** `perWeek` hours of study a week, from the day `from` (the day it is asked when left out) */
  | { kind: 'hours'; perWeek: number; from?: string | undefined }
  /** Days off study from `from` to `to`, both included */
  | { kind: 'off'; from: string; to: string }
  /** The weeks from `from` to `to` at `share` (0.05 to 1) of their hours */
  | { kind: 'lighter'; from: string; to: string; share: number }
  /** The course `calendar` set aside */
  | { kind: 'aside'; calendar: string }
  /** The deadline of the course `calendar` on the day `day` */
  | { kind: 'deadline'; calendar: string; day: string }
  /** The courses one after another instead of side by side */
  | { kind: 'queue' }

/** The most levers one scenario stacks */
export const WHAT_IF_LEVERS_MOST = 4

/** The weeks a lowered week or a lighter stretch reaches past the last open session */
const SLACK_WEEKS = 12
const WEEKS_MOST = 52
const SHARE_STEP = 0.05
const HOURS_STEP = 0.5

const isDay = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && ymd(parseLocal(`${value}T00:00`)) === value

/** A lever that cannot be made of what the plan has, with why, in the words a person reads */
export interface LeftOut {
  /** The lever's place in the list, from 0 */
  index: number
  reason: 'more-hours' | 'in-the-past' | 'unknown-course' | 'no-change' | 'exam' | 'already-aside'
}

export interface Scenario {
  /** The changes that make the levers real, in order: `previewUpdate` or storing them gives `after` */
  changes: PlanChange[]
  after: Plan
  left: LeftOut[]
}

/** Levers from untrusted input; throws the reason. Several of one kind are allowed. */
export function parseLevers(input: unknown): WhatIfLever[] {
  if (!Array.isArray(input) || input.length === 0) throw new Error('A scenario needs at least one lever')
  if (input.length > WHAT_IF_LEVERS_MOST) throw new Error(`A scenario has at most ${WHAT_IF_LEVERS_MOST} levers`)
  return input.map((raw: unknown, index): WhatIfLever => {
    const where = `Lever ${index + 1}`
    if (!isRecord(raw)) throw new Error(`${where} must be an object`)
    const { kind } = raw
    const day = (key: string): string => {
      const value = raw[key]
      if (!isDay(value)) throw new Error(`${where}: ${key} must look like 2026-11-23`)
      return value
    }
    const course = (): string => {
      if (typeof raw.calendar !== 'string' || !raw.calendar) throw new Error(`${where}: a course is required`)
      return raw.calendar
    }
    switch (kind) {
      case 'hours': {
        const { perWeek } = raw
        if (typeof perWeek !== 'number' || !(perWeek >= 0.5 && perWeek <= 80) || perWeek % HOURS_STEP !== 0) {
          throw new Error(`${where}: perWeek is hours from 0.5 to 80, in halves`)
        }
        return raw.from === undefined ? { kind, perWeek } : { kind, perWeek, from: day('from') }
      }
      case 'off': {
        const [from, to] = [day('from'), day('to')]
        if (to < from) throw new Error(`${where}: to is before from`)
        if (parseLocal(`${to}T00:00`) - parseLocal(`${from}T00:00`) > 120 * DAY) {
          throw new Error(`${where}: time off is at most 120 days`)
        }
        return { kind, from, to }
      }
      case 'lighter': {
        const [from, to] = [day('from'), day('to')]
        const { share } = raw
        if (to < from) throw new Error(`${where}: to is before from`)
        if (typeof share !== 'number' || !(share >= SHARE_STEP - 1e-9 && share <= 1 + 1e-9)) {
          throw new Error(`${where}: share is 0.05 to 1`)
        }
        return { kind, from, to, share: Math.round(share / SHARE_STEP) * SHARE_STEP }
      }
      case 'aside':
        return { kind, calendar: course() }
      case 'deadline':
        return { kind, calendar: course(), day: day('day') }
      case 'queue':
        return { kind }
      default:
        throw new Error(`${where}: kind is hours, off, lighter, aside, deadline or queue`)
    }
  })
}

const mondays = (from: string, to: string): number[] => {
  const out: number[] = []
  for (let monday = mondayOf(parseLocal(`${from}T00:00`)); monday <= parseLocal(`${to}T00:00`); monday += 7 * DAY) {
    out.push(monday)
  }
  return out
}

/** The last day an open session of the plan stands on, plus room for what the levers push later. */
const horizon = (plan: Plan, from: string): string => {
  const last = plan.events
    .filter((e) => isSession(e) && !e.done)
    .reduce((day, e) => (e.start > day ? e.start : day), '')
  const end = addDays(last ? last.slice(0, 10) : from, SLACK_WEEKS * 7)
  const cap = addDays(from, WEEKS_MOST * 7)
  return end < cap ? end : cap
}

/**
 * Sessions of the weeks a lever made hold more than they may (a lowered capacity, or days it moved work into) go
 * on to the nearest free slots, as the free-slot placer finds them (CAP-week-hard). A week that was over already and
 * got no worse is left as the person had it.
 */
function settle(before: Plan, after: Plan, busy: BusyBlock[], now: number): PlanChange[] {
  const was = weeklyHours(before)
  const weeks = Object.entries(weeklyHours(after)).flatMap(([week, hours]) => {
    const monday = parseLocal(`${week}T00:00`)
    if (monday + 7 * DAY <= now) return []
    const room = weekBudget(after, monday)
    const worse = room < weekBudget(before, monday) - 1e-9 || hours > (was[week] ?? 0) + 1e-9
    return hours > room + 1e-9 && worse ? [monday] : []
  })
  if (!weeks.length) return []
  const moves = inCourseOrder(after, fitWeeks(after, weeks, now, busy).sessionMoves, now, busy)
  return moves.length ? [{ type: 'events.move', moves }] : []
}

/**
 * The same places, handed out so that each course that gave up sessions keeps its order (WIF-order): what leaves a
 * week lands past the sessions that follow it in the course, which then move up a place each.
 */
function inCourseOrder(plan: Plan, moves: readonly SessionMove[], now: number, busy: BusyBlock[]): SessionMove[] {
  const to = new Map(moves.filter((move) => move.day === undefined).map((move) => [move.uid, move]))
  const out = moves.filter((move) => move.day !== undefined)
  const courses = new Set(plan.events.filter((e) => to.has(e.uid)).map((e) => e.calendar))
  for (const calendar of courses) {
    // A session left standing on a meeting keeps that place: it is not one to hand to another (WIF-busy).
    const sessions = comingSessions(plan, calendar, now).filter((e) => to.has(e.uid) || !onMeeting(e, busy))
    const places = sessions
      .map((e) => to.get(e.uid) ?? { uid: e.uid, start: e.start, end: e.end })
      .toSorted((a, b) => a.start.localeCompare(b.start))
    for (const event of sessions) {
      const at = places.findIndex((place) => lengthOf(place) === lengthOf(event))
      const [place] = at === -1 ? [] : places.splice(at, 1)
      if (place && place.start !== event.start) out.push({ uid: event.uid, start: place.start, end: place.end })
      to.delete(event.uid)
    }
  }
  // A review keeps the place it was given: it follows days, not parts.
  return [...out, ...to.values()]
}

/**
 * Sessions a lever moved onto a meeting of another calendar go on to the next free slot after it: a slide past days
 * off knows the plan alone (WIF-busy). A session that stood on a meeting already is left as the person had it.
 */
function clearMeetings(before: Plan, after: Plan, busy: BusyBlock[]): PlanChange[] {
  const timed = busy.filter((block) => !block.allDay)
  if (!timed.length) return []
  const was = new Map(before.events.map((e) => [e.uid, e.start]))
  const moved = after.events.filter((e) => isSession(e) && !e.done && was.has(e.uid) && was.get(e.uid) !== e.start)
  const moves: SessionMove[] = []
  let standing = after
  for (const event of moved) {
    const [session] = occurrences(
      { ...after, events: [event] },
      parseLocal(event.start),
      parseLocal(event.end),
      new Set(),
    )
    if (!session || !timed.some((block) => block.s < session.e && block.e > session.s)) continue
    const [move] = placeOnward(standing, [session], session.s, busy).sessionMoves
    if (!move) continue
    moves.push(move)
    standing = {
      ...standing,
      events: standing.events.map((e) => (e.uid === move.uid ? { ...e, start: move.start, end: move.end } : e)),
    }
  }
  return moves.length ? [{ type: 'events.move', moves }] : []
}

/**
 * The changes that make `lever` real on `plan`, using what the plan has: the weekly budget, a week's capacity, days
 * off, a course set aside, a deadline, and the free-slot placer for the sessions a lower week or a day off pushes
 * out. A lever it cannot make says why in `left`.
 */
function leverChanges(
  plan: Plan,
  lever: WhatIfLever,
  now: number,
  busy: BusyBlock[],
): PlanChange[] | LeftOut['reason'] {
  const today = ymd(now)
  switch (lever.kind) {
    case 'hours': {
      // More hours moves no session by itself: nothing here pulls work ahead, so the dates would not change.
      if (lever.perWeek >= plan.meta.weeklyBudgetHours) return 'more-hours'
      const from = lever.from ?? today
      if (from <= ymd(mondayOf(now) + 6 * DAY)) return [{ type: 'plan.budget', hours: lever.perWeek }]
      return mondays(from, horizon(plan, from)).map((monday): PlanChange => ({
        type: 'week.capacity',
        week: ymd(monday),
        capacity: { hours: lever.perWeek },
      }))
    }
    case 'off': {
      if (lever.to < today) return 'in-the-past'
      const from = lever.from < today ? today : lever.from
      return [
        {
          type: 'day.save',
          entry: { id: `what-if-${from}-${lever.to}`, kind: 'vacation', from, to: lever.to },
          slide: true,
        },
      ]
    }
    case 'lighter': {
      if (lever.to < today) return 'in-the-past'
      if (lever.share >= 1 - 1e-9) return 'no-change'
      return mondays(lever.from < today ? today : lever.from, lever.to).map((monday): PlanChange => ({
        type: 'week.capacity',
        week: ymd(monday),
        capacity: { share: lever.share },
      }))
    }
    case 'aside': {
      const known = plan.calendars.some((c) => c.id === lever.calendar)
      if (!known) return 'unknown-course'
      const open = plan.events.some((e) => e.calendar === lever.calendar && isSession(e) && !e.done)
      return open ? [{ type: 'calendar.aside', id: lever.calendar, aside: true }] : 'already-aside'
    }
    case 'deadline': {
      if (!plan.calendars.some((c) => c.id === lever.calendar)) return 'unknown-course'
      // An exam's day is not the person's to move (FO-levers).
      if (examOf(plan, lever.calendar)) return 'exam'
      const change = deadlineChange(plan, lever.calendar, lever.day)
      return change ? [change] : 'no-change'
    }
    case 'queue': {
      const moves = oneByOne(plan, now, busy)
      return moves.length ? [{ type: 'events.move', moves }] : 'no-change'
    }
    default:
      return lever satisfies never
  }
}

/**
 * The scenario the levers make on `plan`: each lever's changes in turn, over the plan the ones before it left, then the
 * sessions its lower weeks or days off push out moved on by the free-slot placer. No placing rule is new. `from` is
 * the generated plan and the edits `plan` was made of, as `previewUpdate` takes them, and `busy` the time taken in the
 * person's other calendars. Levers that cannot be made are
 * named in `left` and change nothing (WIF-left-out); nothing is stored.
 */
export function whatIfScenario(
  plan: Plan,
  levers: readonly WhatIfLever[],
  now: number,
  from?: { base: Plan; edits: PlanEdits; busy?: BusyBlock[] },
): Scenario {
  const base = from?.base ?? plan
  let edits = from?.edits ?? emptyEdits()
  let standing = plan
  const changes: PlanChange[] = []
  const left: LeftOut[] = []
  for (const [index, lever] of levers.entries()) {
    const made = leverChanges(standing, lever, now, from?.busy ?? [])
    if (typeof made === 'string') {
      left.push({ index, reason: made })
      continue
    }
    let step = edits
    const own: PlanChange[] = []
    try {
      for (const change of made) {
        step = applyChange(base, step, change, now)
        own.push(change)
      }
    } catch {
      left.push({ index, reason: 'no-change' })
      continue
    }
    const busy = from?.busy ?? []
    for (const settling of [clearMeetings, settle]) {
      for (const change of settling(standing, applyEdits(base, step).plan, busy, now)) {
        step = applyChange(base, step, change, now)
        own.push(change)
      }
    }
    edits = step
    changes.push(...own)
    standing = applyEdits(base, edits).plan
  }
  return { changes, after: standing, left }
}

/** A course's finish and chance in one plan */
export interface WhatIfSide {
  /** The day of its last session that is not skipped; null when it has nothing left, or is set aside */
  finish: string | null
  /** The deadline, else the planned finish, `YYYY-MM-DD` */
  target: string | null
  /** Days to spare before the target, below 0 after it; null without a target or a finish */
  spare: number | null
  /** The chance in whole percent (`FinishOdds.percent`); null with thin history or no deadline */
  percent: number | null
}

export interface WhatIfRow {
  calendar: string
  name: string
  now: WhatIfSide
  after: WhatIfSide
  /** Days the finish moves, later above 0; null when either finish is missing */
  days: number | null
  /** The course is set aside in the scenario */
  aside: boolean
  /** The deadline is not the same day in the two plans */
  deadlineMoved: boolean
}

export interface WhatIfReport {
  rows: WhatIfRow[]
  /** Sessions the scenario puts in another slot or removes from the plan */
  moved: number
  /** Whole percent are shown only from enough worked weeks (`FinishOdds.percent`) */
  chances: boolean
}

const percentOf = (odds: ReturnType<typeof finishOdds>, id: string) =>
  odds.find((o) => o.calendar === id)?.percent ?? null

const side = (plan: Plan, lane: CalendarLane | undefined, percent: number | null): WhatIfSide => {
  const target = lane ? courseTarget(plan, lane.calendar.id) : null
  const finish = lane?.finish ?? null
  return {
    finish,
    target: target?.day ?? null,
    spare: target && finish ? gapTo(target, finish) : null,
    percent,
  }
}

/**
 * What the scenario does to each course that still has work ahead: its finish and chance now and then, and the days
 * between (WIF-dates, WIF-chance). The chances come from one seed, as the forecast's (FO-method), without the advice.
 */
export function whatIfReport(plan: Plan, after: Plan, levers: readonly WhatIfLever[], now: number): WhatIfReport {
  const lanesNow = calendarLanes(plan, now, hiddenCalendarIds(plan))
  const lanesThen = calendarLanes(after, now, hiddenCalendarIds(after))
  const oddsNow = finishOdds(plan, now, { advice: false })
  const oddsThen = finishOdds(after, now, { advice: false })
  const asides = new Set(levers.flatMap((lever) => (lever.kind === 'aside' ? [lever.calendar] : [])))
  const rows = lanesNow
    .filter((lane) => lane.openFrom !== null)
    .map((lane): WhatIfRow => {
      const id = lane.calendar.id
      const aside = asides.has(id)
      const there = lanesThen.find((l) => l.calendar.id === id)
      const was = side(plan, lane, percentOf(oddsNow, id))
      const will = aside
        ? { finish: null, target: was.target, spare: null, percent: null }
        : side(after, there, percentOf(oddsThen, id))
      return {
        calendar: id,
        name: lane.calendar.name,
        now: was,
        after: will,
        days:
          was.finish && will.finish
            ? Math.round((parseLocal(`${will.finish}T00:00`) - parseLocal(`${was.finish}T00:00`)) / DAY)
            : null,
        aside,
        deadlineMoved: was.target !== will.target,
      }
    })
  const diff = diffPlans(plan, after)
  return {
    rows,
    moved: diff.changed.length + diff.removed.length,
    chances: rows.some((row) => row.now.percent !== null || row.after.percent !== null),
  }
}

/**
 * A lever as the one word a link carries to open the sandbox with it filled in (`?whatIf=`): the two the forecast's
 * advice makes, a later date and a course set aside (WIF-advice), and the two of the check before courses start, fewer
 * hours from a day and one course after another (WIF-start-check).
 */
export function leverHandOver(lever: WhatIfLever): string | null {
  switch (lever.kind) {
    case 'aside':
      return `aside:${lever.calendar}`
    case 'deadline':
      return `deadline:${lever.calendar}:${lever.day}`
    case 'hours':
      return lever.from === undefined ? null : `hours:${lever.perWeek}:${lever.from}`
    case 'queue':
      return 'queue'
    case 'off':
    case 'lighter':
      return null
    default:
      return lever satisfies never
  }
}

/** The lever a hand-over names; null for any other text, which a link must not be able to make into more. */
export function leverOfHandOver(text: string): WhatIfLever | null {
  if (text === 'queue') return { kind: 'queue' }
  const [kind = '', ...rest] = text.split(':')
  const day = rest.at(-1)
  const about = rest.slice(0, -1).join(':')
  try {
    if (kind === 'aside' && rest.length) return { kind, calendar: rest.join(':') }
    if (kind === 'hours') return parseLevers([{ kind, perWeek: Number(about), from: day }])[0] ?? null
    if (kind === 'deadline') return parseLevers([{ kind, calendar: about, day }])[0] ?? null
  } catch {
    return null
  }
  return null
}
