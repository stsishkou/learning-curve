import { MIN_LOGGED, accuracyOf, paceSessions, type Accuracy } from '../core/accuracy'
import { blockedDays } from '../core/blocked-days'
import { DAY, mondayOf, parseLocal, startOfDay, weekday, ymd } from '../core/dates'
import { courseProgress, isSession, plannedHours } from '../core/progress'
import { groupKey, rootOf } from '../core/sitting-state'
import type { SessionGroup } from '../core/sittings'
import { studyTimeOf } from '../core/study-time'
import { windowsByDay } from '../core/study-window'
import type { Plan, PlanEvent } from '../core/types'
import { weekBudget } from '../core/weekly-hours'
import { forecastShare, workedWeeks, type WeekShare } from './weeks'

export interface PaceForecast {
  /** Real hours per planned hour of the sessions logged within `HORIZON`; 1 until enough are logged to say (`MIN_LOGGED`) */
  pace: number
  /** Done sessions with a logged time within `HORIZON`, as the pace counts them: the forecast is only as good as this number */
  logged: number
  /** Hours of the sessions that are not done, as planned and as they will take at each course's pace */
  remaining: number
  needed: number
  /** Hours of sessions that are over and not done: their time slots are gone */
  missed: number
  /** Day of the last planned session, wall-clock ms; null when nothing is left */
  planned: number | null
  /**
   * Day the work runs out at this pace, wall-clock ms; null when nothing is left, and when it does not run out within
   * three years of the last session, as at a week share of 0 (SC-forecast-no-date)
   */
  finish: number | null
  /**
   * Which logged sessions the pace of the date came from, the same ones its range draws from (`forecastPools`); null
   * when nothing is left to forecast (SC-forecast-finished)
   */
  basis: PaceBasis | null
  /** The share of its work each week ahead does: all of it, or from `MIN_WEEKS` worked weeks the share they did */
  week: WeekShare
}

/**
 * Where a forecast takes its pace from: `course`, every course's own logged sessions; `all`, every course's together,
 * for at least one course with fewer than `MIN_LOGGED` of its own; `plan`, nothing, while every course together has
 * fewer, so the date is the plan's at ×1 and there is no range.
 */
export type PaceBasis = 'course' | 'all' | 'plan'

// Hours are sums of half-hour lengths: a remainder this small is the float, not work.
const EPS = 1e-9
/** How far past the last session the work is followed before the forecast gives up on it, days (SC-forecast-no-date) */
const REACH = 3 * 366

/**
 * The day the open sessions of `courses` are finished when each takes the hours `need` gives it, which may differ from
 * its planned length, and every week ahead does all its work; null when that is more than `REACH` days past the last
 * session.
 *
 * Work that takes no longer than planned is poured into the slots of the sessions ahead, in order, and ends in the
 * slot where it runs out. Work that takes longer stays on its own day while the day has room: the study windows of
 * the day, within the day limit, less what the other courses hold there. What a day cannot take, and the hours of
 * sessions whose time has passed, is carried to the next days with room, there also within what the weekly budget
 * leaves free. A day off has no room. So a session that runs a few minutes long ends the course on the same day, and
 * only work a day cannot hold moves the finish.
 */
function pourer(plan: Plan, open: readonly PlanEvent[], courses: ReadonlySet<string>, now: number) {
  const today = startOfDay(now)
  const ahead = open.filter((e) => parseLocal(e.end) > now)
  const over = open.filter((e) => parseLocal(e.end) <= now)
  const slots = ahead.map((e) => ({ day: Math.max(today, startOfDay(parseLocal(e.start))), hours: plannedHours(e) }))
  const held = slots.reduce((sum, slot) => sum + slot.hours, 0)
  const lastDay = slots.at(-1)?.day ?? today

  const windows = windowsByDay(studyTimeOf(plan))
  // One course's forecast leaves out the days that course alone is paused on.
  const [only] = courses.size === 1 ? courses : []
  const blocked = blockedDays(plan, only)
  const limit = plan.meta.dayLimit ?? Infinity
  const others = new Map<number, number>()
  const week = new Map<number, number>()
  for (const event of plan.events) {
    if (!isSession(event) || event.done || parseLocal(event.end) <= now) continue
    const day = startOfDay(parseLocal(event.start))
    const hours = plannedHours(event)
    week.set(mondayOf(day), (week.get(mondayOf(day)) ?? 0) + hours)
    if (!courses.has(event.calendar)) others.set(day, (others.get(day) ?? 0) + hours)
  }
  const own = new Map<number, number>()
  for (const slot of slots) own.set(slot.day, (own.get(slot.day) ?? 0) + slot.hours)
  const rooms = new Map<number, number>()
  /** Hours these courses can work on a day: what its windows hold, never less than the plan already put there */
  const roomOn = (day: number): number => {
    const known = rooms.get(day)
    if (known !== undefined) return known
    const taken = others.get(day) ?? 0
    const planned = taken + (own.get(day) ?? 0)
    const spans = blocked.has(ymd(day)) ? [] : (windows.get(weekday(day)) ?? [])
    const hours = spans.reduce((sum, span) => sum + (span.close - span.open) / 60, 0)
    const room = Math.max(planned, Math.min(hours, limit)) - taken
    rooms.set(day, room)
    return room
  }

  return (need: (e: PlanEvent) => number): number | null => {
    const needs = ahead.map(need)
    const missed = over.reduce((sum, e) => sum + need(e), 0)
    const needed = needs.reduce((sum, hours) => sum + hours, 0) + missed
    if (needed <= held + EPS) {
      let left = needed
      for (const slot of slots) {
        left -= slot.hours
        if (left <= EPS) return slot.day
      }
      return lastDay
    }
    const work = new Map<number, number>()
    for (const [i, slot] of slots.entries()) work.set(slot.day, (work.get(slot.day) ?? 0) + (needs[i] ?? slot.hours))
    const extra = new Map<number, number>()
    let carry = missed
    for (let day = today; day <= lastDay + REACH * DAY; day += DAY) {
      const free = roomOn(day) - (work.get(day) ?? 0)
      if (free < 0) carry -= free
      else if (carry > EPS) {
        const monday = mondayOf(day)
        const spare = Math.max(0, weekBudget(plan, monday) - (week.get(monday) ?? 0)) - (extra.get(monday) ?? 0)
        const taken = Math.min(carry, free, Math.max(0, spare))
        extra.set(monday, (extra.get(monday) ?? 0) + taken)
        carry -= taken
      }
      if (day >= lastDay && carry <= EPS) return day
    }
    return null
  }
}

/**
 * The forecast days of `courses`, one or several together: a study day not off for them, or a day an open session
 * falls on, as the pour still gives a day off the hours booked on it. A day off for one course alone counts only with
 * a session of that course on it, since its pause moves them away; a day off for the whole plan that keeps any
 * course's session is a day the plan studies, and so a day of each of its courses.
 */
function forecastDays(plan: Plan, courses: ReadonlySet<string>, now: number): (day: number) => boolean {
  const windows = windowsByDay(studyTimeOf(plan))
  const [only] = courses.size === 1 ? courses : []
  const off = blockedDays(plan, only)
  const offForAll = only === undefined ? off : blockedDays(plan)
  const booked = new Map<number, string[]>()
  for (const event of plan.events) {
    if (!isSession(event) || event.done || parseLocal(event.end) <= now) continue
    const day = startOfDay(parseLocal(event.start))
    booked.set(day, [...(booked.get(day) ?? []), event.calendar])
  }
  const known = new Map<number, boolean>()
  return (day) => {
    const was = known.get(day)
    if (was !== undefined) return was
    const key = ymd(day)
    const on = booked.get(day) ?? []
    const works = off.has(key)
      ? on.some((id) => courses.has(id)) || (offForAll.has(key) && on.length > 0)
      : on.length > 0 || (windows.get(weekday(day))?.length ?? 0) > 0
    known.set(day, works)
    return works
  }
}

/**
 * Where work that is finished on `day` when every week does all of it ends when each week ahead does `share` of it:
 * the forecast days from today up to that day, the day counted, stretched to that many ÷ the share; a share of 1 leaves
 * the day as it is (SC-forecast-worked-hours). Null when that is more than `REACH` days on (SC-forecast-no-date).
 */
function shareClock(now: number, worksOn: (day: number) => boolean) {
  const today = startOfDay(now)
  return (day: number, share: (monday: number) => number): number | null => {
    let due = 1
    for (let d = today; d < day; d += DAY) if (worksOn(d)) due += 1
    let done = 0
    for (let d = today; d <= day + REACH * DAY; d += DAY) {
      if (d !== day && !worksOn(d)) continue
      done += share(mondayOf(d))
      if (done >= due - EPS) return d
    }
    return null
  }
}

/**
 * The day the open sessions are finished when each needs the hours `need` gives it: the latest of the day they are
 * poured together and the day each course alone is, since the plan is not finished before any of its courses
 * (SC-forecast-plan-last); with `share`, each of those stretched over its own forecast days first (`shareClock`).
 * Null when the work is not finished within `REACH` days.
 */
function finisher(plan: Plan, open: readonly PlanEvent[], now: number) {
  const ids = new Set(open.map((e) => e.calendar))
  const pours = [
    { pour: pourer(plan, open, ids, now), clock: shareClock(now, forecastDays(plan, ids, now)) },
    ...(ids.size > 1
      ? [...ids].map((id) => ({
          pour: pourer(
            plan,
            open.filter((e) => e.calendar === id),
            new Set([id]),
            now,
          ),
          clock: shareClock(now, forecastDays(plan, new Set([id]), now)),
        }))
      : []),
  ]
  return (need: (e: PlanEvent) => number, share?: (monday: number) => number): number | null => {
    let last = -Infinity
    for (const { pour, clock } of pours) {
      const poured = pour(need)
      const day = poured === null || !share ? poured : clock(poured, share)
      if (day === null) return null
      last = Math.max(last, day)
    }
    return last
  }
}

/** Simulated futures behind a finish range: enough that its 90th percentile settles to within a day. */
const RUNS = 1000
/** Logged times older than this drop out of the draw: Evidence-Based Scheduling throws away velocities older than about six months */
const HORIZON = 183 * DAY

/** Whether a session falls within `HORIZON` of `now`, by the stopwatch's start where there is one. */
const recentAt = (now: number) => (e: PlanEvent) => parseLocal(e.began ?? e.start) > now - HORIZON

/**
 * The hours a session is measured against: the course's stated length it covers where it keeps one (a session planned
 * at a pace, or rounded up to whole hours), its planned hours otherwise.
 */
const measuredHours = (e: PlanEvent) => (e.stated === undefined ? plannedHours(e) : e.stated / 60)

/**
 * The stated hours an open session still holds: a session split into sittings shares its stated length among them by
 * their planned hours, since each sitting keeps the whole session's. Null for a session without one.
 */
function statedShares(events: readonly PlanEvent[]): (e: PlanEvent) => number | null {
  const whole = new Map<string, number>()
  for (const e of events) {
    if (e.stated !== undefined) whole.set(groupKey(e), (whole.get(groupKey(e)) ?? 0) + plannedHours(e))
  }
  return (e) => {
    if (e.stated === undefined) return null
    const hours = whole.get(groupKey(e)) ?? 0
    return hours > 0 ? ((e.stated / 60) * plannedHours(e)) / hours : e.stated / 60
  }
}

/**
 * Logged ratios to draw from. Each is as likely as the planned hours it covers, so a planned hour drawn at random
 * takes the course's pace on average, and the middle of the range stays with the pace forecast.
 */
interface Pool {
  ratios: number[]
  /** Running total of the planned hours, for a weighted draw */
  upTo: number[]
  /** Real ÷ measured hours of the pool: stated where a session keeps them, planned otherwise */
  pace: number
}

function poolOf(logged: readonly PlanEvent[]): Pool | null {
  if (logged.length < MIN_LOGGED) return null
  const ratios: number[] = []
  const upTo: number[] = []
  let planned = 0
  let spent = 0
  for (const event of logged) {
    const hours = measuredHours(event)
    const real = (event.actual ?? 0) / 60
    ratios.push(real / hours)
    planned += hours
    spent += real
    upTo.push(planned)
  }
  return { ratios, upTo, pace: spent / planned }
}

/**
 * The pool each course's forecast draws from: its own logged sessions once it has `MIN_LOGGED` of them, else every
 * course's, else none. The date and the range of a course both take it, so they rest on one pace (SC-forecast-one-pool).
 */
export function forecastPools(plan: Plan, now: number) {
  const within = recentAt(now)
  const recent = paceSessions(plan.events.filter(isSession), plan.events).filter(
    (e) => e.done && e.actual !== undefined && plannedHours(e) > 0 && within(e),
  )
  const every = poolOf(recent)
  const own = new Map<string, Pool | null>()
  const ownOf = (calendar: string) => {
    if (!own.has(calendar)) own.set(calendar, poolOf(recent.filter((e) => e.calendar === calendar)))
    return own.get(calendar) ?? null
  }
  return {
    /** The pool a course draws from; null while every course together has too few */
    of: (calendar: string): Pool | null => ownOf(calendar) ?? every,
    /** Where the forecast of these courses takes its pace from */
    basis: (calendars: Iterable<string>): PaceBasis => {
      if (!every) return 'plan'
      for (const calendar of calendars) if (!ownOf(calendar)) return 'all'
      return 'course'
    },
  }
}

/** The length factor New course plans a course's lengths with, and where it comes from (SC-one-pace). */
export interface NewCoursePace {
  /** Real hours per stated hour: every course's pool, 1 while it has too few */
  pace: number
  /** `all`: every course's logged sessions, as a course with none of its own borrows; `plan`: too few, ×1 */
  basis: Exclude<PaceBasis, 'course'>
  /** Logged sessions in that pool, within `HORIZON` */
  logged: number
}

/**
 * The pace a new course's lengths are planned at: the pool a course with no logged sessions of its own draws its
 * forecast from (`forecastPools`), so the plan and the forecast of the course rest on one pace (IN-pace-pool).
 */
export function newCoursePace(plan: Plan, now: number): NewCoursePace {
  const within = recentAt(now)
  const logged = paceSessions(plan.events.filter(isSession), plan.events).filter(
    (e) => e.done && e.actual !== undefined && plannedHours(e) > 0 && within(e),
  ).length
  const pool = forecastPools(plan, now).of('')
  return pool ? { pace: pool.pace, basis: 'all', logged } : { pace: 1, basis: 'plan', logged }
}

/**
 * What the times logged within `HORIZON` say about a course's planned lengths, or every course's: the sessions the
 * forecast's pools draw from, so a pace shown beside a forecast is the one it took (SC-forecast-horizon).
 */
export function forecastAccuracy(plan: Plan, now: number, calendar?: string): Accuracy {
  const courses = new Set(
    courseProgress(plan)
      .map((c) => c.calendar.id)
      .filter((id) => !calendar || id === calendar),
  )
  const within = recentAt(now)
  return accuracyOf(
    plan.events.filter((e) => isSession(e) && courses.has(e.calendar) && within(e)),
    plan.events,
  )
}

/** The pace a course's sessions are told while it is studied, and the logged sessions it rests on. */
export interface CoursePace {
  /** Real hours per planned hour, as Progress shows it for the course */
  pace: number
  /** Logged sessions it rests on, within `HORIZON` */
  logged: number
  /** `course`: its own logged sessions, of every kind; `all`: every course's, while it has fewer than `MIN_LOGGED` */
  basis: Exclude<PaceBasis, 'plan'>
}

/**
 * The pace Focus tells a session of `calendar`: the course's line of Progress (`forecastAccuracy`), else every
 * course's while it has too few of its own, as its forecast borrows; null while every course together has too few.
 * One number on both screens (SC-pace-focus).
 */
export function coursePace(plan: Plan, now: number, calendar: string): CoursePace | null {
  const own = forecastAccuracy(plan, now, calendar)
  if (own.pace !== null) return { pace: own.pace, logged: own.logged, basis: 'course' }
  const every = forecastAccuracy(plan, now)
  return every.pace === null ? null : { pace: every.pace, logged: every.logged, basis: 'all' }
}

/**
 * What the rest of a session is booked at, as a ratio to its first plan (`restMinutes`): the pace of its course's pool
 * (`forecastPools`, ×1 while there is none) on the stated length the session keeps, else on its plan, and none on a
 * session a catch-up already paced. So the rest is as long as the course's forecast takes it to be (PL-rest-pace).
 */
export function restRatio(plan: Plan, now: number, group: SessionGroup): number {
  const pace = forecastPools(plan, now).of(group.calendar)?.pace ?? 1
  const root = rootOf(group.sittings, group.key)
  if (root?.stated !== undefined && group.firstPlan > 0) return (root.stated * pace) / group.firstPlan
  return root?.paced ? 1 : pace
}

/** The share of its work each week ahead does in a forecast of this plan at `now`: one for every course (SC-forecast-worked-hours). */
export function weekShare(plan: Plan, now: number): WeekShare {
  const byPlan = forecastPools(plan, now).basis([]) === 'plan'
  return forecastShare(workedWeeks(plan, now, HORIZON), byPlan)
}

/**
 * When the work that is left will really be finished. Each open session is taken to need its planned length
 * times the pace of its course's pool (`forecastPools`), ×1 while there is none, and the days are counted as `pourer`
 * says.
 *
 * `calendar` limits the forecast to one course; `now` is wall-clock ms.
 */
export function paceForecast(plan: Plan, now: number, calendar?: string): PaceForecast {
  const courses = courseProgress(plan).filter((c) => !calendar || c.calendar.id === calendar)
  const pools = forecastPools(plan, now)
  const paceOf = new Map(courses.map((c) => [c.calendar.id, pools.of(c.calendar.id)?.pace ?? 1]))
  const sessions = plan.events
    .filter((e) => isSession(e) && paceOf.has(e.calendar))
    .toSorted((a, b) => a.start.localeCompare(b.start))
  const open = sessions.filter((e) => !e.done)
  const accuracy = accuracyOf(sessions.filter(recentAt(now)), plan.events)
  const basis = open.length ? pools.basis(new Set(open.map((e) => e.calendar))) : null
  const week = weekShare(plan, now)
  const forecast: PaceForecast = {
    pace: accuracy.pace ?? 1,
    logged: accuracy.logged,
    remaining: 0,
    needed: 0,
    missed: 0,
    planned: null,
    finish: null,
    basis,
    week,
  }
  const last = open.at(-1)
  if (!last) return forecast

  const needs = new Map<PlanEvent, number>()
  const statedOf = statedShares(sessions)
  for (const event of open) {
    const hours = plannedHours(event)
    const stated = statedOf(event)
    const pace = paceOf.get(event.calendar) ?? 1
    // A session that keeps its stated length needs it at the pool's pace; one paced by a catch-up, its hours as they are.
    const need = stated === null ? hours * (event.paced ? 1 : pace) : stated * pace
    needs.set(event, need)
    forecast.remaining += hours
    forecast.needed += need
    if (parseLocal(event.end) <= now) forecast.missed += hours
  }
  forecast.planned = startOfDay(parseLocal(last.start))
  const share = week.basis === 'worked' ? () => week.share : undefined
  forecast.finish = finisher(plan, open, now)((e) => needs.get(e) ?? 0, share)
  return forecast
}

/** When the work that is left will be finished, as a range over futures drawn from the logged times. */
export interface FinishRange {
  /** Days by which half and nine in ten of the simulated futures are finished, wall-clock ms */
  likely: number
  late: number
  /** `course`: each course drew from its own logged sessions; `all`: one at least had too few and drew from every course's */
  scope: Exclude<PaceBasis, 'plan'>
  beyond?: never
}

/**
 * No range: one simulated future in ten or more is not finished within `REACH` of its last session, so there is no
 * day nine in ten are finished by, while the date may still be there (SC-forecast-no-range).
 */
export interface NoRange {
  beyond: true
  scope: Exclude<PaceBasis, 'plan'>
  likely?: never
  late?: never
}

export interface RangeOptions {
  /** Limits the range to one course */
  calendar?: string | undefined
  /** The same seed gives the same range */
  seed?: number | undefined
  runs?: number | undefined
}

/** A small seeded generator (mulberry32), uniform in [0, 1). */
function random(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

function draw(pool: Pool, u: number): number {
  const target = u * (pool.upTo.at(-1) ?? 0)
  let lo = 0
  let hi = pool.upTo.length - 1
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    if ((pool.upTo[mid] ?? 0) > target) hi = mid
    else lo = mid + 1
  }
  return pool.ratios[lo] ?? 1
}

/**
 * Evidence-Based Scheduling's Monte Carlo: in each simulated future every open session takes its planned length
 * times a ratio drawn from the logged sessions of its course, or of every course while its own are fewer than
 * `MIN_LOGGED`; a session spread over sittings is one of them, as `paceSessions` counts it. A session already resized
 * to the pace takes the drawn ratio over the pool's pace, so only the spread is added to it. Each future's days are
 * counted as `paceForecast` counts them. Null while some open session has nothing to draw from
 * (docs/estimate-accuracy-research.md, 5.1); `NoRange` when one future in ten is not finished within `REACH`.
 *
 * Each future first resamples the logged sessions and draws from that resample. Drawn straight from the log, the
 * ratios of thirty sessions average out and the range shrinks to a day or two, as if six logged sessions had settled
 * the typical ratio; the resample keeps that doubt, and it narrows as more sessions are logged.
 */
export function finishRange(
  plan: Plan,
  now: number,
  { calendar, seed = 1, runs = RUNS }: RangeOptions = {},
): FinishRange | NoRange | null {
  const courses = new Set(
    courseProgress(plan)
      .map((c) => c.calendar.id)
      .filter((id) => !calendar || id === calendar),
  )
  const open = plan.events
    .filter((e) => isSession(e) && !e.done && courses.has(e.calendar))
    .toSorted((a, b) => a.start.localeCompare(b.start))
  const last = open.at(-1)
  if (!last) return null
  const forecast = forecastPools(plan, now)
  const ids = new Set(open.map((e) => e.calendar))
  const scope = forecast.basis(ids)
  if (scope === 'plan') return null
  const pools = new Map<string, Pool>()
  for (const id of ids) {
    const pool = forecast.of(id)
    if (pool) pools.set(id, pool)
  }

  const finish = finisher(plan, open, now)
  const statedOf = statedShares(plan.events.filter((e) => isSession(e) && courses.has(e.calendar)))
  const next = random(seed)
  const distinct = [...new Set(pools.values())]
  const weeks = workedWeeks(plan, now, HORIZON)
  const shares = forecastShare(weeks, false).basis === 'worked' ? weeks.map((w) => w.share) : []
  const pick = (from: readonly number[]) => from[Math.floor(next() * from.length)] ?? 1
  const days: number[] = []
  for (let run = 0; run < runs; run++) {
    const resampled = new Map(distinct.map((pool) => [pool, pool.ratios.map(() => draw(pool, next()))]))
    // As with the ratios, each future resamples the worked weeks first, then draws a share for each week ahead.
    const weekly = shares.map(() => pick(shares))
    const drawn = new Map<number, number>()
    const share = (monday: number) => drawn.get(monday) ?? drawn.set(monday, pick(weekly)).get(monday) ?? 1
    const needs = new Map<PlanEvent, number>()
    for (const event of open) {
      const pool = pools.get(event.calendar)
      const sample = pool && resampled.get(pool)
      const ratio = sample ? (sample[Math.floor(next() * sample.length)] ?? 1) : 1
      const stated = statedOf(event)
      needs.set(
        event,
        stated === null ? plannedHours(event) * (event.paced && pool ? ratio / pool.pace : ratio) : stated * ratio,
      )
    }
    days.push(finish((e) => needs.get(e) ?? 0, weekly.length ? share : undefined) ?? Infinity)
  }
  const sorted = days.toSorted((a, b) => a - b)
  const at = (share: number) => sorted[Math.max(0, Math.ceil(share * sorted.length) - 1)] ?? Infinity
  const [likely, late] = [at(0.5), at(0.9)]
  return Number.isFinite(late) ? { likely, late, scope } : { beyond: true, scope }
}
