import { HOUR, parseLocal } from '../core/dates'
import type { PlanEvent } from '../core/types'
import type { LpConstraint, LpModel, LpTerm, LpVariable } from './lp'
import { courseRequest, coursesOf } from './request'
import { roomFor, type Room } from './room'
import type { RebalanceRequest } from './types'

const hoursOf = (e: PlanEvent) => (parseLocal(e.end) - parseLocal(e.start)) / HOUR
/** The room a session takes: its length rounded up to the half-hour grid */
const roomOf = (e: PlanEvent) => Math.ceil(hoursOf(e) * 2 - 1e-9) / 2
const term = (v: string, c = 1): LpTerm => ({ v, c })
const EPSILON = 1e-9
/** Study days the model keeps after the furthest day a session aims at, so the levels after the rhythm can move */
const MARGIN = 10
/** Halvings of the gap when looking for the slowest rhythm that meets a deadline: far finer than a day */
const HALVINGS = 40
const placedCount = (days: (number | null)[]) => days.filter((d) => d !== null).length

/** The room a placement takes: hours of room by day index, the days with a lab, hours by week */
export interface Taken {
  used: Map<number, number>
  labs: Set<number>
  weeks: Map<string, number>
}

/** Sittings of a split session after its first, by uid: each aims at the day of the one before it */
export type Joined = ReadonlySet<string>
const NONE_JOINED: Joined = new Set()

/** `taken` with the sessions on the days (indices) given added to it. */
function take(taken: Taken, room: Room, sessions: PlanEvent[], days: (number | null)[]): Taken {
  const used = new Map(taken.used)
  const labs = new Set(taken.labs)
  const weeks = new Map(taken.weeks)
  for (const [i, e] of sessions.entries()) {
    const day = room.days.find((d) => d.index === days[i])
    if (!day) continue
    const own = room.own.get(e.uid)
    if (!(own?.outside && own.day === day.day)) used.set(day.index, (used.get(day.index) ?? 0) + roomOf(e))
    if (e.kind === 'lab') labs.add(day.index)
    weeks.set(day.week, (weeks.get(day.week) ?? 0) + hoursOf(e))
  }
  return { used, labs, weeks }
}
const NOTHING_TAKEN: Taken = { used: new Map(), labs: new Set(), weeks: new Map() }

/**
 * Sessions in order, each on the first study day it fits from where a rhythm puts it. The rhythm starts at study day
 * `anchor` (a position in `room.days`) and puts each session `gap` study days after the one before it; a fraction
 * carries over, so a gap of 2/3 gives two sessions, one, two, one. A session fits by the model's own rules: the day's
 * room (or its own day, for a session outside the study hours), one lab a day, and the week's room unless going over
 * is allowed. When a session has to wait for room, the rhythm starts again from the day it lands on: a stretch
 * without room is never made up for with a crunch after it.
 *
 * `taken` is the room courses of a higher priority already use. A sitting in `joined` belongs to the session before
 * it: it aims at that one's day and does not move the rhythm on. `aims` puts a session at a study day of its own (a
 * position in `room.days`) in place of the rhythm's; null leaves it to the rhythm.
 *
 * Returns the index of each session's day, or null for a session that finds none; the sessions after it find none
 * either, as the model leaves out only the tail of a course.
 */
export function rhythmDays(
  room: Room,
  sessions: PlanEvent[],
  request: RebalanceRequest,
  gap: number,
  anchor = 0,
  taken: Taken = NOTHING_TAKEN,
  joined: Joined = NONE_JOINED,
  aims?: readonly (number | null)[],
): (number | null)[] {
  const used = new Map(taken.used)
  const labs = new Set(taken.labs)
  const weeks = new Map(taken.weeks)
  const out: (number | null)[] = []
  let previous = 0
  let next = anchor
  for (const [i, e] of sessions.entries()) {
    const own = room.own.get(e.uid)
    const keep = own?.outside ? own.day : null
    const continues = joined.has(e.uid) && out.length > 0
    const aim = continues ? previous : (aims?.[i] ?? Math.floor(next + EPSILON))
    const at =
      out.at(-1) === null
        ? -1
        : room.days.findIndex((d, k) => {
            if (k < Math.max(previous, aim)) return false
            const outside = d.day === keep
            const lab = e.kind !== 'lab' || ((outside || d.lab) && !labs.has(d.index))
            const fits = outside || (used.get(d.index) ?? 0) + roomOf(e) <= d.cap + EPSILON
            const week =
              (request.overBudget && room.weeks.get(d.week)?.capped !== true) ||
              (weeks.get(d.week) ?? 0) + hoursOf(e) <= (room.weeks.get(d.week)?.left ?? 0) + EPSILON
            return lab && fits && week
          })
    const day = room.days[at]
    if (!day) {
      out.push(null)
      continue
    }
    if (continues) next = at === aim ? next : at + gap
    else next = (at === aim ? next : at) + gap
    previous = at
    if (day.day !== keep) used.set(day.index, (used.get(day.index) ?? 0) + roomOf(e))
    if (e.kind === 'lab') labs.add(day.index)
    weeks.set(day.week, (weeks.get(day.week) ?? 0) + hoursOf(e))
    out.push(day.index)
  }
  return out
}

/**
 * The earliest study day (its index) each session can reach, or null for none: the rhythm without a gap, each
 * session on the first day from the one before it where it fits.
 *
 * In any placement the model allows, no session is earlier than this: the sessions before it are each no earlier
 * than theirs, so on every day it skips they would leave it even less room. The model builds nothing before it.
 * Towards a deadline it is also the most sessions that can finish in time.
 */
export const earliestDays = (
  room: Room,
  sessions: PlanEvent[],
  request: RebalanceRequest,
  taken: Taken = NOTHING_TAKEN,
  joined: Joined = NONE_JOINED,
): (number | null)[] => rhythmDays(room, sessions, request, 0, 0, taken, joined)

/**
 * The earliest placement with each week's sessions spread over that week's days: the `j`-th of `k` sessions aims at
 * the middle of its share of the days, `(2j − 1) / 2k` of the way along, and takes the first day from there where it
 * fits. Every week keeps its sessions, so no week gets heavier and the course ends in the same week; the last week
 * is left as it is, so the course ends on the same day. A week with a sitting or a session kept outside the study
 * hours, or one whose sessions do not all fit when spread, is left as it is too.
 */
function spreadInWeeks(
  room: Room,
  sessions: PlanEvent[],
  earliest: (number | null)[],
  taken: Taken,
  joined: Joined,
): (number | null)[] {
  const byIndex = new Map(room.days.map((d) => [d.index, d]))
  const weekOf = (index: number | null | undefined) =>
    typeof index === 'number' ? byIndex.get(index)?.week : undefined
  const lastWeek = weekOf(earliest.findLast((index) => index !== null))
  const out = [...earliest]
  const used = new Map(taken.used)
  const labs = new Set(taken.labs)
  let from = 0
  while (from < sessions.length) {
    const week = weekOf(earliest[from])
    // A session without a day stands alone, so the sessions after it are still looked at one by one.
    const start = from
    const other = earliest.findIndex((index, k) => k > start && (week === undefined || weekOf(index) !== week))
    const to = other === -1 ? sessions.length : other
    const group = sessions.slice(from, to)
    const days = room.days.filter((d) => d.week === week)
    const plain = group.every((e) => !joined.has(e.uid) && room.own.get(e.uid)?.outside !== true)
    const spread: number[] = []
    if (week !== undefined && week !== lastWeek && plain && days.length > 1) {
      const held = new Map(used)
      const labbed = new Set(labs)
      let previous = 0
      for (const [j, e] of group.entries()) {
        const aim = Math.floor(((2 * j + 1) * days.length) / (2 * group.length))
        const at = days.findIndex(
          (d, k) =>
            k >= Math.max(aim, previous) &&
            (e.kind !== 'lab' || (d.lab && !labbed.has(d.index))) &&
            (held.get(d.index) ?? 0) + roomOf(e) <= d.cap + EPSILON,
        )
        const day = days[at]
        if (!day) break
        previous = at
        held.set(day.index, (held.get(day.index) ?? 0) + roomOf(e))
        if (e.kind === 'lab') labbed.add(day.index)
        spread.push(day.index)
      }
    }
    for (const [j, e] of group.entries()) {
      const index = spread.length === group.length ? (spread[j] ?? null) : (earliest[from + j] ?? null)
      out[from + j] = index
      if (index === null) continue
      if (!(room.own.get(e.uid)?.outside === true && room.own.get(e.uid)?.day === byIndex.get(index)?.day)) {
        used.set(index, (used.get(index) ?? 0) + roomOf(e))
      }
      if (e.kind === 'lab') labs.add(index)
    }
    from = to
  }
  return out
}

/**
 * The study day each session aims at (its index), null for a session the rhythm cannot place.
 *
 * - At a rhythm: the rhythm asked for, from the course's first session: one every `1 / perDay` study days. A
 *   re-balance changes the rhythm, not where the course starts; a first session already past starts again today.
 * - Towards a deadline: the slowest such rhythm that still has every session before the deadline, found by halving
 *   the gap. It starts at the course's first session too. It keeps to the budget whenever that still finishes in
 *   time, as going over serves only to be in time. When even the earliest placement cannot finish in time, the
 *   targets are that placement with each week's sessions spread over its days (`spreadInWeeks`): nothing finishes
 *   sooner, and a week that must hold five sessions need not hold three of them on Monday.
 */
export function targetDays(
  room: Room,
  sessions: PlanEvent[],
  request: RebalanceRequest,
  taken: Taken = NOTHING_TAKEN,
  joined: Joined = NONE_JOINED,
): (number | null)[] {
  const rhythm = (rules: RebalanceRequest, gap: number, anchor = 0) =>
    rhythmDays(room, sessions, rules, gap, anchor, taken, joined)
  const earliestOf = (rules: RebalanceRequest) => rhythm(rules, 0)
  const [opening] = sessions
  const first = opening ? (room.own.get(opening.uid)?.day ?? opening.start.slice(0, 10)) : ''
  const anchor = Math.max(
    0,
    room.days.findIndex((d) => d.day >= first),
  )
  if (request.target.mode === 'rhythm') return rhythm(request, 1 / request.target.perDay, anchor)

  const { deadline } = room
  if (deadline === null) return earliestOf(request)
  const dayOf = new Map(room.days.map((d) => [d.index, d.day]))
  const inTime = (days: (number | null)[]) => days.every((d) => d !== null && (dayOf.get(d) ?? deadline) < deadline)
  const within = { ...request, overBudget: false }
  const rules = inTime(earliestOf(within)) ? within : request
  const earliest = earliestOf(rules)
  if (!inTime(earliest)) return spreadInWeeks(room, sessions, earliest, taken, joined)
  if (!inTime(rhythm(rules, 0, anchor))) return earliest
  let slowest = 0
  let tooSlow = Math.max(1, room.days.filter((d) => d.day < deadline).length)
  for (let step = 0; step < HALVINGS; step++) {
    const gap = (slowest + tooSlow) / 2
    if (inTime(rhythm(rules, gap, anchor))) slowest = gap
    else tooSlow = gap
  }
  return rhythm(rules, slowest, anchor)
}

/**
 * The last study day (its index) the model needs for one course. Towards a deadline every session can meet, the last
 * day before it: only being left out ranks above being late, so no best answer uses a later day. Otherwise a few days
 * after the furthest a session aims at or can first reach, which leaves the levels after the rhythm room to move.
 */
function lastDayOf(
  room: Room,
  request: RebalanceRequest,
  earliest: (number | null)[],
  targets: (number | null)[],
): number {
  const { deadline } = room
  if (request.target.mode === 'deadline' && deadline !== null) {
    const last = room.days.filter((d) => d.day < deadline).at(-1)?.index ?? 0
    if (earliest.every((index) => index !== null && index <= last)) return last
  }
  const furthest = Math.max(0, ...[...earliest, ...targets].filter((i) => i !== null))
  const after = room.days.findIndex((d) => d.index > furthest)
  return after === -1 ? Number.POSITIVE_INFINITY : (room.days[after + MARGIN - 1]?.index ?? Number.POSITIVE_INFINITY)
}

/**
 * Each session on the day it stands on, or on the first one after it where it fits; one whose slot is at fault, or
 * that stands on or after the date, on the first day it fits after the one before it.
 */
function standingDays(
  room: Room,
  sessions: PlanEvent[],
  request: RebalanceRequest,
  taken: Taken,
  joined: Joined,
): (number | null)[] {
  const at = new Map(room.days.map((d, k) => [d.day, k]))
  const aims = sessions.map((e) => {
    const day = room.own.get(e.uid)?.day ?? ''
    const late = room.deadline !== null && day >= room.deadline
    return room.causes.has(e.uid) || late ? null : (at.get(day) ?? null)
  })
  return rhythmDays(room, sessions, request, 0, 0, taken, joined, aims)
}

/** The last study day (its index) a session stands on now: to stay there, it needs the day in the model. */
const lastOwn = (room: Room, sessions: PlanEvent[]): number => {
  const days = new Set(sessions.map((e) => room.own.get(e.uid)?.day))
  return room.days.findLast((d) => days.has(d.day))?.index ?? 0
}

/** The room the model needs for one course: its days up to `lastDayOf`. */
export function reachOf(room: Room, sessions: PlanEvent[], request: RebalanceRequest): Room {
  const last = lastDayOf(room, request, earliestDays(room, sessions, request), targetDays(room, sessions, request))
  return { ...room, days: room.days.filter((d) => d.index <= last) }
}

/** One course of the program: what it needs to be built and where the solver starts it. */
export interface CourseModel {
  /** The request and the room as the course sees them */
  request: RebalanceRequest
  room: Room
  sessions: PlanEvent[]
  /** The earliest day of each session with the room to itself: no placement puts it sooner */
  earliest: (number | null)[]
  /** The day each session aims at, in the room the courses above it leave */
  targets: (number | null)[]
  /** Where the solver starts: the targets, or the earliest days left by the courses above when those place more */
  start: (number | null)[]
  /** The last study day (index) the course may use */
  last: number
}

/**
 * The courses of a request in order of priority, each laid out in the room the courses above it leave at their
 * start: its targets, its earliest days, the start of the solver, and the last day it needs. `sessions` are every
 * course's, in that order.
 */
export function courseModels(
  room: Room,
  request: RebalanceRequest,
  sessions: PlanEvent[],
  joined: Joined = NONE_JOINED,
): CourseModel[] {
  let taken = NOTHING_TAKEN
  return coursesOf(request).map((course) => {
    const asked = courseRequest(request, course)
    const seen = roomFor(room, course.calendar)
    const own = sessions.filter((e) => e.calendar === course.calendar)
    const fewest = request.repair === 'fewest-moves'
    const targets = (fewest ? standingDays : targetDays)(seen, own, asked, taken, joined)
    const left = earliestDays(seen, own, asked, taken, joined)
    const start = placedCount(targets) === placedCount(left) ? targets : left
    taken = take(taken, seen, own, start)
    return {
      request: asked,
      room: seen,
      sessions: own,
      earliest: earliestDays(seen, own, asked, NOTHING_TAKEN, joined),
      targets,
      start,
      last: Math.max(lastDayOf(seen, asked, left, targets), fewest ? lastOwn(seen, own) : 0),
    }
  })
}

/**
 * Step 2 of a re-balance: which session goes on which study day, as an integer program solved level by level.
 * `docs/rebalancing.md` explains every row; in short:
 *
 * - `y_i_d` (binary) puts session `i` on study day `d`; it exists only where the session fits, so most of the
 *   matrix is never built. `u_i` leaves it out; left-out sessions are always the tail of the course.
 * - `Y_i_d` is 1 once session `i` is placed on day `d` or before, a running sum of its `y`. `Y_{i+1,d} ≤ Y_{i,d}`
 *   keeps the order: the precedence written with prefix sums, at three nonzeros a row. A big-M order on day indices
 *   is smaller, but its relaxation is so weak that the solver cannot place a real course within its time limit.
 * - `t_i` is the index of its day, for the last tie-break.
 * - `L_d` is the load of day `d`; `over_w` the week's load over its room, a variable only when the person allows it.
 * - `Pw`, `Pd` are the heaviest week (everything that counts) and the calendar's heaviest day.
 * - The rhythm is a cost on each `y`: the session's hours for every study day between `d` and the day it aims at
 *   (`targetDays`). Written on `y` itself, it needs no running sums and the solver closes it at once.
 *
 * The solver starts from the target placement, or from the earliest one when the targets leave a session out.
 * Variables are named by index, not uid, so the names stay valid in an LP file.
 */
export function buildModel(
  room: Room,
  sessions: PlanEvent[],
  request: RebalanceRequest,
): { model: Omit<LpModel, 'objective'>; levels: LpTerm[][]; start: Record<string, number> } {
  const courses = courseModels(room, request, sessions).map((course) => ({
    ...course,
    last: Number.POSITIVE_INFINITY,
  }))
  return buildCourses(room, courses, request.overBudget)
}

/**
 * Step 2 for the courses of a request in one room: every course's sessions in one program, numbered in order of
 * priority. Order, the tail and lateness are rows of each course; the day room, labs, the load and the weeks are
 * shared. Each aim is a level per course, in order of priority (`docs/rebalancing.md`, "Several courses"): left out,
 * then each course's own aim (late towards a deadline, the rhythm at a rhythm), over the budget, the even pace of the
 * courses towards a deadline, then the heaviest week and day, staying put and the earliest days for all. With one
 * course these are the levels of its mode.
 *
 * With `fewestMoves` staying put comes right after the date and the budget, and no rhythm is aimed at: a session leaves
 * its day only for one of them, for the room, or for the order of its course.
 */
export function buildCourses(
  room: Room,
  courses: CourseModel[],
  overBudget: boolean,
  fewestMoves = false,
): { model: Omit<LpModel, 'objective'>; levels: LpTerm[][]; start: Record<string, number> } {
  const variables: LpVariable[] = []
  const constraints: LpConstraint[] = []
  const binary = (name: string) => variables.push({ name, kind: 'binary', lower: 0, upper: 1 })
  const continuous = (name: string, upper: number | null = null) =>
    variables.push({ name, kind: 'continuous', lower: 0, upper })
  const row = (name: string, terms: LpTerm[], op: LpConstraint['op'], rhs: number) =>
    constraints.push({ name, terms, op, rhs })

  const D = room.days.length

  // Where each session may go, numbered over every course in order of priority.
  let offset = 0
  const placed = courses.flatMap((course, c) => {
    const { calendar } = course.request
    const deadline = course.request.target.mode === 'deadline' ? course.room.deadline : null
    const days = room.days.filter((d) => d.index <= course.last)
    const out = course.sessions.map((e, k) => {
      const i = offset + k
      const own = course.room.own.get(e.uid)
      const keep = own?.outside ? own.day : null
      const first = course.earliest[k] ?? Number.POSITIVE_INFINITY
      const options = days
        .filter((d) => d.index >= first && d.closed?.has(calendar) !== true)
        .filter((d) => d.day === keep || ((e.kind !== 'lab' || d.lab) && d.cap >= roomOf(e)))
        .map((d) => ({ d, v: `y_${i}_${d.index}`, outside: d.day === keep, e }))
      return { i, c, e, own: own?.day, options, days, deadline, target: course.targets[k] ?? null }
    })
    offset += course.sessions.length
    return out
  })
  const byDay = new Map<number, (typeof placed)[number]['options']>()
  for (const { options } of placed) {
    for (const option of options) {
      const list = byDay.get(option.d.index) ?? []
      list.push(option)
      byDay.set(option.d.index, list)
    }
  }
  for (const { options } of placed) for (const { v } of options) binary(v)
  for (const { i } of placed) binary(`u_${i}`)
  for (const { i, deadline } of placed) if (deadline !== null) binary(`late_${i}`)
  for (const { i } of placed) continuous(`t_${i}`, D)
  for (const { i, days } of placed) for (const d of days) continuous(`Y_${i}_${d.index}`, 1)
  for (const d of room.days) continuous(`L_${d.index}`)
  const weeks = [...new Set(room.days.map((d) => d.week))]
  if (overBudget) for (const [w] of weeks.entries()) continuous(`over_${w + 1}`)
  continuous('Pw')
  continuous('Pd')

  for (const [n, { i, c, options, days, deadline }] of placed.entries()) {
    const on = new Map(options.map((o) => [o.d.index, o.v]))
    const next = placed[n + 1]
    const sameCourse = next?.c === c
    for (const [k, { index: d }] of days.entries()) {
      const y = on.get(d)
      const before = days[k - 1]?.index
      row(
        `reach_${i}_${d}`,
        [
          term(`Y_${i}_${d}`),
          ...(before === undefined ? [] : [term(`Y_${i}_${before}`, -1)]),
          ...(y ? [term(y, -1)] : []),
        ],
        '=',
        0,
      )
      if (sameCourse) row(`order_${i}_${d}`, [term(`Y_${i + 1}_${d}`), term(`Y_${i}_${d}`, -1)], '<=', 0)
    }
    const lastDay = days.at(-1)?.index
    row(`once_${i}`, [...(lastDay === undefined ? [] : [term(`Y_${i}_${lastDay}`)]), term(`u_${i}`)], '=', 1)
    row(`day_${i}`, [term(`t_${i}`), ...options.map(({ d, v }) => term(v, -d.index))], '=', 0)
    if (sameCourse) row(`tail_${i}`, [term(`u_${i}`), term(`u_${i + 1}`, -1)], '<=', 0)
    if (deadline !== null) {
      const after = options.filter(({ d }) => d.day >= deadline).map(({ v }) => term(v, -1))
      row(`late_${i}`, [term(`late_${i}`), ...after], '=', 0)
    }
  }

  for (const day of room.days) {
    const d = day.index
    const here = byDay.get(d) ?? []
    row(`load_${d}`, [term(`L_${d}`), ...here.map(({ v, e }) => term(v, -hoursOf(e)))], '=', 0)
    const inside = here.filter((o) => !o.outside)
    if (inside.length) {
      row(
        `room_${d}`,
        inside.map(({ v, e }) => term(v, roomOf(e))),
        '<=',
        day.cap,
      )
    }
    const labs = here.filter(({ e }) => e.kind === 'lab')
    if (labs.length > 1) {
      row(
        `labs_${d}`,
        labs.map(({ v }) => term(v)),
        '<=',
        1,
      )
    }
    row(`peakd_${d}`, [term(`L_${d}`), term('Pd', -1)], '<=', 0)
  }

  for (const [w, week] of weeks.entries()) {
    const loads = room.days.filter((d) => d.week === week).map((d) => term(`L_${d.index}`))
    const { left = 0, fixed = 0, capped = false } = room.weeks.get(week) ?? {}
    row(`week_${w + 1}`, [...loads, ...(overBudget && !capped ? [term(`over_${w + 1}`, -1)] : [])], '<=', left)
    row(`peakw_${w + 1}`, [...loads, term('Pw', -1)], '<=', -fixed)
  }

  const of = (c: number) => placed.filter((p) => p.c === c)
  const unplaced = (c: number) => of(c).map(({ i }) => term(`u_${i}`))
  const late = (c: number) => of(c).flatMap(({ i, deadline }) => (deadline === null ? [] : [term(`late_${i}`)]))
  const rhythm = (c: number) =>
    of(c).flatMap(({ options, target }) =>
      target === null
        ? []
        : options.map(({ d, v, e }) => term(v, hoursOf(e) * Math.abs(d.index - target))).filter(({ c: k }) => k > 0),
    )
  const towards = (course: CourseModel) => course.request.target.mode === 'deadline' && course.room.deadline !== null
  const over = overBudget ? Array.from({ length: weeks.length }, (_, w) => term(`over_${w + 1}`)) : []
  const stay = placed.flatMap(({ own, options }) =>
    options.filter(({ d }) => d.day === own).map(({ v }) => term(v, -1)),
  )
  const early = placed.map(({ i }) => term(`t_${i}`))
  const levels = fewestMoves
    ? [...courses.map((_, c) => unplaced(c)), ...courses.map((_, c) => late(c)), over, stay, early]
    : [
        ...courses.map((_, c) => unplaced(c)),
        ...courses.map((course, c) => (towards(course) ? late(c) : rhythm(c))),
        over,
        ...courses.map((course, c) => (towards(course) ? rhythm(c) : [])),
        [term('Pw')],
        [term('Pd')],
        stay,
        early,
      ]
  return {
    model: { variables, constraints },
    levels: levels.filter((level) => level.length > 0),
    start: startOf(
      variables,
      placed.map((p) => ({ ...p, index: courses[p.c]?.start[p.i - offsetOf(courses, p.c)] ?? null })),
      { room, weeks, overBudget },
    ),
  }
}

/** The number of the first session of course `c`: the sessions of the courses above it come first. */
const offsetOf = (courses: CourseModel[], c: number) =>
  courses.slice(0, c).reduce((sum, course) => sum + course.sessions.length, 0)

/** Every variable's value for a placement of the sessions on day indices (null: left out). */
function startOf(
  variables: LpVariable[],
  sessions: { i: number; e: PlanEvent; index: number | null; days: Room['days']; deadline: string | null }[],
  context: { room: Room; weeks: string[]; overBudget: boolean },
): Record<string, number> {
  const { room, weeks, overBudget } = context
  const values: Record<string, number> = Object.fromEntries(variables.map((v) => [v.name, 0]))
  const load = new Map<number, number>()
  for (const { i, e, index, days, deadline } of sessions) {
    if (index === null) {
      values[`u_${i}`] = 1
      continue
    }
    values[`y_${i}_${index}`] = 1
    values[`t_${i}`] = index
    for (const d of days) if (d.index >= index) values[`Y_${i}_${d.index}`] = 1
    const day = room.days.find((d) => d.index === index)?.day ?? ''
    if (deadline !== null && day >= deadline) values[`late_${i}`] = 1
    load.set(index, (load.get(index) ?? 0) + hoursOf(e))
  }
  for (const d of room.days) {
    const hours = load.get(d.index) ?? 0
    values[`L_${d.index}`] = hours
    values.Pd = Math.max(values.Pd ?? 0, hours)
  }
  for (const [w, week] of weeks.entries()) {
    const hours = room.days.filter((d) => d.week === week).reduce((total, d) => total + (load.get(d.index) ?? 0), 0)
    const { left = 0, fixed = 0 } = room.weeks.get(week) ?? {}
    if (overBudget) values[`over_${w + 1}`] = Math.max(0, hours - left)
    values.Pw = Math.max(values.Pw ?? 0, fixed + hours)
  }
  return values
}

/** The day of each session in a solution, `null` for one left out, and whether it lands on or after the deadline. */
export function readDays(
  values: Record<string, number>,
  room: Room,
  sessions: PlanEvent[],
): { days: (string | null)[]; late: boolean[] } {
  const days = sessions.map((_, i) => room.days.find((d) => (values[`y_${i}_${d.index}`] ?? 0) > 0.5)?.day ?? null)
  const { deadline } = room
  return { days, late: days.map((day) => day !== null && deadline !== null && day >= deadline) }
}
