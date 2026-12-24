import { addDays, DAY, mondayOf, parseLocal, startOfDay, ymd } from '../core/dates'
import { deadlineOf, examOf, type Exam } from '../core/deadlines'
import type { PlanDiff } from '../core/diff'
import { isMissed } from '../core/outcome'
import { isSession } from '../core/progress'
import type { Plan, PlanCalendar, PlanEvent } from '../core/types'
import { courseTarget, finishOf, gapTo, type Target } from './schedule'

export type LaneSessionState = 'done' | 'skipped' | 'open' | 'missed'

export interface LaneSession {
  uid: string
  /** `YYYY-MM-DD` */
  day: string
  state: LaneSessionState
}

/** One calendar on the timeline: its span of sessions, their state and its deadline. Days are `YYYY-MM-DD`. */
export interface CalendarLane {
  calendar: PlanCalendar
  first: string
  last: string
  deadline: string | null
  /** Set when the deadline is an exam: its material-by day and the days kept before it */
  exam?: Exam
  /** The deadline, else the planned finish: what the lane's spare days count to */
  target: Target | null
  /** The day of the last session that is not skipped; null when every one is */
  finish: string | null
  /** In the order they start */
  sessions: LaneSession[]
  done: number
  total: number
  /** The day of the first session that is not done; null when all are done */
  openFrom: string | null
  /** The days without a session between the last done one and `openFrom`, once there are `PAUSE_DAYS` of them */
  pause: { from: string; to: string } | null
}

const MIN_DAYS = 28
// A shorter gap is a course's own rhythm, not a break in it.
const PAUSE_DAYS = 14
// Room after the latest end or deadline, so that it too can be dragged later.
const ROOM_DAYS = 14

function pauseBefore(events: PlanEvent[], open: PlanEvent): CalendarLane['pause'] {
  const resume = open.start.slice(0, 10)
  const last = events.findLast((e) => e.done && e.start < open.start)?.start.slice(0, 10)
  if (last === undefined || parseLocal(resume) - parseLocal(last) < PAUSE_DAYS * DAY) return null
  return { from: addDays(last, 1), to: addDays(resume, -1) }
}

/**
 * A lane for every shown calendar that has sessions and still has something ahead: a session not done, or a deadline
 * from today on. Before the clock is known (`now` null) nothing counts as missed and every deadline is ahead.
 */
export function calendarLanes(plan: Plan, now: number | null, hidden: ReadonlySet<string>): CalendarLane[] {
  const today = now === null ? '' : ymd(now)
  return plan.calendars.flatMap((calendar) => {
    if (hidden.has(calendar.id)) return []
    const events = plan.events
      .filter((e) => e.calendar === calendar.id && isSession(e))
      .toSorted((a, b) => a.start.localeCompare(b.start))
    // A review goes back to what was studied: the span of a course is its material's.
    const material = events.filter((e) => e.kind !== 'review')
    const [head] = material.length ? material : events
    const tail = (material.length ? material : events).at(-1)
    if (!head || !tail) return []
    const deadline = deadlineOf(plan, calendar.id)
    const exam = examOf(plan, calendar.id)
    const open = events.find((e) => !e.done)
    if (!open && (deadline === null || deadline < today)) return []
    const sessions = events.map((e): LaneSession => ({
      uid: e.uid,
      day: e.start.slice(0, 10),
      state: e.skipped
        ? 'skipped'
        : e.done
          ? 'done'
          : now !== null && isMissed(e, now, plan.meta.studyTime)
            ? 'missed'
            : 'open',
    }))
    return [
      {
        calendar,
        first: head.start.slice(0, 10),
        last: tail.start.slice(0, 10),
        deadline,
        ...(exam ? { exam } : {}),
        target: courseTarget(plan, calendar.id),
        finish: finishOf(events),
        sessions,
        done: sessions.filter((s) => s.state === 'done').length,
        total: sessions.length,
        openFrom: open ? open.start.slice(0, 10) : null,
        pause: open ? pauseBefore(events, open) : null,
      },
    ]
  })
}

const dayOf = (day: string) => parseLocal(day)

/**
 * The days the timeline draws, as day ms with `end` excluded: from the Monday of the week before today, or of an
 * earlier target still on a lane, to two weeks after the last session or target, at least four weeks. A target is a
 * deadline, else a planned finish. Before the
 * clock is known, the first open session stands in for today. null when there are no lanes.
 */
export function lanesRange(lanes: CalendarLane[], now: number | null): { start: number; end: number } | null {
  if (!lanes.length) return null
  const anchors = lanes.map((lane) => lane.openFrom).filter((day) => day !== null)
  const anchor = now ?? Math.min(...(anchors.length ? anchors : lanes.map((lane) => lane.first)).map(dayOf))
  // A planned finish is drawn like a deadline, so the days reach it too.
  const deadlines = lanes
    .map((lane) => lane.target?.day ?? null)
    .filter((day) => day !== null)
    .map(dayOf)
  const start = Math.min(mondayOf(startOfDay(anchor)) - 7 * DAY, ...deadlines.map(mondayOf))
  const latest = Math.max(...lanes.map((lane) => dayOf(lane.last)), ...deadlines) + DAY
  return { start, end: Math.max(latest + ROOM_DAYS * DAY, start + MIN_DAYS * DAY) }
}

const daysBetween = (a: string, b: string) => Math.round((dayOf(b) - dayOf(a)) / DAY)

/** План к цели of the lane's course: days to spare before its target, negative when late; null without a target. */
export function laneSpare(lane: CalendarLane): number | null {
  return lane.target && lane.finish !== null ? gapTo(lane.target, lane.finish) : null
}

// `events.shift` takes at most 366 days; whole weeks keep each session on its weekday.
const MAX_MOVE = 364

/**
 * How far, in whole weeks of days, the sessions of the course that are not done may move, the missed ones with the
 * rest: `min` is the least move that has the first of them on `today` or later, so it is above 0 for a course that
 * is behind; `max` is what one shift allows. A move is 0 or within them. Null when nothing is left to move. `exact`
 * is for a course that is laid out again after the move: it need not keep its weekdays, so `min` is counted in days.
 */
export function laneMoveBounds(lane: CalendarLane, today: string, exact = false): { min: number; max: number } | null {
  if (lane.openFrom === null) return null
  const days = daysBetween(lane.openFrom, today)
  const min = exact ? days : Math.ceil(days / 7) * 7
  return { min: min === 0 ? 0 : min, max: MAX_MOVE }
}

/** `move` as the bounds allow it: 0 stays, and a move short of a least move above 0 becomes that move. */
export function clampLaneMove({ min, max }: { min: number; max: number }, move: number): number {
  if (move === 0 || (min > 0 && move < 0)) return 0
  return Math.min(max, Math.max(min, move))
}

/**
 * `move` a week later (`by` 1) or earlier (-1), over the moves the bounds leave out: from no move a course behind
 * goes straight to its least move, and from there back to none. The same `move` when there is nowhere to go.
 */
export function stepLaneMove(bounds: { min: number; max: number }, move: number, by: 1 | -1): number {
  const next = move + by * 7
  if (by < 0 && next > 0 && next < bounds.min) return 0
  return clampLaneMove(bounds, next)
}

/**
 * The move that has the course go on in the week of `day`, each session on its weekday, as its bounds allow. Null
 * when nothing is left to move.
 */
export function laneStartMove(lane: CalendarLane, day: string, today: string): number | null {
  const bounds = laneMoveBounds(lane, today)
  if (!bounds || lane.openFrom === null) return null
  const weeks = Math.round((mondayOf(dayOf(day)) - mondayOf(dayOf(lane.openFrom))) / DAY)
  return Math.min(bounds.max, Math.max(bounds.min, weeks))
}

/**
 * The move that has the course go on exactly on `day`, or today when `day` is past: for a course that is laid out
 * again afterwards, so its weekdays need not be kept. Null when nothing is left to move.
 */
export function laneStartDay(lane: CalendarLane, day: string, today: string): number | null {
  if (lane.openFrom === null) return null
  return Math.min(MAX_MOVE, daysBetween(lane.openFrom, day < today ? today : day))
}

/** The sessions an update gives another time. */
export function movedSessions(diff: PlanDiff): Set<string> {
  return new Set(
    diff.changed
      .filter(({ before, after }) => isSession(after) && (before.start !== after.start || before.end !== after.end))
      .map(({ after }) => after.uid),
  )
}

/** A lane an update changes: as it was and as it would be. Day counts are positive when later. */
export interface LaneChange {
  calendar: string
  before: CalendarLane
  after: CalendarLane
  /** Sessions of the lane that get another time */
  moved: number
  startDays: number
  endDays: number
}

/** The lanes on both sides whose sessions, span, deadline or planned finish differ, in the order of `after`. */
export function compareLanes(
  before: CalendarLane[],
  after: CalendarLane[],
  moved: ReadonlySet<string>,
): Map<string, LaneChange> {
  const was = new Map(before.map((lane) => [lane.calendar.id, lane]))
  const changed = new Map<string, LaneChange>()
  for (const lane of after) {
    const old = was.get(lane.calendar.id)
    if (!old) continue
    const change: LaneChange = {
      calendar: lane.calendar.id,
      before: old,
      after: lane,
      moved: lane.sessions.filter((session) => moved.has(session.uid)).length,
      startDays: daysBetween(old.first, lane.first),
      endDays: daysBetween(old.last, lane.last),
    }
    const retargeted = old.target?.kind !== lane.target?.kind || old.target?.day !== lane.target?.day
    if (change.moved || change.startDays || change.endDays || old.deadline !== lane.deadline || retargeted) {
      changed.set(lane.calendar.id, change)
    }
  }
  return changed
}
