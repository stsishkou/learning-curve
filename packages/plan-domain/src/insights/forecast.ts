import { MIN_LOGGED, accuracyOf, paceSessions, type Accuracy } from '../core/accuracy'
import { blockedDays } from '../core/blocked-days'
import { DAY, mondayOf, parseLocal, startOfDay, weekday, ymd } from '../core/dates'
import { courseProgress, isSession, plannedHours } from '../core/progress'
import { queueRank } from '../core/queue'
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

const add = (to: Map<number, number>, key: number, hours: number) => to.set(key, (to.get(key) ?? 0) + hours)

/** One course in the forecast's pass: its sessions ahead, in order, and the days it may not study on */
interface Track {
  id: string
  slots: { day: number; hours: number; event: PlanEvent }[]
  over: PlanEvent[]
  held: number
  lastDay: number
  off: ReadonlySet<string>
  /** Its sessions ahead, by day and by Monday */
  booked: Map<number, number>
  week: Map<number, number>
}

/** Where a course stands in a pass: pouring its work, paying its shortfall after its budget's date, or finished */
interface Standing {
  track: Track
  state: 'pour' | 'pay' | 'done'
  work: Map<number, number>
  carry: number
  /** Hours of its work each week holds up to its budget's date, by Monday, and of them what went past its sessions */
  poured: Map<number, number>
  extra: Map<number, number>
  owed: number
  /** Its budget's date */
  from: number
  finish: number | null
}

/**
 * The day each course with open sessions is finished when each session takes the hours `need` gives it, which may
 * differ from its planned length, and each week ahead does `share` of its work, all of it without one; null for a
 * course not finished within `REACH` days of its last session or its budget's date.
 *
 * Each course first works its own sessions. Work that takes no longer than planned is poured into its slots, in
 * order, and ends in the slot where it runs out. Work that takes longer stays on its own day while the day has room:
 * the study windows of the day, within the day limit, less what every course holds there. What a day cannot take, and
 * the hours of sessions whose time has passed, is carried to the next days with room, within what the weekly budget
 * leaves free. A day off has no room, and a course's pause none for it. So a session that runs a few minutes long
 * ends the course on the same day, and only work a day cannot hold moves the finish. That day is its budget's date.
 *
 * With a share, the work stretches, not the days (SC-forecast-worked-hours): each week leaves (1 − its share) of the
 * hours poured into it undone, and each day after the budget's date pays its share of the room it has, within the
 * week's budget, until that is paid. A day off with nothing booked held none of the work, so it leaves the date where
 * it was; a break whose sessions moved past it moves the budget's date by its length, and the stretch after it is
 * the same.
 *
 * Every course is followed in one pass over the days, so they share the room past their sessions: work carried and
 * shortfalls take it in the queue order, the course higher in it first (SC-forecast-plan-last, SC-queue-reads).
 */
function simulator(plan: Plan, open: readonly PlanEvent[], now: number) {
  const today = startOfDay(now)
  const windows = windowsByDay(studyTimeOf(plan))
  const limit = plan.meta.dayLimit ?? Infinity
  const rank = queueRank(plan)
  const bookedDay = new Map<number, number>()
  const weekAll = new Map<number, number>()
  for (const event of plan.events) {
    if (!isSession(event) || event.done || parseLocal(event.end) <= now) continue
    const day = Math.max(today, startOfDay(parseLocal(event.start)))
    add(bookedDay, day, plannedHours(event))
    add(weekAll, mondayOf(day), plannedHours(event))
  }
  const tracks: Track[] = [...new Set(open.map((e) => e.calendar))]
    .toSorted((a, b) => rank(a) - rank(b))
    .map((id) => {
      const own = open.filter((e) => e.calendar === id)
      const slots = own
        .filter((e) => parseLocal(e.end) > now)
        .map((event) => ({
          day: Math.max(today, startOfDay(parseLocal(event.start))),
          hours: plannedHours(event),
          event,
        }))
      const booked = new Map<number, number>()
      const week = new Map<number, number>()
      for (const slot of slots) {
        add(booked, slot.day, slot.hours)
        add(week, mondayOf(slot.day), slot.hours)
      }
      return {
        id,
        slots,
        over: own.filter((e) => parseLocal(e.end) <= now),
        held: slots.reduce((sum, slot) => sum + slot.hours, 0),
        lastDay: slots.at(-1)?.day ?? today,
        off: blockedDays(plan, id),
        booked,
        week,
      }
    })
  const budgets = new Map<number, number>()
  // A thousand futures each walk up to three years of days: a week's budget and a day's free room are worked out once.
  const budgetOf = (monday: number): number =>
    budgets.get(monday) ?? budgets.set(monday, weekBudget(plan, monday)).get(monday) ?? 0
  const frees = new Map<number, number>()
  /** The hours of a day's study windows, within the day limit, that no session holds */
  const freeOn = (day: number): number => {
    const known = frees.get(day)
    if (known !== undefined) return known
    const hours = (windows.get(weekday(day)) ?? []).reduce((sum, span) => sum + (span.close - span.open) / 60, 0)
    const free = Math.max(0, Math.min(hours, limit) - (bookedDay.get(day) ?? 0))
    frees.set(day, free)
    return free
  }

  return (need: (e: PlanEvent) => number, share?: (monday: number) => number): Map<string, number | null> => {
    const settle = (standing: Standing, day: number) => {
      standing.from = day
      let owed = 0
      if (share) for (const [monday, hours] of standing.poured) owed += (1 - share(monday)) * hours
      standing.owed = owed
      standing.state = owed > EPS ? 'pay' : 'done'
      if (owed <= EPS) standing.finish = day
    }
    const standings = tracks.map((track): Standing => {
      const needs = track.slots.map((slot) => need(slot.event))
      const needed = needs.reduce((sum, hours) => sum + hours, 0) + track.over.reduce((sum, e) => sum + need(e), 0)
      const standing: Standing = {
        track,
        state: 'pour',
        work: new Map(),
        carry: needed - needs.reduce((sum, hours) => sum + hours, 0),
        poured: new Map(),
        extra: new Map(),
        owed: 0,
        from: today,
        finish: null,
      }
      if (needed > track.held + EPS) {
        for (const [i, slot] of track.slots.entries()) add(standing.work, slot.day, needs[i] ?? slot.hours)
        return standing
      }
      let left = needed
      let day = track.lastDay
      for (const slot of track.slots) {
        add(standing.poured, mondayOf(slot.day), Math.min(slot.hours, Math.max(0, left)))
        left -= slot.hours
        if (left <= EPS) {
          day = slot.day
          break
        }
      }
      settle(standing, day)
      return standing
    })
    // The room past the sessions, and the hours of each week's budget the courses took beyond them.
    const beyond = new Map<number, number>()
    for (let day = today; standings.some((s) => s.state !== 'done'); day += DAY) {
      const key = ymd(day)
      const monday = mondayOf(day)
      let free = freeOn(day)
      // In the queue order, each course works its own sessions, its booked hours its own, then carries or pays in the
      // room left past every session, so a course higher in the queue is never held up by one below it.
      for (const standing of standings) {
        const { track } = standing
        const mine = track.booked.get(day) ?? 0
        if (standing.state === 'pour') {
          const work = standing.work.get(day) ?? 0
          const use = Math.min(work, mine + (track.off.has(key) ? 0 : free))
          free -= Math.max(0, use - mine)
          standing.carry += work - use
          add(standing.poured, monday, use)
          if (standing.carry > EPS) {
            const left = Math.max(0, mine - use) + (track.off.has(key) ? 0 : free)
            const spare = Math.max(0, budgetOf(monday) - (weekAll.get(monday) ?? 0)) - (beyond.get(monday) ?? 0)
            const taken = Math.min(standing.carry, left, Math.max(0, spare))
            free -= Math.max(0, taken - Math.max(0, mine - use))
            add(beyond, monday, taken)
            add(standing.extra, monday, taken)
            add(standing.poured, monday, taken)
            standing.carry -= taken
          }
          if (day >= track.lastDay && standing.carry <= EPS) settle(standing, day)
          else if (day >= track.lastDay + REACH * DAY) standing.state = 'done'
          continue
        }
        if (standing.state !== 'pay' || day <= standing.from) continue
        if (day > standing.from + REACH * DAY) {
          standing.state = 'done'
          continue
        }
        // Past its budget's date a course's own sessions are free for it; the week's budget is what the other
        // courses' sessions, its own work and what every course took beyond its sessions leave of it.
        const budget =
          budgetOf(monday) -
          ((weekAll.get(monday) ?? 0) - (track.week.get(monday) ?? 0)) -
          (standing.poured.get(monday) ?? 0) -
          ((beyond.get(monday) ?? 0) - (standing.extra.get(monday) ?? 0))
        const room = Math.max(0, Math.min(mine + (track.off.has(key) ? 0 : free), budget))
        const part = share?.(monday) ?? 1
        const spent = part > 0 ? Math.min(room, standing.owed / part) : room
        standing.owed -= part * spent
        free -= Math.max(0, spent - mine)
        add(beyond, monday, spent)
        if (standing.owed <= EPS) {
          standing.state = 'done'
          standing.finish = day
        }
      }
    }
    return new Map(standings.map((s) => [s.track.id, s.finish]))
  }
}

/** The day the courses of `ids` are all finished; null when one of them is not (SC-forecast-plan-last) */
function lastOf(finished: ReadonlyMap<string, number | null>, ids: Iterable<string>): number | null {
  let last = -Infinity
  for (const id of ids) {
    const day = finished.get(id)
    if (day === null || day === undefined) return null
    last = Math.max(last, day)
  }
  return Number.isFinite(last) ? last : null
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
 * times the pace of its course's pool (`forecastPools`), ×1 while there is none, and the days are counted as
 * `simulator` says, every course at once.
 *
 * `calendar` limits the forecast to one course, whose date is still worked out among all of them; `now` is
 * wall-clock ms.
 */
export function paceForecast(plan: Plan, now: number, calendar?: string): PaceForecast {
  const every = courseProgress(plan)
  const pools = forecastPools(plan, now)
  const paceOf = new Map(every.map((c) => [c.calendar.id, pools.of(c.calendar.id)?.pace ?? 1]))
  const ids = new Set(every.map((c) => c.calendar.id).filter((id) => !calendar || id === calendar))
  // Every course is followed, as they share the room past their sessions; the forecast reads its own.
  const all = plan.events
    .filter((e) => isSession(e) && paceOf.has(e.calendar))
    .toSorted((a, b) => a.start.localeCompare(b.start))
  const sessions = all.filter((e) => ids.has(e.calendar))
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
  const statedOf = statedShares(all)
  const opened = all.filter((e) => !e.done)
  for (const event of opened) {
    const hours = plannedHours(event)
    const stated = statedOf(event)
    const pace = paceOf.get(event.calendar) ?? 1
    // A session that keeps its stated length needs it at the pool's pace; one paced by a catch-up, its hours as they are.
    const need = stated === null ? hours * (event.paced ? 1 : pace) : stated * pace
    needs.set(event, need)
    if (!ids.has(event.calendar)) continue
    forecast.remaining += hours
    forecast.needed += need
    if (parseLocal(event.end) <= now) forecast.missed += hours
  }
  forecast.planned = startOfDay(parseLocal(last.start))
  const share = week.basis === 'worked' ? () => week.share : undefined
  const finished = simulator(plan, opened, now)((e) => needs.get(e) ?? 0, share)
  forecast.finish = lastOf(finished, new Set(open.map((e) => e.calendar)))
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
  const ids = new Set(
    plan.events
      .filter((e) => isSession(e) && !e.done && (!calendar || e.calendar === calendar))
      .map((e) => e.calendar)
      .filter((id) => courseProgress(plan).some((c) => c.calendar.id === id)),
  )
  if (ids.size === 0) return null
  const scope = forecastPools(plan, now).basis(ids)
  if (scope === 'plan') return null
  const every = simulatedFinishes(plan, now, seed, runs)
  const days = Array.from({ length: runs }, (_, run) => {
    let last = -Infinity
    for (const id of ids) last = Math.max(last, every.get(id)?.[run] ?? Infinity)
    return last
  })
  const sorted = days.toSorted((a, b) => a - b)
  const at = (share: number) => sorted[Math.max(0, Math.ceil(share * sorted.length) - 1)] ?? Infinity
  const [likely, late] = [at(0.5), at(0.9)]
  return Number.isFinite(late) ? { likely, late, scope } : { beyond: true, scope }
}

/**
 * The simulated futures of a plan, by plan object: the card, the tile, the burn-up and the progress each ask for a
 * course's range or the plan's, and each future follows every course at once, so they are drawn once and read many
 * times. A plan is never changed in place, so an object always has the same futures.
 */
const drawnFutures = new WeakMap<Plan, Map<string, Map<string, number[]>>>()

/** Each course's finish in each simulated future, Infinity where it is not finished within `REACH` */
export function simulatedFinishes(plan: Plan, now: number, seed: number, runs: number): Map<string, number[]> {
  const key = `${now}:${seed}:${runs}`
  const known = drawnFutures.get(plan)?.get(key)
  if (known) return known
  const courses = new Set(courseProgress(plan).map((c) => c.calendar.id))
  const open = plan.events
    .filter((e) => isSession(e) && !e.done && courses.has(e.calendar))
    .toSorted((a, b) => a.start.localeCompare(b.start))
  const forecast = forecastPools(plan, now)
  const pools = new Map<string, Pool>()
  for (const id of courses) {
    const pool = forecast.of(id)
    if (pool) pools.set(id, pool)
  }
  const finish = simulator(plan, open, now)
  const statedOf = statedShares(plan.events.filter((e) => isSession(e) && courses.has(e.calendar)))
  const next = random(seed)
  const distinct = [...new Set(pools.values())]
  const weeks = workedWeeks(plan, now, HORIZON)
  const shares = forecastShare(weeks, false).basis === 'worked' ? weeks.map((w) => w.share) : []
  const pick = (from: readonly number[]) => from[Math.floor(next() * from.length)] ?? 1
  const days = new Map([...courses].map((id) => [id, [] as number[]]))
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
    const finished = finish((e) => needs.get(e) ?? 0, weekly.length ? share : undefined)
    for (const [id, list] of days) list.push(finished.get(id) ?? Infinity)
  }
  const byKey = drawnFutures.get(plan) ?? new Map<string, Map<string, number[]>>()
  byKey.set(key, days)
  drawnFutures.set(plan, byKey)
  return days
}
