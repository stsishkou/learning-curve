import type { BusyBlock } from '../core/busy'
import { applyChange, type PlanChange } from '../core/changes'
import { planCourse, type CourseInput, type CoursePlan } from '../core/course-plan'
import { addDays, DAY, HOUR, parseLocal, ymd } from '../core/dates'
import { deadlineOf } from '../core/deadlines'
import { applyEdits, emptyEdits, hiddenCalendarIds } from '../core/edits'
import { occurrences } from '../core/occurrences'
import { placeOnward } from '../core/place-onward'
import { queueOrder } from '../core/queue'
import { studyHoursOn } from '../core/rules'
import type { Plan, SessionMove } from '../core/types'
import { weekBudget, weeklyHours } from '../core/weekly-hours'
import { fitWeeks } from './capacity'
import { comingSessions, inCourseOrder } from './one-by-one'

/** How many days sooner a course must end without the others for them to be what holds it back */
const SOONER = 7

/** A course whose end moves when the new one goes first */
export interface MovedEnd {
  calendar: string
  name: string
  from: string
  to: string
  /** Days its new end stands past its own deadline; 0 when it makes it or has none */
  late: number
}

/** Why a new course ends after its deadline, and what putting it first would do (PL-course-late, PL-course-first) */
export interface CourseRoom {
  /** The day it ends behind the other courses */
  end: string
  /** `courses`: the hours the others take; `days`: the days and sessions a day picked for it */
  cause: 'courses' | 'days'
  /** The day it would end with the other courses out of the way; null when even then a session has no room */
  alone: string | null
  /** The courses that take the hours up to its end, the most first, with those hours */
  courses: { calendar: string; name: string; hours: number }[]
  /** The course put before those with no deadline or a later one; null when that ends it no sooner */
  first: { course: CoursePlan; moves: SessionMove[]; end: string; late: number; ends: MovedEnd[] } | null
}

const endOf = (course: CoursePlan): string | null =>
  course.change.sessions
    .filter((s) => s.kind !== 'milestone')
    .at(-1)
    ?.start.slice(0, 10) ?? null

const hoursOf = (e: { start: string; end: string }) => (parseLocal(e.end) - parseLocal(e.start)) / HOUR
const daysBetween = (from: string, to: string) =>
  Math.round((parseLocal(`${to}T00:00`) - parseLocal(`${from}T00:00`)) / DAY)

/** The plan with `course` in it and the courses of `yielding` moved out of its way; null when one has nowhere to go. */
function putFirst(
  plan: Plan,
  course: CoursePlan,
  yielding: ReadonlySet<string>,
  from: number,
  busy: BusyBlock[],
): { after: Plan; moves: SessionMove[] } | null {
  const apply = (changes: PlanChange[]) =>
    applyEdits(
      plan,
      changes.reduce((edits, change) => applyChange(plan, edits, change, from), emptyEdits()),
    ).plan
  const added = apply([course.change])
  const own = course.change.sessions
    .filter((s) => s.kind !== 'milestone')
    .map((s) => ({ s: parseLocal(s.start), e: parseLocal(s.end) }))
  const last = own.at(-1)
  if (!last) return null
  const { dayLimit } = plan.meta
  const coming = occurrences(added, from, last.e + DAY, hiddenCalendarIds(added)).filter(
    (o) =>
      yielding.has(o.calendar) && !o.done && !o.rrule && o.kind !== 'review' && o.kind !== 'milestone' && o.s > from,
  )
  const over = new Map<string, number>()
  const leaving = coming.toReversed().filter((o) => {
    if (own.some((session) => session.s < o.e && session.e > o.s)) return true
    if (dayLimit === undefined) return false
    const day = ymd(o.s)
    const left = over.get(day) ?? studyHoursOn(added, day) - dayLimit
    const goes = left > 1e-9 && studyHoursOn(plan, day) < studyHoursOn(added, day)
    over.set(day, goes ? left - (o.e - o.s) / HOUR : left)
    return goes
  })
  const cleared = placeOnward(added, leaving.toReversed(), from, busy)
  if (cleared.unplaced.length) return null
  const clear = cleared.sessionMoves.length
    ? apply([course.change, { type: 'events.move', moves: cleared.sessionMoves }])
    : added
  const was = weeklyHours(plan)
  const weeks = Object.entries(weeklyHours(clear)).flatMap(([week, hours]) => {
    const monday = parseLocal(`${week}T00:00`)
    const worse = hours > (was[week] ?? 0) + 1e-9 && hours > weekBudget(clear, monday) + 1e-9
    return worse && monday + 7 * DAY > from ? [monday] : []
  })
  const fit = fitWeeks(clear, weeks, from, busy)
  if (fit.unplaced.length) return null
  const landed = new Map([...cleared.sessionMoves, ...fit.sessionMoves].map((move) => [move.uid, move]))
  const moves = inCourseOrder(added, [...landed.values()], from, busy)
  return { after: moves.length ? apply([course.change, { type: 'events.move', moves }]) : added, moves }
}

/**
 * Why the course laid out as `planned` ends after its deadline; null when it makes it, or has none. It is laid out
 * again without the other courses' sessions still to come to tell which holds it back, and once more ahead of the
 * courses with no deadline or a later one, whose sessions then move on as a lowered week's do. Nothing is stored.
 */
export function courseRoom(
  plan: Plan,
  input: CourseInput,
  planned: CoursePlan,
  now: number,
  busy: BusyBlock[] = [],
): CourseRoom | null {
  const { deadline } = input
  const end = endOf(planned)
  if (!deadline || !end || (end <= deadline && planned.unplaced === 0)) return null
  const from = Math.max(now, parseLocal(`${input.firstDay}T00:00`))
  const hidden = hiddenCalendarIds(plan)
  const others = queueOrder(plan)
    .map(({ id, name }) => ({ calendar: id, name, sessions: comingSessions(plan, id, from) }))
    .filter(({ sessions }) => sessions.length > 0)
  const without = (ids: ReadonlySet<string>): Plan => {
    const gone = new Set(others.filter((o) => ids.has(o.calendar)).flatMap((o) => o.sessions.map((e) => e.uid)))
    return { ...plan, events: plan.events.filter((e) => !gone.has(e.uid)) }
  }

  const free = planCourse(without(new Set(others.map((o) => o.calendar))), input, now, busy)
  const alone = free.unplaced ? null : endOf(free)
  const held = alone !== null && (planned.unplaced > 0 || daysBetween(alone, end) >= SOONER)
  const until = planned.unplaced ? addDays(end, 7) : end
  const courses = others
    .map(({ calendar, name, sessions }) => ({
      calendar,
      name,
      hours: sessions.filter((e) => e.start.slice(0, 10) <= until).reduce((sum, e) => sum + hoursOf(e), 0),
    }))
    .filter(({ hours }) => hours > 0)
    .toSorted((a, b) => b.hours - a.hours)
  if (!held || !courses.length) return { end, cause: 'days', alone, courses: [], first: null }

  const yielding = new Set(
    others
      .filter(({ calendar }) => !hidden.has(calendar) && (deadlineOf(plan, calendar) ?? '9999') > deadline)
      .map((o) => o.calendar),
  )
  const ahead = yielding.size ? planCourse(without(yielding), input, now, busy) : planned
  const sooner = endOf(ahead)
  const better =
    sooner !== null && ahead.unplaced <= planned.unplaced && (sooner < end || ahead.unplaced < planned.unplaced)
  const put = better ? putFirst(plan, ahead, yielding, from, busy) : null
  if (!put || !sooner) return { end, cause: 'courses', alone, courses, first: null }
  const lastOf = (of: Plan, calendar: string) => comingSessions(of, calendar, from).at(-1)?.start.slice(0, 10)
  const ends = others.flatMap(({ calendar, name }): MovedEnd[] => {
    const [was, will] = [lastOf(plan, calendar), lastOf(put.after, calendar)]
    if (!was || !will || was === will) return []
    const due = deadlineOf(plan, calendar)
    return [{ calendar, name, from: was, to: will, late: due ? Math.max(0, daysBetween(due, will)) : 0 }]
  })
  return {
    end,
    cause: 'courses',
    alone,
    courses,
    first: { course: ahead, moves: put.moves, end: sooner, late: Math.max(0, daysBetween(deadline, sooner)), ends },
  }
}
