import { blockedDays } from '../core/blocked-days'
import type { BusyBlock } from '../core/busy'
import { DAY, mondayOf, parseLocal, startOfDay, weekday, ymd } from '../core/dates'
import { deadlineOf } from '../core/deadlines'
import { countsToBudget, durationHours, occurrences } from '../core/occurrences'
import { isSession } from '../core/progress'
import { studyDayOf, windowsByDay } from '../core/study-window'
import type { Plan, PlanEvent } from '../core/types'
import { weekBudget, weeklyHours } from '../core/weekly-hours'
import { coursesOf } from './request'
import type { RebalanceRequest, SlotFault } from './types'

const MINUTE = 60_000
export const HALF_HOUR = 30 * MINUTE
/** How far a re-balance looks ahead, in days from its first day; the model keeps only the part it needs */
export const MAX_DAYS = 366
const NO_CALENDARS: ReadonlySet<string> = new Set()

/** One study day: where the calendar's sessions may go */
export interface RoomDay {
  day: string
  /** Monday of the day's week */
  week: string
  /** 1 for the first study day, counting study days only */
  index: number
  /** Free 30-minute starts inside the day's study windows, wall-clock ms */
  slots: number[]
  /** Hours of sessions that fit: half an hour for each free slot */
  cap: number
  /** A lab fits: two free hours follow each other */
  lab: boolean
  /** The plan's day limit, not the free time, is what `cap` stops at */
  limited: boolean
  /**
   * The day's study windows, wall-clock ms; `held` when a session that stays, of any course, lies in the window.
   * Absent, the day is taken as one window.
   */
  windows?: { open: number; close: number; held: boolean }[] | undefined
  /** The courses of a re-balance of several for which this day is a day off; absent when none is */
  closed?: ReadonlySet<string> | undefined
}

export interface Room {
  days: RoomDay[]
  /** Monday → hours everything else takes that week, and what is left of the budget */
  weeks: Map<string, { left: number; fixed: number; capped?: boolean }>
  deadline: string | null
  /** Study weekdays without study: holidays, days a busy all-day event covers, in the plan or in the busy calendar */
  daysOff: string[]
  /**
   * Each course's deadline and days off, by calendar. `deadline` and `daysOff` above are the first course's: with
   * one course, they are all there is
   */
  courses?: Map<string, { deadline: string | null; daysOff: string[] }> | undefined
  /**
   * Each moving session's current slot. `outside`: it lies in none of its day's windows and is still ahead, so it is room
   * for that session alone.
   */
  own: Map<string, { day: string; start: number; end: number; outside: boolean }>
  /** What is wrong with a moving session's current slot, by uid; a session whose slot is sound is not listed */
  causes: Map<string, SlotFault>
}

/** True when `count` slots of the list follow each other without a gap. */
function hasRun(slots: number[], count: number): boolean {
  let run = 0
  for (const [i, slot] of slots.entries()) {
    run = i > 0 && slot - (slots[i - 1] ?? 0) === HALF_HOUR ? run + 1 : 1
    if (run >= count) return true
  }
  return false
}

/**
 * Step 1 of a re-balance: the study days of the year from the first day and the free time on each, the room left in
 * each week's budget, and the current slot of each moving session. A course that starts after the first day is
 * looked at from its first open session: a re-balance changes its rhythm and its end, never its start. A year, whatever the rhythm: a course kept to a few
 * weekend days, or squeezed by a full budget, needs far more calendar days than it has sessions.
 *
 * A study day is a weekday the request has a window for, and never another: a Saturday takes a session only when
 * the person made Saturday a study day. Holidays, days a busy all-day event of the plan covers and days the busy
 * calendar takes whole are days off. Every busy occurrence of every other event blocks time (repeats such as the gym
 * included), and so does busy time of the busy calendar and time that has passed. The moving sessions' own slots
 * are free. Under a day limit a day holds no more study than the limit leaves after what else is studied that day.
 */
export function roomOf(
  plan: Plan,
  request: RebalanceRequest,
  sessions: PlanEvent[],
  now: number,
  busy: BusyBlock[],
  /** By calendar, the day of the last session the request's `freeze` holds: the course takes no day before it */
  holds: ReadonlyMap<string, string> = new Map(),
): Room {
  const courses = coursesOf(request)
  const deadlines = new Map(courses.map((c) => [c.calendar, c.deadline ?? deadlineOf(plan, c.calendar)]))
  const deadline = deadlines.get(request.calendar) ?? null
  const moving = new Set(sessions.map((e) => e.uid))
  const byDay = windowsByDay(request.windows)
  // A session after midnight inside a window that opened the evening before is of that evening's study day.
  const studyDay = (t: number) => studyDayOf(t, byDay)
  const starts = sessions.map((e) => ymd(studyDay(parseLocal(e.start))))
  const first = starts.length ? starts.reduce((a, b) => (b < a ? b : a)) : request.from
  const from = parseLocal(`${first > request.from ? first : request.from}T00:00`)
  const end = from + MAX_DAYS * DAY
  const windows = new Map(
    [...byDay].map(([day, spans]) => [day, spans.map((w) => ({ open: w.open * MINUTE, close: w.close * MINUTE }))]),
  )

  const holidaysOf = new Map(courses.map((c) => [c.calendar, blockedDays(plan, c.calendar)]))
  const offFor = (calendar: string, day: string) => holidaysOf.get(calendar)?.has(day) === true
  const away = new Set<string>()
  for (const block of busy) {
    if (block.allDay) for (let d = startOfDay(block.s); d < block.e; d += DAY) away.add(ymd(d))
  }
  const others = occurrences(plan, from, end, NO_CALENDARS).filter((o) => !moving.has(o.uid))
  const staying = others.filter((o) => !o.allDay && isSession(o))
  const blocking = [...others.filter((o) => !o.allDay && o.availability !== 'free'), ...busy.filter((b) => !b.allDay)]
  const fixedByWeek = weeklyHours({ ...plan, events: plan.events.filter((e) => !moving.has(e.uid)) })
  const limit = plan.meta.dayLimit
  const studied = new Map<string, number>()
  if (limit !== undefined) {
    for (const o of others.filter(countsToBudget)) {
      const day = ymd(studyDay(o.s))
      studied.set(day, (studied.get(day) ?? 0) + durationHours(o))
    }
  }

  const days: RoomDay[] = []
  const offBy = new Map(courses.map((c) => [c.calendar, [] as string[]]))
  const weeks = new Map<string, { left: number; fixed: number; capped?: boolean }>()
  for (let d = from; d < end; d += DAY) {
    const day = ymd(d)
    const spans = windows.get(weekday(d))
    if (!spans) continue
    const off = courses.filter((c) => away.has(day) || offFor(c.calendar, day)).map((c) => c.calendar)
    for (const calendar of off) offBy.get(calendar)?.push(day)
    const held = courses.filter((c) => (holds.get(c.calendar) ?? '') > day).map((c) => c.calendar)
    const closed = new Set([...off, ...held])
    if (closed.size === courses.length) continue
    const week = ymd(mondayOf(d))
    if (!weeks.has(week)) {
      const fixed = fixedByWeek[week] ?? 0
      // A week the person lowered keeps its capacity even when weeks may go over the budget (CAP-week-hard).
      const capped = plan.meta.weekCapacity?.[week] !== undefined
      weeks.set(week, {
        left: Math.max(0, weekBudget(plan, mondayOf(d)) - fixed),
        fixed,
        ...(capped ? { capped } : {}),
      })
    }
    // A window past midnight reaches into the next day: what is busy there takes its slots too.
    const reach = Math.max(...spans.map((w) => w.close))
    const today = blocking.filter((b) => b.s < d + reach && d < b.e)
    const slots: number[] = []
    for (const { open, close } of spans) {
      for (let s = d + open; s + HALF_HOUR <= d + close; s += HALF_HOUR) {
        if (s >= now && !today.some((b) => b.s < s + HALF_HOUR && s < b.e)) slots.push(s)
      }
    }
    const spansHeld = spans.map(({ open, close }) => ({
      open: d + open,
      close: d + close,
      held: staying.some((o) => o.s < d + close && d + open < o.e),
    }))
    const free = slots.length / 2
    const allowed = limit === undefined ? free : Math.max(0, Math.floor((limit - (studied.get(day) ?? 0)) * 2) / 2)
    days.push({
      day,
      week,
      index: days.length + 1,
      slots,
      cap: Math.min(free, allowed),
      lab: hasRun(slots, 4) && allowed >= 2,
      limited: allowed < free,
      windows: spansHeld,
      ...(closed.size ? { closed } : {}),
    })
  }

  const own: Room['own'] = new Map()
  const causes = new Map<string, SlotFault>()
  for (const e of sessions) {
    const start = parseLocal(e.start)
    const stop = parseLocal(e.end)
    const day = studyDay(start)
    const spans = windows.get(weekday(day))
    const outside =
      spans !== undefined && start >= now && !spans.some((w) => start >= day + w.open && stop <= day + w.close)
    const into = request.intoHours === true
    own.set(e.uid, { day: ymd(day), start, end: stop, outside: outside && !into })
    if (start < now) causes.set(e.uid, 'past')
    else if (!spans) causes.set(e.uid, 'not-study-day')
    else if (offFor(e.calendar, ymd(day)) || away.has(ymd(day))) causes.set(e.uid, 'day-off')
    else if (outside && into) causes.set(e.uid, 'outside-hours')
    else if (blocking.some((b) => b.s < stop && start < b.e)) causes.set(e.uid, 'taken')
  }
  const byCourse = new Map(
    courses.map((c) => [
      c.calendar,
      { deadline: deadlines.get(c.calendar) ?? null, daysOff: offBy.get(c.calendar) ?? [] },
    ]),
  )
  return { days, weeks, deadline, daysOff: offBy.get(request.calendar) ?? [], courses: byCourse, own, causes }
}

/**
 * The room as one course of a re-balance of several sees it: the study days that are not its days off, its own
 * deadline and days off. The days keep their index, so the courses' days compare and share their room.
 */
export function roomFor(room: Room, calendar: string): Room {
  const course = room.courses?.get(calendar)
  return {
    ...room,
    days: room.days.filter((d) => d.closed?.has(calendar) !== true),
    deadline: course ? course.deadline : room.deadline,
    daysOff: course ? course.daysOff : room.daysOff,
  }
}
