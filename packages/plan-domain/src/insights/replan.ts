import { blockedDays } from '../core/blocked-days'
import type { PlanChange } from '../core/changes'
import { DAY, HOUR, mondayOf, parseLocal, startOfDay, toLocalString, weekday, ymd } from '../core/dates'
import { nextDeadline } from '../core/deadlines'
import { aimOf } from '../core/exam'
import { occurrences } from '../core/occurrences'
import { isMissed } from '../core/outcome'
import { placeOnward } from '../core/place-onward'
import { courseProgress, isSession, plannedHours } from '../core/progress'
import { studyHoursOn } from '../core/rules'
import { insideStudyTime } from '../core/study-window'
import type { Plan, PlanEvent, SessionMove } from '../core/types'
import { weekBudget, weeklyHours } from '../core/weekly-hours'
import { fitWeeks } from './capacity'
import { finishOf, gapTo } from './schedule'

export interface CatchUpScenario {
  /**
   * `push`: every open session slides to a later study day, the weekly load stays and the plan ends later.
   * `squeeze`: only the missed sessions move, into the Saturday buffers and an extra hour after the sessions of
   * the coming days; the plan ends when it did and the weeks get heavier.
   * `pace`: every session ahead gets the length it really takes at the pace of its course so far; the days stay.
   */
  id: 'push' | 'squeeze' | 'pace'
  moves: SessionMove[]
  /** The moves set real lengths: the sessions are marked so that the pace is not applied to them twice */
  paced?: boolean
  /** uids of the missed sessions the scenario found no room for, in date order */
  unplaced: string[]
}

/** What a plan promises from `now` on: the numbers the scenarios are compared by. */
export interface PlanOutlook {
  /** Open sessions missed (`isMissed`): one that waits for its mark on its study day is not */
  missed: number
  /** Day of the last open session, wall-clock ms; null when nothing is left */
  finish: number | null
  /** План к цели of the course with the nearest deadline: days to spare before it, negative when late */
  deadlineMargin: number | null
  /** Study hours of the heaviest week from this one on, and how many such weeks are over the weekly budget */
  peakWeek: number
  overWeeks: number
}

/** How far ahead `squeeze` looks for room */
const SQUEEZE_DAYS = 56

const dayOf = (e: PlanEvent) => e.start.slice(0, 10)
const openSessions = (plan: Plan) =>
  plan.events.filter((e) => isSession(e) && !e.done).toSorted((a, b) => a.start.localeCompare(b.start))

export function planOutlook(plan: Plan, now: number): PlanOutlook {
  const open = openSessions(plan)
  const last = open.at(-1)
  const deadline = nextDeadline(plan, now)
  const finish =
    deadline &&
    finishOf(
      plan.events
        .filter((e) => e.calendar === deadline.calendar && isSession(e))
        .toSorted((a, b) => a.start.localeCompare(b.start)),
    )
  const weeks = new Map<number, number>()
  for (const e of plan.events) {
    if (!isSession(e)) continue
    const monday = mondayOf(parseLocal(e.start))
    if (monday >= mondayOf(now)) weeks.set(monday, (weeks.get(monday) ?? 0) + plannedHours(e))
  }
  const loads = [...weeks.values()]
  const over = [...weeks].filter(([monday, hours]) => hours > weekBudget(plan, monday) + 1e-9)
  return {
    missed: open.filter((e) => isMissed(e, now, plan.meta.studyTime)).length,
    finish: last ? startOfDay(parseLocal(last.start)) : null,
    deadlineMargin:
      deadline && finish
        ? gapTo({ kind: 'deadline', day: aimOf(plan, deadline.calendar) ?? deadline.day }, finish)
        : null,
    peakWeek: Math.max(0, ...loads),
    overWeeks: over.length,
  }
}

/** The plan as it would be after the moves: for a preview, nothing is stored. */
export function withMoves(plan: Plan, moves: SessionMove[]): Plan {
  const byUid = new Map(moves.map((move) => [move.uid, move]))
  return {
    ...plan,
    events: plan.events.map((e) => {
      const move = byUid.get(e.uid)
      return move ? { ...e, start: move.start, end: move.end } : e
    }),
  }
}

const moveTo = (e: PlanEvent, start: number): SessionMove => ({
  uid: e.uid,
  start: toLocalString(start),
  end: toLocalString(start + parseLocal(e.end) - parseLocal(e.start)),
})

/** Every open session slides forward by as many study days as were missed; the days keep their own sessions' hours. */
function push(plan: Plan, now: number): CatchUpScenario {
  const today = ymd(now)
  const open = openSessions(plan)
  const days = [...new Set(open.map(dayOf))]
  const behind = days.filter((day) => open.some((e) => dayOf(e) === day && isMissed(e, now, plan.meta.studyTime)))
  const targets = days.filter((day) => day > today)
  const sources = [...behind, ...targets]

  // Past the last planned day the plan goes on with the weekdays of its last week.
  const holidays = blockedDays(plan)
  const tail = (targets.length ? targets : behind).slice(-7)
  const lastDay = parseLocal(`${tail.at(-1) ?? today}T00:00`)
  const pattern = new Set(
    tail
      .filter((day) => parseLocal(`${day}T00:00`) > lastDay - 7 * DAY)
      .map((day) => weekday(parseLocal(`${day}T00:00`))),
  )
  let cursor = Math.max(lastDay, startOfDay(now))
  while (targets.length < sources.length && pattern.size) {
    cursor += DAY
    if (pattern.has(weekday(cursor)) && !holidays.has(ymd(cursor))) targets.push(ymd(cursor))
  }

  const target = new Map(sources.map((day, i) => [day, targets[i]]))
  const moves: SessionMove[] = []
  for (const e of behind.length ? open : []) {
    const to = target.get(dayOf(e))
    if (!to || to === dayOf(e)) continue
    const start = parseLocal(e.start)
    moves.push(moveTo(e, parseLocal(`${to}T00:00`) + (start - startOfDay(start))))
  }
  return fitToCapacity(plan, { id: 'push', moves: intoWindows(plan, moves), unplaced: [] }, now)
}

/**
 * The slide keeps each session's hour, which another weekday's windows may not hold: such a session takes the nearest
 * free slot from that day on (PL-catch-up-windows). One the person had outside the windows already keeps its hour.
 */
function intoWindows(plan: Plan, moves: SessionMove[]): SessionMove[] {
  const events = new Map(plan.events.map((e) => [e.uid, e]))
  let out = moves
  for (const move of moves) {
    const event = events.get(move.uid)
    const start = parseLocal(move.start)
    if (!event || insideStudyTime(plan.meta.studyTime, start, parseLocal(move.end))) continue
    if (!insideStudyTime(plan.meta.studyTime, parseLocal(event.start), parseLocal(event.end))) continue
    const slid = withMoves(plan, out)
    const [session] = occurrences(slid, start, start + 1, new Set()).filter((o) => o.uid === move.uid)
    const [placed] = session ? placeOnward(slid, [session], startOfDay(start)).sessionMoves : []
    if (placed) out = out.map((other) => (other.uid === placed.uid ? placed : other))
  }
  return out
}

/**
 * The slide, with every week it would load past its capacity (a lowered week above all) giving up sessions: the
 * ones that can best afford it first (CAP-week-moves), each moving on to the nearest free slot of the next week with
 * room, so the plan ends later and nothing stays on a week it does not fit (CAP-return-catch-up). The result is one list of moves.
 */
function fitToCapacity(plan: Plan, slide: CatchUpScenario, now: number): CatchUpScenario {
  if (!slide.moves.length) return slide
  const slid = withMoves(plan, slide.moves)
  const before = weeklyHours(plan)
  const worse = Object.entries(weeklyHours(slid))
    .filter(
      ([week, hours]) => hours > weekBudget(slid, parseLocal(`${week}T00:00`)) + 1e-9 && hours > (before[week] ?? 0),
    )
    .map(([week]) => parseLocal(`${week}T00:00`))
  if (!worse.length) return slide
  const fit = fitWeeks(slid, worse, now)
  const merged = new Map(slide.moves.map((move) => [move.uid, move]))
  for (const move of fit.sessionMoves) merged.set(move.uid, move)
  return { ...slide, moves: [...merged.values()], unplaced: fit.unplaced.map((o) => o.uid) }
}

/**
 * The missed sessions go into the free time of the coming days: the Saturday buffers, and one more hour after a day's
 * sessions where the day's study windows and the day limit still hold it (PL-catch-up-windows).
 */
function squeeze(plan: Plan, now: number): CatchUpScenario {
  const missed = openSessions(plan).filter((e) => isMissed(e, now, plan.meta.studyTime))
  const timed = plan.events.filter((e) => !e.rrule && !e.allDay)
  const moves: SessionMove[] = []
  let next = 0
  for (
    let day = startOfDay(now) + DAY;
    next < missed.length && day < startOfDay(now) + SQUEEZE_DAYS * DAY;
    day += DAY
  ) {
    const here = timed.filter((e) => dayOf(e) === ymd(day))
    const buffers = here.filter((e) => e.kind === 'buffer')
    const sessions = here.filter((e) => isSession(e) && !e.done)
    const windows = buffers.length
      ? buffers.map((e) => ({ from: parseLocal(e.start), to: parseLocal(e.end) }))
      : sessions.length
        ? [Math.max(...here.map((e) => parseLocal(e.end)))]
            .map((from) => ({ from, to: from + HOUR }))
            .filter(
              ({ from, to }) =>
                insideStudyTime(plan.meta.studyTime, from, to) &&
                studyHoursOn(plan, ymd(day)) + 1 <= (plan.meta.dayLimit ?? Infinity),
            )
        : []
    for (const window of windows) {
      let at = window.from
      for (
        let session = missed[next];
        session && at + plannedHours(session) * HOUR <= window.to;
        session = missed[next]
      ) {
        moves.push(moveTo(session, at))
        at += plannedHours(session) * HOUR
        next += 1
      }
    }
  }
  return { id: 'squeeze', moves, unplaced: missed.slice(next).map((e) => e.uid) }
}

const QUARTER = HOUR / 4

/**
 * The sessions ahead resized to the pace of their course, a quarter of an hour at the least. A day's sessions
 * keep their order and start one after another, so a longer one pushes the next instead of covering it.
 */
function atPace(plan: Plan, now: number): CatchUpScenario {
  const paceOf = new Map(courseProgress(plan).map((c) => [c.calendar.id, c.pace]))
  const moves: SessionMove[] = []
  const busyUntil = new Map<string, number>()
  for (const e of openSessions(plan)) {
    const start = parseLocal(e.start)
    if (start <= now || e.paced) continue
    const length = parseLocal(e.end) - start
    const real = Math.max(QUARTER, Math.round((length * (paceOf.get(e.calendar) ?? 1)) / QUARTER) * QUARTER)
    const from = Math.max(start, busyUntil.get(dayOf(e)) ?? 0)
    // A session that would run past midnight keeps its length: the day has no room for more.
    const to = startOfDay(from + real - 1) === startOfDay(from) ? from + real : from + length
    busyUntil.set(dayOf(e), to)
    if (from !== start || to !== start + length) {
      moves.push({ uid: e.uid, start: toLocalString(from), end: toLocalString(to) })
    }
  }
  return { id: 'pace', moves, paced: true, unplaced: [] }
}

/**
 * Ways to bring the plan back in line with reality, each as the list of moves that does it: two for sessions
 * that were missed, one for a pace that differs from the plan. Empty when neither is the case.
 */
export function catchUpScenarios(plan: Plan, now: number): CatchUpScenario[] {
  const behind = openSessions(plan).some((e) => isMissed(e, now, plan.meta.studyTime))
  return [...(behind ? [push(plan, now), squeeze(plan, now)] : []), atPace(plan, now)].filter(
    (scenario) => scenario.moves.length > 0,
  )
}

/** A way to catch up with the outlook of the plan it would give. */
export interface CatchUpOption extends CatchUpScenario {
  outlook: PlanOutlook
}

/** What Catch-up compares: the outlook of the plan as it stands, and each scenario with the outlook it would give. */
export function catchUpOptions(plan: Plan, now: number): { asIs: PlanOutlook; scenarios: CatchUpOption[] } {
  return {
    asIs: planOutlook(plan, now),
    scenarios: catchUpScenarios(plan, now).map((scenario) => ({
      ...scenario,
      outlook: planOutlook(withMoves(plan, scenario.moves), now),
    })),
  }
}

/** How many sessions, on how many days, make a stretch (PL-back-which) */
const STRETCH_SESSIONS = 3
const STRETCH_DAYS = 2

/** The one answer to the sessions missed: the way recommended, and what it would give */
export interface WayBack {
  /** None where no way moves anything: then the sessions can only be marked or left */
  way: CatchUpOption | null
  /** The one change to show and store */
  changes: PlanChange[]
  /** Missed sessions, and the days they were on */
  missed: number
  days: number
  /** Three or more missed on two or more days */
  stretch: boolean
}

/** Days the course of the nearest deadline ends past it */
const late = ({ outlook }: CatchUpOption) => Math.max(0, -(outlook.deadlineMargin ?? 0))

/** The first of the ways by the numbers of `order`, each compared in turn, the lower the better. */
function least(ways: readonly CatchUpOption[], order: (way: CatchUpOption) => number[]): CatchUpOption | null {
  const [first] = ways
    .map((way) => ({ way, by: order(way) }))
    .toSorted((a, b) => a.by.map((n, i) => n - (b.by[i] ?? 0)).find((d) => d !== 0) ?? 0)
  return first?.way ?? null
}

/**
 * The way recommended after missed sessions, and what the Catch-up dialog opens on (PL-back-which). One miss: the
 * deadline first, then every session placed, no week overloaded, and the fewest moves. After a stretch no week is
 * loaded past its capacity to win the time back, whatever the deadline: only then the deadline, and the slide before
 * the squeeze (PL-back-gentle).
 */
export function wayBack(plan: Plan, now: number): WayBack | null {
  const missed = openSessions(plan).filter((e) => isMissed(e, now, plan.meta.studyTime))
  if (!missed.length) return null
  const days = new Set(missed.map(dayOf)).size
  const stretch = missed.length >= STRETCH_SESSIONS && days >= STRETCH_DAYS
  const { asIs, scenarios } = catchUpOptions(plan, now)
  const over = ({ outlook }: CatchUpOption) => Math.max(0, outlook.overWeeks - asIs.overWeeks)
  const way = least(
    scenarios.filter(({ id }) => id !== 'pace'),
    (option) =>
      stretch
        ? [over(option), option.unplaced.length, late(option), option.id === 'push' ? 0 : 1]
        : [late(option), option.unplaced.length, over(option), option.moves.length],
  )
  return {
    way,
    changes: way ? [{ type: 'events.move', moves: way.moves }] : [],
    missed: missed.length,
    days,
    stretch,
  }
}
