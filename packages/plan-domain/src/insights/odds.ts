import { courseSessions, overCourseIds } from '../core/course-life'
import { DAY, addDays, mondayOf, parseLocal, startOfDay, toLocalString, ymd } from '../core/dates'
import { freeSlots } from '../core/free-slot'
import { courseProgress, isSession } from '../core/progress'
import type { Plan, PlanEvent } from '../core/types'
import { forecastPools, simulatedFinishes, weekShare } from './forecast'
import { courseTarget, type Target } from './schedule'

/** The chance a course must have for no change to be named (FO-goal) */
export const ODDS_GOAL = 0.9
/** The most hours a week the first lever adds to a course (FO-levers) */
export const HOURS_MOST = 4
/** Step of the hours lever, hours a week */
const HOURS_STEP = 0.5
/** The most courses tried for the aside lever, the ones with most work left first */
const ASIDE_TRIED = 4

const WEEK = 7 * DAY

/** One change that raises a course's chance, with the chance it gives (the same rounding as `FinishOdds.percent`). */
export type Lever =
  /** Pulls the last sessions into the weeks ahead until the deadline, `perWeek` hours more in each */
  | { kind: 'hours'; perWeek: number; percent: number }
  /** Moves the deadline (an exam's material-by day) to `day`, `days` later */
  | { kind: 'date'; day: string; days: number; percent: number }
  /** Sets the course `calendar` aside */
  | { kind: 'aside'; calendar: string; percent: number }

export interface Recommendation {
  lever: Lever
  /** The lever reaches `ODDS_GOAL`; false: it is the best of the set, and still short of it */
  reaches: boolean
}

/** A course's chance of finishing by its deadline, from the weeks and sessions the person has logged. */
export interface FinishOdds {
  calendar: string
  /** The day its material must end before: the deadline, or an exam's material-by day */
  target: Target
  /** Full weeks counted so far, as the forecast counts them */
  weeks: number
  /**
   * The chance in whole percent, rounded down to a step of 5 and kept within 5 and 95 so it never claims more than it
   * knows; null while the history is thin (FO-thin)
   */
  percent: number | null
  /** The days the middle 60 in 100 simulated futures finish between: the 20th and 80th percentile, `YYYY-MM-DD`; null where one does not finish */
  likely: { from: string; to: string } | null
  /** `course`: its own logged sessions set the length of a session; `all`: every course's, for lack of its own */
  scope: 'course' | 'all' | null
  /** The cheapest change that gets it to `ODDS_GOAL`; null above it, and while the history is thin */
  advice: Recommendation | null
}

/** The chance as shown: a step of 5 down, within 5 and 95. */
export const shownPercent = (chance: number): number => Math.min(95, Math.max(5, Math.floor(chance * 20) * 5))

/** The share of the finishes on or before `limit`. */
const chanceBy = (finishes: readonly number[], limit: number): number =>
  finishes.length === 0 ? 0 : finishes.filter((day) => day <= limit).length / finishes.length

const percentile = (sorted: readonly number[], share: number): number =>
  sorted[Math.max(0, Math.ceil(share * sorted.length) - 1)] ?? Infinity

/** The last day a target allows, wall-clock ms: a deadline's own day is already too late. */
const lastDay = (target: Target): number => parseLocal(`${addDays(target.day, -1)}T00:00`)

/**
 * The plan with the last open sessions of `calendar` pulled into the weeks ahead, `perWeek` hours into each week up to
 * the target, wherever the placers find room: within the study time, the day limit and the week's budget. Null when
 * nothing moved. Sessions keep their lengths, so only the hours the weeks hold change, not what is left to do.
 */
function pulledForward(plan: Plan, now: number, calendar: string, perWeek: number, target: Target): Plan | null {
  const tail = courseSessions(plan, calendar)
    .filter((e) => !e.done && parseLocal(e.start) > now)
    .toSorted((a, b) => a.start.localeCompare(b.start))
  const end = lastDay(target) + DAY
  let events: PlanEvent[] = plan.events
  let moved = 0
  for (let monday = mondayOf(now); monday < end && tail.length; monday += WEEK) {
    let room = perWeek
    const from = Math.max(now, monday)
    for (let last = tail.at(-1); last && room > 0; last = tail.at(-1)) {
      const length = parseLocal(last.end) - parseLocal(last.start)
      const hours = length / 3_600_000
      if (hours > room) break
      const without = events.filter((e) => e.uid !== last.uid)
      const { inside } = freeSlots(
        { ...plan, events: without },
        { from, length, calendar, days: Math.ceil((monday + WEEK - startOfDay(from)) / DAY) },
      )
      if (!inside || inside.s >= parseLocal(last.start)) break
      events = [...without, { ...last, start: toLocalString(inside.s), end: toLocalString(inside.e) }]
      tail.pop()
      room -= hours
      moved += 1
    }
  }
  return moved ? { ...plan, events } : null
}

/** The plan without the open sessions of `calendar`: set aside, they hold no room. */
const without = (plan: Plan, calendar: string): Plan => ({
  ...plan,
  events: plan.events.filter((e) => !(e.calendar === calendar && isSession(e) && !e.done)),
})

interface Options {
  /** The same seed gives the same chances */
  seed?: number | undefined
  runs?: number | undefined
  /** Limits the answer to one course */
  calendar?: string | undefined
  /** Works out the cheapest change for a course below the goal; false leaves it null, which is much faster */
  advice?: boolean | undefined
}

/**
 * The cheapest change that takes `calendar` to `ODDS_GOAL`, tried in order of cost: more hours a week, a later date
 * (not for an exam, whose day is not the person's to move), another course set aside (FO-levers). The first that
 * reaches the goal is the advice; when none does, the one that gets furthest.
 */
function adviceFor(
  plan: Plan,
  now: number,
  calendar: string,
  target: Target,
  seed: number,
  runs: number,
): Recommendation | null {
  const chanceOf = (variant: Plan): number =>
    chanceBy(simulatedFinishes(variant, now, seed, runs).get(calendar) ?? [], lastDay(target))
  const tried: Recommendation[] = []

  const most = pulledForward(plan, now, calendar, HOURS_MOST, target)
  if (most) {
    let found = chanceOf(most)
    let perWeek = HOURS_MOST
    if (found >= ODDS_GOAL) {
      // The chance only grows with the hours, so the smallest step that reaches the goal is found by halving.
      let low = 1
      let high = HOURS_MOST / HOURS_STEP
      while (low < high) {
        const mid = Math.floor((low + high) / 2)
        const variant = pulledForward(plan, now, calendar, mid * HOURS_STEP, target)
        const chance = variant ? chanceOf(variant) : 0
        if (chance >= ODDS_GOAL) {
          high = mid
          found = chance
          perWeek = mid * HOURS_STEP
        } else low = mid + 1
      }
    }
    tried.push({ lever: { kind: 'hours', perWeek, percent: shownPercent(found) }, reaches: found >= ODDS_GOAL })
    if (found >= ODDS_GOAL) return tried[0] ?? null
  }

  const finishes = (simulatedFinishes(plan, now, seed, runs).get(calendar) ?? []).toSorted((a, b) => a - b)
  const late = percentile(finishes, ODDS_GOAL)
  if (target.exam === undefined && Number.isFinite(late)) {
    const day = addDays(ymd(late), 1)
    tried.push({
      lever: {
        kind: 'date',
        day,
        days: Math.round((parseLocal(`${day}T00:00`) - parseLocal(`${target.day}T00:00`)) / DAY),
        percent: shownPercent(chanceBy(finishes, late)),
      },
      reaches: true,
    })
    return tried.at(-1) ?? null
  }

  const open = (id: string) => plan.events.filter((e) => e.calendar === id && isSession(e) && !e.done).length
  const others = courseProgress(plan)
    .map((c) => c.calendar.id)
    .filter((id) => id !== calendar && !overCourseIds(plan).has(id) && open(id) > 0)
    .toSorted((a, b) => open(b) - open(a))
    .slice(0, ASIDE_TRIED)
  for (const id of others) {
    const chance = chanceOf(without(plan, id))
    tried.push({ lever: { kind: 'aside', calendar: id, percent: shownPercent(chance) }, reaches: chance >= ODDS_GOAL })
    if (chance >= ODDS_GOAL) return tried.at(-1) ?? null
  }
  return tried.toSorted((a, b) => b.lever.percent - a.lever.percent).at(0) ?? null
}

/**
 * The chance of finishing by the deadline of each course that has one, from the weeks the person actually worked: a
 * thousand futures, each drawing the share of its plan a week does from the weeks counted, and the length of a session
 * from the sessions logged (`finishRange` draws the same ones, from one seed, so the same plan and `now` answer the
 * same). Below `MIN_WEEKS` worked weeks, or with no logged session to take a length from, a course is not forecast
 * (FO-thin). A course set aside or finished, one with nothing left, one whose deadline has come, and one with no
 * deadline are left out (FO-which).
 */
export function finishOdds(
  plan: Plan,
  now: number,
  { seed = 1, runs = 1000, calendar, advice = true }: Options = {},
): FinishOdds[] {
  const over = overCourseIds(plan)
  const week = weekShare(plan, now)
  const pools = forecastPools(plan, now)
  const courses = courseProgress(plan).flatMap((c) => {
    const id = c.calendar.id
    const target = courseTarget(plan, id)
    if (target?.kind !== 'deadline' || lastDay(target) < startOfDay(now)) return []
    const open = plan.events.some((e) => e.calendar === id && isSession(e) && !e.done)
    return (!calendar || id === calendar) && !over.has(id) && open ? [{ id, target }] : []
  })
  if (courses.length === 0) return []
  const thin = week.basis !== 'worked' || pools.basis(courses.map((c) => c.id)) === 'plan'
  const futures = thin ? null : simulatedFinishes(plan, now, seed, runs)
  return courses.map(({ id, target }): FinishOdds => {
    const finishes = futures?.get(id)
    if (!finishes)
      return { calendar: id, target, weeks: week.weeks, percent: null, likely: null, scope: null, advice: null }
    const sorted = finishes.toSorted((a, b) => a - b)
    const chance = chanceBy(finishes, lastDay(target))
    const [from, to] = [percentile(sorted, 0.2), percentile(sorted, 0.8)]
    return {
      calendar: id,
      target,
      weeks: week.weeks,
      percent: shownPercent(chance),
      likely: Number.isFinite(to) ? { from: ymd(from), to: ymd(to) } : null,
      scope: pools.basis([id]) === 'course' ? 'course' : 'all',
      advice: chance >= ODDS_GOAL || !advice ? null : adviceFor(plan, now, id, target, seed, runs),
    }
  })
}
