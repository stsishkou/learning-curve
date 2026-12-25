import { blockedDays } from '../core/blocked-days'
import { DAY, mondayOf, parseLocal, startOfDay, weekday, ymd } from '../core/dates'
import { isRecord } from '../core/edits'
import { aimOf } from '../core/exam'
import { isSession } from '../core/progress'
import { defaultStudyHours, studyTimeOf } from '../core/study-time'
import { isHalfHourClock, parseStudyTime, studyDayOf, windowsByDay } from '../core/study-window'
import type { Plan, PlanEvent, StudyWindow } from '../core/types'
import {
  REPAIRS,
  RHYTHMS,
  type RebalanceCourse,
  type RebalanceFreeze,
  type RebalanceRequest,
  type RebalanceTarget,
} from './types'

const DAY_TEXT = /^\d{4}-\d{2}-\d{2}$/

const isDay = (text: string) => DAY_TEXT.test(text) && ymd(parseLocal(`${text}T00:00`)) === text

const sameNumber = (a: number, b: number) => Math.abs(a - b) < 1e-9

function target(value: unknown): RebalanceTarget {
  if (isRecord(value) && value.mode === 'deadline') return { mode: 'deadline' }
  if (isRecord(value) && value.mode === 'rhythm' && typeof value.perDay === 'number') {
    const { perDay } = value
    const rhythm = RHYTHMS.find((p) => sameNumber(p, perDay))
    if (rhythm !== undefined) return { mode: 'rhythm', perDay: rhythm }
  }
  throw new Error('The rhythm must be one of 1/3, 1/2, 1, 3/2, 2, 3 sessions a day')
}

/** A calendar of the plan, by its id. */
function known(calendar: unknown, plan: Plan): string {
  if (typeof calendar !== 'string' || !plan.calendars.some((c) => c.id === calendar)) {
    throw new Error(`Unknown calendar "${String(calendar)}"`)
  }
  return calendar
}

/** A course of a request checked against the plan: known, its target offered, its deadline after the first day. */
function courseOf(value: unknown, plan: Plan, from: string): RebalanceCourse {
  if (!isRecord(value)) throw new Error('A course must be an object')
  const { deadline } = value
  const calendar = known(value.calendar, plan)
  if (deadline !== undefined && (typeof deadline !== 'string' || !isDay(deadline))) {
    throw new Error('deadline must look like 2026-11-23')
  }
  const aim = target(value.target)
  const due = deadline ?? (aim.mode === 'deadline' ? aimOf(plan, calendar, from) : null)
  if (aim.mode === 'deadline' && due === null) {
    throw new Error('The deadline mode needs a deadline: type one, or add a milestone to the calendar')
  }
  if (due !== null && due <= from) throw new Error('The deadline must come after the first day')
  return { calendar, target: aim, deadline }
}

/** A re-balance request as it comes from the dialog or a tool, checked against the plan it is for. */
export function parseRebalanceRequest(value: unknown, plan: Plan): RebalanceRequest {
  if (!isRecord(value)) throw new Error('The request must be an object')
  const { from, overBudget, also } = value
  known(value.calendar, plan)
  if (typeof from !== 'string' || !isDay(from)) throw new Error('from must look like 2026-11-23')
  const first = courseOf(value, plan, from)
  if (also !== undefined && !Array.isArray(also)) throw new Error('also must list courses')
  const more = (also ?? []).map((course: unknown) => courseOf(course, plan, from))
  const named = [first, ...more].map((c) => c.calendar)
  if (new Set(named).size !== named.length) throw new Error('Each course can be named once')
  // Hours the request names in passing, or the plan keeps, are the person's; windows alone may be the plan's guess.
  const stated = Boolean(plan.meta.studyTime?.length) || value.hours !== undefined || value.days !== undefined
  const intoHours = typeof value.intoHours === 'boolean' ? value.intoHours : stated
  return {
    ...first,
    from,
    overBudget: overBudget === true,
    windows: windowsOf(value, plan),
    ...(intoHours ? { intoHours } : {}),
    ...(more.length ? { also: more } : {}),
    ...freezeOf(value.freeze),
    ...repairOf(value.repair),
  }
}

function repairOf(value: unknown): Pick<RebalanceRequest, 'repair'> {
  if (value === undefined || value === null) return {}
  const repair = REPAIRS.find((name) => name === value)
  if (!repair) throw new Error('repair is "slide", "soonest", "fewest-moves" or left out')
  return { repair }
}

function freezeOf(value: unknown): Pick<RebalanceRequest, 'freeze'> {
  if (value === undefined || value === null || value === 'none') return {}
  if (value !== 'today' && value !== 'week') throw new Error('freeze is "today", "week" or "none"')
  return { freeze: value }
}

/** The last study day `freeze` holds, YYYY-MM-DD: today's, or the Sunday of its week. */
export function frozenUntil(freeze: RebalanceFreeze, windows: StudyWindow[], now: number): string {
  const today = studyDayOf(now, windowsByDay(windows))
  return ymd(freeze === 'today' ? today : mondayOf(today) + 6 * DAY)
}

/** The courses of a request in order of priority: its own calendar first, then `also`. */
export const coursesOf = (request: RebalanceRequest): RebalanceCourse[] => [
  { calendar: request.calendar, target: request.target, deadline: request.deadline },
  ...(request.also ?? []),
]

/** The request with every course that has a date held to it, whatever rhythm it names. */
export function towardsDates(request: RebalanceRequest, dated: (calendar: string) => boolean): RebalanceRequest {
  const aim = <T extends RebalanceCourse>(course: T): T =>
    dated(course.calendar) ? { ...course, target: { mode: 'deadline' } } : course
  return { ...aim(request), ...(request.also ? { also: request.also.map((course) => aim(course)) } : {}) }
}

/** The request as one of its courses sees it: that course alone, with the shared first day, hours and budget. */
export const courseRequest = (request: RebalanceRequest, course: RebalanceCourse): RebalanceRequest => {
  const { also: _also, ...shared } = request
  return { ...shared, calendar: course.calendar, target: course.target, deadline: course.deadline }
}

const isWeekday = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 6

/**
 * The study time of one re-balance: `windows` as given; or the plan's study time, on the weekdays `days` names
 * instead of its own, at the hours `hours` names instead of each day's own windows. A day the plan has no window for
 * takes the plan's usual hours.
 */
function windowsOf(value: Record<string, unknown>, plan: Plan): StudyWindow[] {
  const { hours, days, windows } = value
  if (windows !== undefined) {
    const given = parseStudyTime(windows)
    if (!given) throw new Error('windows must have hours like 11:00 to 14:30, with a gap between two of one weekday')
    return given
  }
  let every: { from: string; to: string } | null = null
  if (hours !== undefined) {
    if (!isRecord(hours) || typeof hours.from !== 'string' || typeof hours.to !== 'string') {
      throw new Error('Study hours must look like 11:00 or 11:30')
    }
    if (!isHalfHourClock(hours.from) || !isHalfHourClock(hours.to)) {
      throw new Error('Study hours must look like 11:00 or 11:30')
    }
    // An end before the start is on the next day; one equal to it would be no hours, or all of them.
    if (hours.from === hours.to || hours.from === '24:00') {
      throw new Error('The study hours must end after they start, before or after midnight')
    }
    every = { from: hours.from, to: hours.to }
  }
  const own = studyTimeOf(plan)
  let on = [...new Set(own.map((w) => w.day))]
  if (days !== undefined) {
    const named = Array.isArray(days) ? days.filter(isWeekday) : []
    if (!Array.isArray(days) || !named.length || named.length !== days.length) {
      throw new Error('days must list weekdays as numbers, 0 for Sunday to 6 for Saturday')
    }
    on = [...new Set(named)]
  }
  const usual = defaultStudyHours(plan)
  const built = on.flatMap((day) => {
    if (every) return [{ day, ...every }]
    const kept = own.filter((w) => w.day === day)
    return kept.length ? kept : [{ day, ...usual }]
  })
  return parseStudyTime(built) ?? own
}

/**
 * The sessions a re-balance moves: the calendar's open sessions from the first day on, in their order. Reviews stay:
 * their spacing after a finished module must not follow the course. With `now`, a session under way stays too: it is
 * being studied, as one just taken ahead is, and its slot holds while the rest of the day is still room.
 */
export const movingSessions = (
  plan: Plan,
  request: Pick<RebalanceRequest, 'calendar' | 'from'>,
  now?: number,
): PlanEvent[] =>
  plan.events
    .filter(
      (e) =>
        e.calendar === request.calendar &&
        isSession(e) &&
        !e.done &&
        e.kind !== 'review' &&
        e.start.slice(0, 10) >= request.from &&
        !(now !== undefined && parseLocal(e.start) <= now && now < parseLocal(e.end)),
    )
    .toSorted((a, b) => a.start.localeCompare(b.start))

/**
 * How many of the calendar's open sessions it has per study day now, from its first open session on `from` or later
 * to its last, counting the plan's study days; null for fewer than two sessions, or when none of those days is one.
 */
export function currentRhythm(plan: Plan, calendar: string, from: string): number | null {
  const sessions = movingSessions(plan, { calendar, from })
  const [first] = sessions
  const last = sessions.at(-1)
  if (!first || !last || sessions.length < 2) return null
  const studied = new Set(studyTimeOf(plan).map((w) => w.day))
  const holidays = blockedDays(plan, calendar)
  let days = 0
  for (let d = startOfDay(parseLocal(first.start)); d <= parseLocal(last.start); d += DAY) {
    if (!holidays.has(ymd(d)) && studied.has(weekday(d))) days++
  }
  return days ? sessions.length / days : null
}

/** The rhythm the dialog offers that is nearest to `perDay`, by ratio: twice as fast is as far as half as fast. */
export const nearestRhythm = (perDay: number): (typeof RHYTHMS)[number] =>
  RHYTHMS.reduce<(typeof RHYTHMS)[number]>(
    (best, rhythm) => (Math.abs(Math.log(rhythm / perDay)) < Math.abs(Math.log(best / perDay)) ? rhythm : best),
    1,
  )
