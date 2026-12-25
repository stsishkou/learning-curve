import { eventSwitches } from './away'
import { awayUid, entryOfUid, patchedEntry } from './away-events'
import { blockedDays } from './blocked-days'
import { withGoal } from './brief'
import { finishedCourseIds } from './course-life'
import { titleInside } from './course-title'
import { DAY, HOUR, parseLocal, startOfDay, toLocalString, toMinsk, weekday, ymd } from './dates'
import {
  AWAY_DEFAULTS,
  AWAY_KINDS,
  type AwayKind,
  type AwaySwitches,
  type CoursePause,
  DAY_KINDS,
  type DayDraft,
  dayEntries,
  type DayEntry,
  mergeDays,
  parseDayDraft,
  parsePauses,
  parseSwitches,
} from './days'
import { deadlineOf } from './deadlines'
import {
  BUDGET_RANGE,
  EXAM_MARGIN_MAX,
  DAY_LIMIT_RANGE,
  GOAL_FIELDS,
  GOAL_MAX,
  HEX_COLOR,
  LOCAL_TIME,
  ORIGIN_FIELDS,
  STOPWATCH_FIELDS,
  TITLE_MAX,
  applyEdits,
  calendarDay,
  forgetFinish,
  forgetTime,
  halfHours,
  isRecord,
  mondayDay,
  NOTE_MAX,
  parsePatch,
  patchProblem,
  weekCapacityOf,
  without,
  withoutRecord,
  type EventPatch,
  type PlanEdits,
} from './edits'
import { defaultMargin, keepRecall, marginLeft } from './exam'
import { weekReview } from './goals'
import {
  canRepeat,
  isKindChoice,
  isRoutine,
  isSessionKind,
  isSystemCalendar,
  isTimeAway,
  PERSONAL_CALENDAR,
  type KindChoice,
} from './kinds'
import { cleanLabel, hasLabel, labelList, sameLabel } from './labels'
import type { Occurrence } from './occurrences'
import { placeOnward } from './place-onward'
import { isDone, isSession } from './progress'
import { queueOrder } from './queue'
import {
  PLAIN_WEEKLY_RULE,
  endedBefore,
  followingOf,
  withoutRepeatsOf,
  repeatEnd,
  repeatsBefore,
  repeatsOn,
  weekdaysOf,
} from './recurrence'
import { REMINDER_MAX, isReminder, type Reminder } from './reminder'
import { groupKey } from './sitting-state'
import { slideMoves } from './slide'
import { parseStudyTime, studyDayOf, windowsByDay } from './study-window'
import { deleteFromTrash, purgeTrash } from './trash'
import type { Plan, PlanEvent, SessionMove, StudyWindow, WeekCapacity, WeekNote } from './types'
import { keepWeekPlans } from './week-plan'

/** What a new event needs; the uid is assigned when the change is applied. */
export interface NewEvent {
  calendar: string
  title: string
  start: string
  end: string
  description: string
  /** `free` events do not count toward the weekly budget */
  availability: 'busy' | 'free'
  /**
   * `lab` for a hands-on session that cannot be paused, `quiz` and `exam` for the other checkpoints of a course; a
   * session is `study` when this is left out. `personal` for busy time away that is never study: an appointment, a
   * few hours of work. Anything added to «Личное» is `personal`. `milestone` is the calendar's deadline: all day and
   * free, with `start` and `end` both at 00:00 of its day
   */
  kind?: KindChoice | 'milestone' | 'routine'
  /**
   * A routine only (`kind: 'routine'`): its hours count toward the week's planned hours and its budget. Left out or
   * false, it is the gym's kind: a block next to the plan that takes room and counts for nothing
   */
  counts?: boolean | undefined
  /**
   * Makes the event repeat every week on the named days, e.g. `FREQ=WEEKLY;BYDAY=TU,TH`, through a last day when
   * the rule ends with one (`;UNTIL=20261210T205959Z`). `start` is the first repeat and must fall on one of those
   * days. A repeat is a habit, never a course session: it cannot be marked done
   */
  rrule?: string
  /**
   * An event without hours: `start` is 00:00 of its first day and `end` 00:00 of the day after its last. Busy, it
   * keeps study off those days and leaves the weekly budget as it is
   */
  allDay?: boolean | undefined
  /** The event's own reminder: minutes before its start, or `off`. Left out, it takes the person's usual lead */
  reminder?: Reminder | undefined
  /**
   * The session's length is already the course's real pace, as New course plans it from a page's lengths: forecasts
   * take it as it is
   */
  paced?: true | undefined
  /** Minutes of the course's stated length the session covers, before the pace (`PlanEvent.stated`) */
  stated?: number | undefined
}

/** A session of a course that is being added: its calendar is the course itself. */
export type NewSession = Omit<NewEvent, 'calendar'>

/** A goal for one session: one line that says how to tell the session is finished. */
export interface GoalLine {
  uid: string
  goal: string
}

/** One change a person makes to the plan in the viewer. The same value is applied in the browser and stored by the server. */
/** What one repeat may have of its own once it leaves its series */
export const REPEAT_FIELDS = ['title', 'description', 'calendar', 'done'] as const
export type RepeatFields = Partial<Pick<PlanEvent, (typeof REPEAT_FIELDS)[number]>>

/** What a series may change from one repeat on */
export const FOLLOWING_FIELDS = ['title', 'description', 'calendar', 'start', 'end', 'rrule'] as const
export type FollowingPatch = Pick<EventPatch, (typeof FOLLOWING_FIELDS)[number]>

/** Why `rrule` cannot start on `start`, or null. */
function ruleProblem(rrule: string, start: string): string | null {
  if (!PLAIN_WEEKLY_RULE.test(rrule)) return 'rrule must look like FREQ=WEEKLY;BYDAY=TU,TH'
  if (!weekdaysOf(rrule).includes(weekday(parseLocal(start)))) {
    return 'the first repeat must start on one of the days of its rrule'
  }
  return repeatEnd(rrule) <= parseLocal(start) ? 'the repeat ends before its first repeat' : null
}

/** A repeat was never a session of its course, so the one event left of it is not one either. */
const singleKind = (event: PlanEvent): Pick<EventPatch, 'kind'> =>
  isSessionKind(event.kind) && !isTimeAway(event) ? { kind: 'personal' } : {}

/** `patch` when it names nothing but `fields`, else null. */
function only<K extends keyof EventPatch>(patch: EventPatch | null, fields: readonly K[]): Pick<EventPatch, K> | null {
  if (!patch) return null
  const allowed: readonly string[] = fields
  return Object.keys(patch).every((key) => allowed.includes(key)) ? patch : null
}

export type PlanChange =
  /** `null` drops the manual changes of a generated event */
  | {
      type: 'event.patch'
      uid: string
      patch: EventPatch | null
      slide?: true | undefined
      moves?: SessionMove[] | undefined
      splits?: SessionSplit[] | undefined
    }
  /**
   * Adds one event. A busy whole day that keeps study off may bring what happens to the open sessions on its days, in
   * the same step: `slide` as `events.slide` from its first day, or `moves` and `splits`, the slots and sittings a
   * re-balance gave them
   */
  | {
      type: 'event.add'
      event: NewEvent
      slide?: true | undefined
      moves?: SessionMove[] | undefined
      splits?: SessionSplit[] | undefined
    }
  /** Moves the event to the trash */
  | { type: 'event.remove'; uid: string }
  /**
   * Moves one repeat of a series and leaves the others where they are: the repeat on `day` (`YYYY-MM-DD`) is
   * skipped and an event of its own takes its place at `start`–`end`, with the `fields` that differ for it. The new
   * event remembers its series and its day there
   */
  | {
      type: 'event.detach'
      uid: string
      day: string
      start: string
      end: string
      fields?: RepeatFields | undefined
      slide?: true | undefined
      moves?: SessionMove[] | undefined
      splits?: SessionSplit[] | undefined
    }
  /**
   * Changes a series from its repeat on `day` (`YYYY-MM-DD`) on: the series ends the day before, and a new series
   * starts on `day` with the `patch` applied, whose `start` and `end` are its first repeat. `patch: null` stops the
   * series there, and takes along the repeats moved alone from that day on. On the first repeat it is the whole
   * series that changes or goes
   */
  | {
      type: 'event.following'
      uid: string
      day: string
      patch: FollowingPatch | null
      slide?: true | undefined
      moves?: SessionMove[] | undefined
      splits?: SessionSplit[] | undefined
    }
  /**
   * Splits a session into parts that add up to its length: the first part keeps the event and its uid, the others
   * are new events with the same title and notes
   */
  | { type: 'event.split'; uid: string; parts: Slot[] }
  /**
   * Without an id a new calendar is created. `short` is the course's name in exported titles: left out it stays
   * as it was, and an empty one clears it. A session of the calendar whose title opens with that name and a
   * dash loses them: the calendar says the course.
   */
  | { type: 'calendar.save'; id?: string | undefined; name: string; color: string; short?: string | undefined }
  /** Moves the calendar and its events to the trash */
  | { type: 'calendar.remove'; id: string }
  /** Moves every event of the calendar to the trash and keeps the calendar */
  | { type: 'calendar.clear'; id: string }
  /** Lists the calendars in this order; the ones not named follow in their own order */
  | { type: 'calendars.order'; ids: string[] }
  /** Puts these courses first in the queue order, in this order; the others follow in their queue order */
  | { type: 'queue.order'; ids: string[] }
  /** Hides the calendar and its events from every view, or shows them again; they stay planned */
  | { type: 'calendar.hide'; id: string; hidden: boolean }
  /** Gives the calendar these labels, all of them: an empty list takes every label off */
  | { type: 'calendar.labels'; id: string; labels: string[] }
  /**
   * Gives the calendar its planned finish, the `day` (`YYYY-MM-DD`) its course is meant to be done by; null clears it.
   * It is not a deadline: no rule checks it and no session move changes it
   */
  | { type: 'calendar.finish'; id: string; day: string | null }
  /**
   * Makes the deadline of the calendar `id` an exam, or a plain "finish by" again with `exam: null`. The exam keeps
   * `margin` days (7 or a tenth of the course's span, when left out) before its date for recall: the material is meant
   * to end before them, and the course's recall sessions are placed in them, move with the date and go when the
   * deadline stops being an exam. Needs a deadline
   */
  | { type: 'calendar.exam'; id: string; exam: { margin?: number | undefined } | null }
  /**
   * The days the course `id` is paused, the whole list: its sessions stay off them while the others go on. `slide`
   * also moves its open sessions on those days past them.
   */
  | { type: 'calendar.pause'; id: string; pauses: CoursePause[]; slide?: true }
  /**
   * Sets the course `id` aside without finishing it, or picks it up again. Aside, its sessions not done leave the plan
   * and nothing reads as missed; picked up, they are placed again from now on, as a re-balance places them
   */
  | { type: 'calendar.aside'; id: string; aside: boolean }
  /** Renames a label on every calendar that carries it; `to: null` takes it off all of them */
  | { type: 'label.rename'; from: string; to: string | null }
  /** Hides every calendar that carries the label, or shows them all again, as one step */
  | { type: 'label.hide'; label: string; hidden: boolean }
  /** Keeps the review of the week starting on Monday `week`: the note, with the week's numbers as they are now */
  | { type: 'week.review'; week: string; note: string }
  /** Brings back the listed events and calendars, or the whole trash when neither is given */
  | { type: 'trash.restore'; events?: string[] | undefined; calendars?: string[] | undefined }
  /**
   * Removes the listed events and calendars from the trash for good (a calendar with the events that would come back
   * with it), or the whole trash when neither is given
   */
  | { type: 'trash.empty'; events?: string[] | undefined; calendars?: string[] | undefined }
  /**
   * Moves every session that is not done and starts on `from` (`YYYY-MM-DD`) or later by days, hours or both, in the
   * `calendars` named or in all of them: the way to catch up after time off, or to study later in the day. With
   * `deadlines`, the deadlines of those calendars move by the same days, whatever their date
   */
  | {
      type: 'events.shift'
      /** Ids, each once; absent for every calendar */
      calendars?: string[] | undefined
      from: string
      days?: number | undefined
      hours?: number | undefined
      deadlines?: true | undefined
    }
  /**
   * Puts several sessions into new slots as one step: a catch-up scenario, or the re-balance of `calendar`, or of
   * `calendars` when it took several. A move with a `day` takes that one occurrence of a repeat out of its series.
   * `splits` are sessions a re-balance puts in sittings, each split as `event.split` does, in the same step
   */
  | {
      type: 'events.move'
      moves: SessionMove[]
      paced?: boolean | undefined
      reason?: 'rebalance' | undefined
      calendar?: string | undefined
      calendars?: string[] | undefined
      splits?: SessionSplit[] | undefined
    }
  /** Marks several sessions done or not done as one step; `actual` logs the minutes some of them took, by uid */
  | { type: 'events.done'; uids: string[]; done: boolean; actual?: Record<string, number> | undefined }
  /**
   * Finishes a session timed by the Focus page's stopwatch: done, with the minutes worked, the moment the stopwatch
   * first started (Minsk wall-clock) and the minutes it stood paused. Only the app sends it, never an update
   */
  | { type: 'session.finish'; uid: string; actual: number; began: string; paused: number }
  /**
   * Takes an open session of a later day to work on now: it moves to `start`–`end` and keeps the day it left, and
   * `moves` slide the sessions after it in its course into the slots that frees. Only the app sends it, never an update
   */
  | { type: 'session.pull'; uid: string; start: string; end: string; moves: SessionMove[] }
  /** Adds another sitting of the session `uid` belongs to, linked to it, and marks its latest done sitting unfinished */
  | { type: 'session.continue'; uid: string; start: string; end: string }
  /** Gives the plan another name: the heading of the viewer and the names of the files it downloads */
  | { type: 'plan.rename'; title: string }
  /** Names the calendar whose deadline the countdown follows; null: the nearest deadline, whichever calendar's it is */
  | { type: 'plan.countdown'; calendar: string | null }
  /** Hours of study a week may hold */
  | { type: 'plan.budget'; hours: number }
  /** The most hours of study in one day; null: no limit */
  | { type: 'plan.dayLimit'; hours: number | null }
  /** Whether Progress says facts only, with no lateness and no forecast against a target (PRG-quiet) */
  | { type: 'plan.quiet'; on: boolean }
  /** Whether the free-slot placer prefers the person's good hours among slots the other rules allow (GH-switch) */
  | { type: 'plan.goodHours'; on: boolean }
  /** Whether the week streak is shown (REW-streak-off) */
  | { type: 'plan.streak'; shown: boolean }
  /** Rests the week starting on Monday `week`, or lets it count again: a paused week neither counts nor breaks the run */
  | { type: 'streak.pause'; week: string; paused: boolean }
  /** Lowers the week starting on Monday `week` to a share of its budget or to hours; null: the week as usual (CAP-week-fraction) */
  | { type: 'week.capacity'; week: string; capacity: WeekCapacity | null }
  /** The weekdays and hours kept for study; null: Monday to Friday at the hours the sessions keep */
  | { type: 'plan.studyTime'; windows: StudyWindow[] | null }
  /** Whether a kind of time away counts as a day off and whether study may happen there; null: the defaults */
  | {
      type: 'plan.away'
      kind: AwayKind
      switches: AwaySwitches | null
      slide?: true | undefined
      moves?: SessionMove[] | undefined
      splits?: SessionSplit[] | undefined
    }
  /**
   * Moves the open sessions past the days without study: in each calendar with a session on such a day on or after
   * `from`, that session and the later ones refill the days the course studies on, in order
   */
  | { type: 'events.slide'; from: string; calendars?: string[] | undefined }
  /**
   * Sets days apart from study, or changes the entry with that `id`. It moves no session unless `slide`, `moves` or
   * `splits` is set: with `slide` the open sessions on those days go past them in the same step, as `events.slide`
   * from the entry's first day would move them, and finding none to move is not a failure; `moves` and `splits` are
   * the slots and sittings a re-balance worked out on the plan with these days gave them, stored in the same step
   */
  | {
      type: 'day.save'
      entry: DayDraft
      slide?: true | undefined
      moves?: SessionMove[] | undefined
      splits?: SessionSplit[] | undefined
    }
  /** Takes the entry away, one of the plan's own content too */
  | { type: 'day.remove'; id: string }
  /** Adds the review sessions of one finished module, as one step */
  | { type: 'reviews.plan'; reviews: NewEvent[] }
  /**
   * Drafted goals, by an agent first: each session keeps its description and holds the draft until the person answers
   * it with `goal.decide`
   */
  | { type: 'goal.draft'; goals: GoalLine[] }
  /**
   * The person's answer to drafted goals, as one step: each kept one, as the person left it, becomes the session's
   * `Done:` line; each dropped one goes
   */
  | { type: 'goal.decide'; keep: GoalLine[]; drop: string[] }
  /** Adds a course as one step: a new calendar with that name and color, and its sessions in it */
  | {
      type: 'course.add'
      name: string
      color: string
      sessions: NewSession[]
      labels?: string[] | undefined
      /** The course's name in exported titles; the calendar's name when left out */
      short?: string | undefined
      /** The planned finish, `YYYY-MM-DD`; the session day of its last session when left out */
      finish?: string | undefined
    }
  /** Adds several events to calendars that exist, as one step */
  | { type: 'events.add'; events: NewEvent[] }

/** A stretch of time as wall-clock strings; it may run past midnight. */
export interface Slot {
  start: string
  end: string
}

/** A session put in sittings, as `event.split` splits it: the first part keeps its uid */
export interface SessionSplit {
  uid: string
  parts: Slot[]
}

/** At most this many parts come out of one session. */
export const SPLIT_PARTS_MAX = 8

/** A change that cannot be applied; `message` is safe to show. */
export class PlanChangeError extends Error {}

const SYSTEM_STAYS =
  '«Личное» (personal) is the calendar of time away: it cannot be removed or hidden. It may be renamed, recoloured or emptied'

const PATCH_PROBLEMS = {
  order: 'The event must end after it starts',
  kind: 'Only a session (study, lab, quiz or exam) or busy time away with hours changes its kind',
} as const

const SLIDE_OR_MOVES = 'Send slide or moves and splits, not both'

/** Each split of a list, read as `event.split` reads one. */
function parseSplits(splits: unknown): SessionSplit[] {
  if (!Array.isArray(splits)) return fail('splits must list sessions and their parts')
  return splits.map((split: unknown) => {
    const parsed = parseChange({ ...(isRecord(split) ? split : {}), type: 'event.split' })
    return parsed.type === 'event.split' ? { uid: parsed.uid, parts: parsed.parts } : fail('A split needs its parts')
  })
}

/**
 * What a change that sets time away says about the open sessions on its days: `slide`, or `moves` and `splits`, the
 * slots and sittings a re-balance gave them. Fails on anything else.
 */
function parseFollow(input: Record<string, unknown>): Follow {
  const { slide, moves, splits } = input
  if (slide !== undefined && typeof slide !== 'boolean') return fail('slide is true or false')
  if (slide !== undefined && (moves !== undefined || splits !== undefined)) return fail(SLIDE_OR_MOVES)
  if (moves === undefined && splits === undefined) return slide ? { slide: true } : {}
  if (moves !== undefined && (!Array.isArray(moves) || !moves.length)) {
    return fail('moves must be a list of sessions and their slots')
  }
  const sittings = splits === undefined ? [] : parseSplits(splits)
  if (splits !== undefined && !sittings.length) return fail('splits must list sessions and their parts')
  return {
    ...(Array.isArray(moves)
      ? {
          moves: moves.map((move: unknown): SessionMove => {
            if (!isRecord(move) || typeof move.uid !== 'string' || !move.uid) return fail('A move needs a uid')
            const { uid, start, end, ...rest } = move
            if (
              typeof start !== 'string' ||
              typeof end !== 'string' ||
              !LOCAL_TIME.test(start) ||
              !LOCAL_TIME.test(end)
            ) {
              return fail('Times must look like 2026-11-23T12:00')
            }
            if (Object.keys(rest).length) return fail('A move has a uid, a start and an end, nothing else')
            return { uid, start, end }
          }),
        }
      : {}),
    ...(sittings.length ? { splits: sittings } : {}),
  }
}

const fail = (message: string): never => {
  throw new PlanChangeError(message)
}

interface Follow {
  slide?: true | undefined
  moves?: SessionMove[] | undefined
  splits?: SessionSplit[] | undefined
}

/**
 * Changes that may keep study off days they did not before, by moving time away or turning its switch: what they say
 * about the open sessions on those days rides on them. `event.add` and `day.save` check their own.
 */
const followsNewDays = (
  change: PlanChange,
): change is Extract<PlanChange, { type: 'event.patch' | 'event.detach' | 'event.following' | 'plan.away' }> =>
  change.type === 'event.patch' ||
  change.type === 'event.detach' ||
  change.type === 'event.following' ||
  change.type === 'plan.away'

/**
 * `saved` with the open sessions on the days just set apart slid past them from `from`, or put in `moves` and
 * `splits`, each split as `event.split` splits it.
 */
function followUp(
  base: Plan,
  saved: PlanEdits,
  from: string,
  { slide, moves, splits }: Follow,
  now: number,
): PlanEdits {
  if (slide && (moves || splits)) fail(SLIDE_OR_MOVES)
  const plan = applyEdits(base, saved).plan
  if (moves || splits) {
    refuseMoves(plan, [
      ...(moves ?? []).map(({ uid, start }) => ({ uid, starts: [start] })),
      ...(splits ?? []).map(({ uid, parts }) => ({ uid, starts: parts.map((part) => part.start) })),
    ])
  }
  const moved = (moves ?? (slide ? slideMoves(plan, { from }) : [])).reduce(
    (sofar, { uid, start, end }) => applyOne(base, sofar, { type: 'event.patch', uid, patch: { start, end } }, now),
    saved,
  )
  return (splits ?? []).reduce(
    (sofar, { uid, parts }) => applyOne(base, sofar, { type: 'event.split', uid, parts }, now),
    moved,
  )
}

/**
 * Fails unless each session moved or split is an open single session, moved once, to days its course still studies
 * on in `plan`: the moves ride on a change that sets days apart, and must not undo it or move what is not theirs.
 */
function refuseMoves(plan: Plan, moves: { uid: string; starts: string[] }[]): void {
  const seen = new Set<string>()
  for (const { uid, starts } of moves) {
    const event = plan.events.find((e) => e.uid === uid)
    if (!event || !isSession(event) || event.done || event.rrule) fail(`"${uid}" is not an open session to move`)
    else if (seen.has(uid)) fail(`"${uid}" is moved twice: a session moves once`)
    else refuseDaysOff(plan, event, starts)
    seen.add(uid)
  }
}

/**
 * Fails when one of `starts` falls on a study day `event`'s course keeps off in `plan`: the study day of a start
 * after midnight inside a window of the plan that opened the evening before is that evening.
 */
function refuseDaysOff(plan: Plan, event: PlanEvent, starts: readonly string[]): void {
  const blocked = blockedDays(plan, event.calendar)
  const byDay = windowsByDay(plan.meta.studyTime ?? [])
  const day = starts.map((start) => ymd(studyDayOf(parseLocal(start), byDay))).find((d) => blocked.has(d))
  if (day !== undefined) fail(`"${event.uid}" cannot move to ${day}, a day without study`)
}

/** The most minutes of a course's stated length one session covers: a day */
const STATED_MAX = 1440

function parseNewSession(raw: unknown): NewSession {
  const patch = parsePatch(
    isRecord(raw)
      ? { ...raw, rrule: undefined, calendar: undefined, kind: undefined, paced: undefined, stated: undefined }
      : raw,
  )
  if (!isRecord(raw) || !patch?.title || !patch.start || !patch.end) {
    return fail('A new event needs a title, a start and an end, with times like 2026-11-23T12:00')
  }
  const event: NewSession = {
    title: patch.title,
    start: patch.start,
    end: patch.end,
    description: patch.description ?? '',
    availability: raw.availability === 'free' ? 'free' : 'busy',
  }
  if (isKindChoice(raw.kind) && raw.kind !== 'study') event.kind = raw.kind
  if (raw.kind === 'routine') {
    if (typeof raw.rrule !== 'string') return fail(`"${patch.title}": a routine repeats: give it an rrule`)
    if (raw.allDay === true || raw.availability === 'free') {
      return fail(`"${patch.title}": a routine is a timed, busy block`)
    }
    if (raw.counts !== undefined && typeof raw.counts !== 'boolean') {
      return fail(`"${patch.title}": counts is true or false`)
    }
    event.kind = 'routine'
    if (raw.counts === true) event.counts = true
  } else if (raw.counts !== undefined) {
    return fail(`"${patch.title}": counts belongs to a routine`)
  }
  if (raw.kind === 'milestone') {
    if (patch.start !== patch.end || !patch.start.endsWith('T00:00')) {
      return fail(`"${patch.title}": a milestone starts and ends at 00:00 of its day`)
    }
    if (raw.rrule !== undefined) return fail(`"${patch.title}": a milestone never repeats`)
    return { ...event, kind: 'milestone', availability: 'free' }
  }
  if (raw.rrule !== undefined) {
    const { rrule } = raw
    const rule = typeof rrule === 'string' ? rrule : ''
    const problem = ruleProblem(rule, patch.start)
    if (problem) return fail(`"${patch.title}": ${problem}`)
    event.rrule = rule
  }
  if (raw.allDay !== undefined && typeof raw.allDay !== 'boolean') {
    return fail(`"${patch.title}": allDay is true or false`)
  }
  if (raw.allDay === true) {
    if (!patch.start.endsWith('T00:00') || !patch.end.endsWith('T00:00') || patch.end <= patch.start) {
      return fail(
        `"${patch.title}": an all-day event starts at 00:00 of its first day and ends at 00:00 after its last`,
      )
    }
    event.allDay = true
  }
  if (raw.reminder !== undefined) {
    if (!isReminder(raw.reminder)) {
      return fail(`"${patch.title}": reminder is minutes before the start, up to ${REMINDER_MAX}, or "off"`)
    }
    event.reminder = raw.reminder
  }
  if (raw.paced !== undefined) {
    if (typeof raw.paced !== 'boolean') return fail(`"${patch.title}": paced is true or false`)
    if (raw.paced) event.paced = true
  }
  if (raw.stated !== undefined) {
    const { stated } = raw
    if (typeof stated !== 'number' || !Number.isInteger(stated) || stated < 1 || stated > STATED_MAX) {
      return fail(`"${patch.title}": stated is whole minutes from 1 to ${STATED_MAX}`)
    }
    event.stated = stated
  }
  return event
}

function parseNewEvent(raw: unknown): NewEvent {
  const session = parseNewSession(raw)
  const calendar = isRecord(raw) && typeof raw.calendar === 'string' ? raw.calendar.trim() : ''
  return calendar ? { calendar, ...session } : fail(`"${session.title}": a new event needs a calendar`)
}

/** At most this many events come in one change: more is a mistake, not a plan. */
const MANY_MAX = 400

function parseMany<T>(value: unknown, name: string, parse: (raw: unknown) => T): T[] {
  if (!Array.isArray(value) || !value.length) return fail(`${name} must list the events to add`)
  if (value.length > MANY_MAX) return fail(`${name} lists more than ${MANY_MAX} events`)
  return value.map(parse)
}

/** Goals for sessions from untrusted input: one line each, of 1 to `GOAL_MAX` characters. */
function goalLines(value: unknown, name: string): GoalLine[] {
  if (!Array.isArray(value) || !value.length) return fail(`${name} must list sessions and their goals`)
  if (value.length > MANY_MAX) return fail(`${name} lists more than ${MANY_MAX} goals`)
  return value.map((item: unknown): GoalLine => {
    if (!isRecord(item) || typeof item.uid !== 'string' || !item.uid) return fail(`Each of ${name} needs a uid`)
    const goal = typeof item.goal === 'string' ? item.goal.replaceAll(/\s+/g, ' ').trim() : ''
    if (!goal || goal.length > GOAL_MAX) {
      return fail(`The goal of "${item.uid}" must be one line of 1 to ${GOAL_MAX} characters`)
    }
    return { uid: item.uid, goal }
  })
}

/** Reads a change from untrusted input. Throws `PlanChangeError` when it is malformed. */
export function parseChange(input: unknown): PlanChange {
  if (!isRecord(input) || typeof input.type !== 'string') return fail('A change needs a type')
  const text = (key: string): string => {
    const value = input[key]
    return typeof value === 'string' && value.trim() ? value.trim() : fail(`${key} is required`)
  }
  const idList = (key: string): string[] | undefined => {
    const value = input[key]
    if (value === undefined) return undefined
    return Array.isArray(value) && value.every((id) => typeof id === 'string')
      ? value
      : fail(`${key} must be a list of ids`)
  }
  switch (input.type) {
    case 'event.patch': {
      if (input.patch === null) return { type: 'event.patch', uid: text('uid'), patch: null, ...parseFollow(input) }
      const raw = input.patch
      if (isRecord(raw) && STOPWATCH_FIELDS.some((key) => raw[key] !== undefined)) {
        return fail(`${STOPWATCH_FIELDS.join(', ')} are written by the stopwatch of the Focus page, never sent`)
      }
      if (isRecord(raw) && ORIGIN_FIELDS.some((key) => raw[key] !== undefined)) {
        return fail(`${ORIGIN_FIELDS.join(' and ')} are kept by the app, never sent`)
      }
      if (isRecord(raw) && GOAL_FIELDS.some((key) => raw[key] !== undefined)) {
        return fail('A drafted goal is written by goal.draft and answered by goal.decide, never patched')
      }
      const patch = parsePatch(raw)
      return patch
        ? { type: 'event.patch', uid: text('uid'), patch, ...parseFollow(input) }
        : fail('patch has a field of the wrong type or format')
    }
    case 'event.add':
      return { type: 'event.add', event: parseNewEvent(input.event), ...parseFollow(input) }
    case 'reviews.plan':
      return { type: 'reviews.plan', reviews: parseMany(input.reviews, 'reviews', parseNewEvent) }
    case 'events.add':
      return { type: 'events.add', events: parseMany(input.events, 'events', parseNewEvent) }
    case 'course.add': {
      const color = text('color')
      if (!HEX_COLOR.test(color)) return fail('color must look like #1a2b3c')
      const labels = labelList(input.labels)
      const finish = input.finish === undefined ? undefined : calendarDay(input.finish)
      if (finish === null) return fail('finish must be a day like 2026-11-23, or left out')
      return {
        type: 'course.add',
        name: text('name'),
        color,
        sessions: parseMany(input.sessions, 'sessions', parseNewSession),
        ...(labels.length ? { labels } : {}),
        ...(typeof input.short === 'string' && input.short.trim() ? { short: input.short.trim() } : {}),
        ...(finish ? { finish } : {}),
      }
    }
    case 'event.remove':
      return { type: 'event.remove', uid: text('uid') }
    case 'plan.rename':
      return { type: 'plan.rename', title: text('title').slice(0, TITLE_MAX) }
    case 'plan.countdown':
      return { type: 'plan.countdown', calendar: input.calendar === null ? null : text('calendar') }
    case 'plan.budget': {
      const hours = halfHours(input.hours, BUDGET_RANGE)
      if (hours === null) return fail(`hours must be ${BUDGET_RANGE.min} to ${BUDGET_RANGE.max}`)
      return { type: 'plan.budget', hours }
    }
    case 'plan.dayLimit': {
      if (input.hours === null) return { type: 'plan.dayLimit', hours: null }
      const hours = halfHours(input.hours, DAY_LIMIT_RANGE)
      if (hours === null) return fail(`hours must be ${DAY_LIMIT_RANGE.min} to ${DAY_LIMIT_RANGE.max}, or null`)
      return { type: 'plan.dayLimit', hours }
    }
    case 'plan.quiet':
      return typeof input.on === 'boolean' ? { type: 'plan.quiet', on: input.on } : fail('on must be true or false')
    case 'plan.goodHours':
      return typeof input.on === 'boolean' ? { type: 'plan.goodHours', on: input.on } : fail('on must be true or false')
    case 'plan.streak':
      return typeof input.shown === 'boolean'
        ? { type: 'plan.streak', shown: input.shown }
        : fail('shown must be true or false')
    case 'streak.pause': {
      const week = mondayDay(input.week)
      if (!week) return fail('week must be a Monday, YYYY-MM-DD')
      return typeof input.paused === 'boolean'
        ? { type: 'streak.pause', week, paused: input.paused }
        : fail('paused must be true or false')
    }
    case 'week.capacity': {
      const week = mondayDay(input.week)
      if (!week) return fail('week must be a Monday, YYYY-MM-DD')
      if (input.capacity === null) return { type: 'week.capacity', week, capacity: null }
      const capacity = weekCapacityOf(input.capacity)
      return capacity
        ? { type: 'week.capacity', week, capacity }
        : fail('capacity must be { share: 0.05 to 1 }, { hours: 0 to 80 } or null')
    }
    case 'plan.away': {
      const kind = AWAY_KINDS.find((k) => k === input.kind) ?? fail(`kind must be one of ${AWAY_KINDS.join(', ')}`)
      if (input.switches === null) return { type: 'plan.away', kind, switches: null, ...parseFollow(input) }
      const switches = parseSwitches(input.switches) ?? fail('switches must be { dayOff, study } as booleans, or null')
      return { type: 'plan.away', kind, switches, ...parseFollow(input) }
    }
    case 'plan.studyTime': {
      if (input.windows === null) return { type: 'plan.studyTime', windows: null }
      const windows = parseStudyTime(input.windows)
      if (!windows) {
        return fail('windows must have hours like 19:00 to 22:30, with a gap between two of one weekday, or be null')
      }
      return { type: 'plan.studyTime', windows }
    }
    case 'events.slide': {
      const from = text('from')
      if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) return fail('from must look like 2026-11-23')
      const { calendars } = input
      if (calendars === undefined) return { type: 'events.slide', from }
      const valid =
        Array.isArray(calendars) &&
        calendars.length > 0 &&
        calendars.every((id): id is string => typeof id === 'string' && id !== '')
      return valid
        ? { type: 'events.slide', from, calendars: [...new Set(calendars)] }
        : fail('calendars must be a list of calendar ids; leave it out for all')
    }
    case 'day.save': {
      const entry = parseDayDraft(input.entry)
      if (!entry) {
        return fail(`entry needs a kind (${DAY_KINDS.join(', ')}) and a day like 2026-12-24, with "to" on or after it`)
      }
      const id = isRecord(input.entry) && typeof input.entry.id === 'string' ? input.entry.id : ''
      if (entry.calendars) return fail(PAUSE_NOT_DAY)
      return { type: 'day.save', entry: id ? { ...entry, id } : entry, ...parseFollow(input) }
    }
    case 'day.remove':
      return { type: 'day.remove', id: text('id') }
    case 'calendar.save': {
      const color = text('color')
      if (!HEX_COLOR.test(color)) return fail('color must look like #1a2b3c')
      const id = typeof input.id === 'string' && input.id ? input.id : undefined
      const short = typeof input.short === 'string' ? { short: input.short.trim() } : {}
      return { type: 'calendar.save', id, name: text('name'), color, ...short }
    }
    case 'event.detach': {
      const [day, start, end] = [text('day'), text('start'), text('end')]
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return fail('day must look like 2026-11-23')
      if (!LOCAL_TIME.test(start) || !LOCAL_TIME.test(end)) return fail('Times must look like 2026-11-23T12:00')
      if (input.fields === undefined)
        return { type: 'event.detach', uid: text('uid'), day, start, end, ...parseFollow(input) }
      const fields = only(parsePatch(input.fields), REPEAT_FIELDS)
      return fields
        ? { type: 'event.detach', uid: text('uid'), day, start, end, fields, ...parseFollow(input) }
        : fail(`fields may carry ${REPEAT_FIELDS.join(', ')}`)
    }
    case 'event.following': {
      const day = text('day')
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return fail('day must look like 2026-11-23')
      if (input.patch === null)
        return { type: 'event.following', uid: text('uid'), day, patch: null, ...parseFollow(input) }
      const patch = only(parsePatch(input.patch), FOLLOWING_FIELDS)
      return patch
        ? { type: 'event.following', uid: text('uid'), day, patch, ...parseFollow(input) }
        : fail(`patch may carry ${FOLLOWING_FIELDS.join(', ')}`)
    }
    case 'event.split': {
      const { parts } = input
      if (!Array.isArray(parts) || parts.length < 2 || parts.length > SPLIT_PARTS_MAX) {
        return fail(`parts must list 2 to ${SPLIT_PARTS_MAX} slots`)
      }
      return {
        type: 'event.split',
        uid: text('uid'),
        parts: parts.map((part: unknown): Slot => {
          const start = isRecord(part) ? part.start : undefined
          const end = isRecord(part) ? part.end : undefined
          return typeof start === 'string' && typeof end === 'string' && LOCAL_TIME.test(start) && LOCAL_TIME.test(end)
            ? { start, end }
            : fail('A part needs a start and an end like 2026-11-23T12:00')
        }),
      }
    }
    case 'calendar.remove':
      return { type: 'calendar.remove', id: text('id') }
    case 'calendar.clear':
      return { type: 'calendar.clear', id: text('id') }
    case 'calendars.order':
    case 'queue.order': {
      const { ids } = input
      if (
        !Array.isArray(ids) ||
        !ids.length ||
        !ids.every((id): id is string => typeof id === 'string' && id !== '') ||
        new Set(ids).size !== ids.length
      ) {
        return fail('ids must list calendar ids, each once')
      }
      return { type: input.type, ids }
    }
    case 'calendar.hide':
      return typeof input.hidden === 'boolean'
        ? { type: 'calendar.hide', id: text('id'), hidden: input.hidden }
        : fail('hidden must be true or false')
    case 'calendar.labels':
      return Array.isArray(input.labels)
        ? { type: 'calendar.labels', id: text('id'), labels: labelList(input.labels) }
        : fail('labels must list texts; an empty list takes every label off')
    case 'calendar.pause': {
      const pauses = parsePauses(input.pauses)
      if (!pauses) return fail('pauses must list the days the course is paused: each a from and a to on or after it')
      if (input.slide !== undefined && typeof input.slide !== 'boolean') return fail('slide is true or false')
      return { type: 'calendar.pause', id: text('id'), pauses, ...(input.slide ? { slide: true } : {}) }
    }
    case 'calendar.aside':
      return typeof input.aside === 'boolean'
        ? { type: 'calendar.aside', id: text('id'), aside: input.aside }
        : fail('aside must be true or false')
    case 'calendar.finish': {
      const id = text('id')
      if (input.day === null) return { type: 'calendar.finish', id, day: null }
      const day = calendarDay(input.day)
      return day ? { type: 'calendar.finish', id, day } : fail('day must be a day like 2026-11-23, or null to clear it')
    }
    case 'calendar.exam': {
      const id = text('id')
      if (input.exam === null) return { type: 'calendar.exam', id, exam: null }
      const exam = input.exam
      if (!isRecord(exam)) return fail('exam must be an object like {"margin": 7}, or null for a plain deadline')
      const { margin } = exam
      if (
        margin !== undefined &&
        (typeof margin !== 'number' || !Number.isInteger(margin) || margin < 1 || margin > EXAM_MARGIN_MAX)
      ) {
        return fail(`margin must be a whole number of days from 1 to ${EXAM_MARGIN_MAX}, or left out`)
      }
      return { type: 'calendar.exam', id, exam: margin === undefined ? {} : { margin } }
    }
    case 'label.rename': {
      const from = cleanLabel(text('from'))
      if (input.to === null) return { type: 'label.rename', from, to: null }
      const to = cleanLabel(text('to'))
      return to ? { type: 'label.rename', from, to } : fail('to must name the label')
    }
    case 'label.hide':
      return typeof input.hidden === 'boolean'
        ? { type: 'label.hide', label: cleanLabel(text('label')), hidden: input.hidden }
        : fail('hidden must be true or false')
    case 'week.review': {
      const week = mondayDay(input.week)
      if (!week) return fail('week must be a Monday, YYYY-MM-DD')
      return { type: 'week.review', week, note: typeof input.note === 'string' ? input.note : '' }
    }
    case 'trash.restore':
      return { type: 'trash.restore', events: idList('events'), calendars: idList('calendars') }
    case 'trash.empty':
      return { type: 'trash.empty', events: idList('events'), calendars: idList('calendars') }
    case 'events.shift': {
      const amount = (key: 'days' | 'hours', valid: (n: number) => boolean, message: string): number | undefined => {
        const value = input[key]
        if (value === undefined || value === 0) return undefined
        return typeof value === 'number' && valid(value) ? value : fail(message)
      }
      const days = amount('days', (n) => Number.isInteger(n) && Math.abs(n) <= 366, 'days must be a whole number')
      const hours = amount(
        'hours',
        (n) => Number.isInteger(n * 2) && Math.abs(n) <= 23.5,
        'hours must be whole or half, less than a day',
      )
      if (days === undefined && hours === undefined) return fail('Give days or hours to shift by, not zero')
      const from = text('from')
      if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) return fail('from must look like 2026-11-23')
      // A change stored before a shift could take several calendars names its one `calendar`.
      const { calendars = typeof input.calendar === 'string' && input.calendar ? [input.calendar] : undefined } = input
      const valid =
        calendars === undefined ||
        (Array.isArray(calendars) &&
          calendars.length > 0 &&
          calendars.every((id): id is string => typeof id === 'string' && id !== '') &&
          new Set(calendars).size === calendars.length)
      if (!valid) return fail('calendars must be a list of calendar ids, each once; leave it out for all')
      const { deadlines = false } = input
      if (typeof deadlines !== 'boolean') return fail('deadlines must be true or left out')
      if (deadlines && days === undefined) return fail('deadlines needs days')
      return {
        type: 'events.shift',
        calendars,
        from,
        days,
        hours,
        ...(deadlines ? { deadlines: true } : {}),
      }
    }
    case 'events.move': {
      const { moves, reason, calendar, calendars, splits } = input
      const sittings = splits === undefined ? [] : parseSplits(splits)
      if (!Array.isArray(moves) || (!moves.length && !sittings.length)) {
        return fail('moves must be a list of sessions and their slots')
      }
      if (reason !== undefined && reason !== 'rebalance') return fail('reason can only be "rebalance"')
      if (calendars !== undefined && (!Array.isArray(calendars) || !calendars.every((id) => typeof id === 'string'))) {
        return fail('calendars must list the ids of the calendars re-balanced')
      }
      return {
        type: 'events.move',
        moves: moves.map((move: unknown) => {
          if (!isRecord(move) || typeof move.uid !== 'string') return fail('A move needs a uid')
          const { uid, start, end, day } = move
          if (
            typeof start !== 'string' ||
            typeof end !== 'string' ||
            !LOCAL_TIME.test(start) ||
            !LOCAL_TIME.test(end)
          ) {
            return fail('Times must look like 2026-11-23T12:00')
          }
          if (day === undefined) return { uid, start, end }
          if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) {
            return fail('day must look like 2026-11-23')
          }
          return { uid, start, end, day }
        }),
        paced: input.paced === true ? true : undefined,
        reason: reason === 'rebalance' ? 'rebalance' : undefined,
        calendar: typeof calendar === 'string' && calendar ? calendar : undefined,
        ...(Array.isArray(calendars) && calendars.length
          ? { calendars: calendars.filter((id) => typeof id === 'string') }
          : {}),
        ...(sittings.length ? { splits: sittings } : {}),
      }
    }
    case 'events.done': {
      const { uids, done } = input
      if (!Array.isArray(uids) || !uids.every((uid) => typeof uid === 'string') || typeof done !== 'boolean') {
        return fail('uids must be a list of ids and done a boolean')
      }
      if (input.actual === undefined) return { type: 'events.done', uids, done }
      const times = input.actual
      if (!done || !isRecord(times) || Array.isArray(times)) {
        return fail('actual gives minutes by uid, only for sessions marked done')
      }
      const actual: Record<string, number> = {}
      for (const [uid, minutes] of Object.entries(times)) {
        const logged = parsePatch({ actual: minutes })?.actual
        if (!uids.includes(uid) || logged === undefined) {
          return fail(`actual of "${uid}" must be 5 to 1440 whole minutes, for a session in uids`)
        }
        actual[uid] = logged
      }
      return { type: 'events.done', uids, done, actual }
    }
    case 'goal.draft':
      return { type: 'goal.draft', goals: goalLines(input.goals, 'goals') }
    case 'goal.decide': {
      const none = input.keep === undefined || (Array.isArray(input.keep) && !input.keep.length)
      const keep = none ? [] : goalLines(input.keep, 'keep')
      const drop = idList('drop') ?? []
      if (!keep.length && !drop.length) return fail('goal.decide keeps or drops at least one drafted goal')
      if (keep.some(({ uid }) => drop.includes(uid))) return fail('A drafted goal is kept or dropped, not both')
      return { type: 'goal.decide', keep, drop }
    }
    case 'session.finish': {
      const { actual, began, paused } =
        parsePatch({ actual: input.actual, began: input.began, paused: input.paused }) ?? {}
      if (actual === undefined || began === undefined || paused === undefined) {
        return fail('session.finish needs actual (5 to 1440 minutes), began like 2026-11-23T12:00 and paused minutes')
      }
      return { type: 'session.finish', uid: text('uid'), actual, began, paused }
    }
    case 'session.continue': {
      const [start, end] = [text('start'), text('end')]
      if (!LOCAL_TIME.test(start) || !LOCAL_TIME.test(end)) return fail('Times must look like 2026-11-23T12:00')
      return { type: 'session.continue', uid: text('uid'), start, end }
    }
    case 'session.pull': {
      const slot = (value: unknown): SessionMove => {
        if (!isRecord(value) || typeof value.uid !== 'string' || !value.uid) return fail('A move needs a uid')
        const { uid, start, end } = value
        if (typeof start !== 'string' || typeof end !== 'string' || !LOCAL_TIME.test(start) || !LOCAL_TIME.test(end)) {
          return fail('Times must look like 2026-11-23T12:00')
        }
        return { uid, start, end }
      }
      const { moves = [] } = input
      if (!Array.isArray(moves)) return fail('moves must be a list of sessions and their slots')
      const { uid, start, end } = slot(input)
      return { type: 'session.pull', uid, start, end, moves: moves.map(slot) }
    }
    default:
      return fail(`Unknown change "${input.type}"`)
  }
}

const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

const PAUSE_NOT_DAY = 'A day set apart holds for every calendar: to pause one course, use calendar.pause'

/** The streak settings of `edits`, with nothing kept when the streak is shown and no week rests */
function setStreak(edits: PlanEdits, off: boolean, paused: string[]): void {
  if (!off && !paused.length) delete edits.streak
  else edits.streak = { ...(off ? { off: true as const } : {}), ...(paused.length ? { paused } : {}) }
}

/**
 * The edits after one change. `base` is the plan without any edits: the generated schedule, or an opened file.
 * Throws `PlanChangeError` when the change does not fit the plan. `now` is an instant.
 */
export function applyChange(base: Plan, edits: PlanEdits, change: PlanChange, now = Date.now()): PlanEdits {
  const next = applyOne(base, edits, change, now)
  return keepWeekPlans(base, edits, keepRecall(base, next, now), now)
}

function applyOne(base: Plan, edits: PlanEdits, change: PlanChange, now: number): PlanEdits {
  if (
    followsNewDays(change) &&
    (change.slide !== undefined || change.moves !== undefined || change.splits !== undefined)
  ) {
    const saved = applyOne(base, edits, { ...change, slide: undefined, moves: undefined, splits: undefined }, now)
    const before = blockedDays(applyEdits(base, edits).plan)
    const [first] = [...blockedDays(applyEdits(base, saved).plan)].filter((day) => !before.has(day)).toSorted()
    if (first === undefined) return fail('Only a change that keeps study off new days takes slide, moves or splits')
    return followUp(base, saved, first, change, now)
  }
  const next: PlanEdits = {
    version: 1,
    events: { ...edits.events },
    calendars: { ...edits.calendars },
    added: [...edits.added],
    removed: { events: { ...edits.removed.events }, calendars: { ...edits.removed.calendars } },
    ...(edits.title ? { title: edits.title } : {}),
    ...(edits.countdown ? { countdown: edits.countdown } : {}),
    ...(edits.order ? { order: [...edits.order] } : {}),
    ...(edits.queue ? { queue: [...edits.queue] } : {}),
    ...(edits.hidden ? { hidden: [...edits.hidden] } : {}),
    ...(edits.labels ? { labels: { ...edits.labels } } : {}),
    ...(edits.finishes ? { finishes: { ...edits.finishes } } : {}),
    ...(edits.exams ? { exams: { ...edits.exams } } : {}),
    ...(edits.aside ? { aside: { ...edits.aside } } : {}),
    ...(edits.weekNotes ? { weekNotes: [...edits.weekNotes] } : {}),
    ...(edits.weekPlans ? { weekPlans: { ...edits.weekPlans } } : {}),
    ...(edits.budget ? { budget: edits.budget } : {}),
    ...(edits.dayLimit ? { dayLimit: edits.dayLimit } : {}),
    ...(edits.weekCapacity ? { weekCapacity: { ...edits.weekCapacity } } : {}),
    ...(edits.studyTime ? { studyTime: [...edits.studyTime] } : {}),
    ...(edits.quiet ? { quiet: true as const } : {}),
    ...(edits.goodHours ? { goodHours: true as const } : {}),
    ...(edits.streak
      ? { streak: { ...edits.streak, ...(edits.streak.paused ? { paused: [...edits.streak.paused] } : {}) } }
      : {}),
    ...(edits.days ? { days: { ...edits.days } } : {}),
    ...(edits.away ? { away: { ...edits.away } } : {}),
    ...(edits.pauses ? { pauses: { ...edits.pauses } } : {}),
  }
  const { removed } = next
  const removedAt = new Date(now).toISOString()
  const calendarExists = (id: string) =>
    isSystemCalendar(id) ||
    (!(id in removed.calendars) && (id in next.calendars || base.calendars.some((c) => c.id === id)))
  /** One more event created in the viewer */
  const add = (
    event: NewEvent,
    // Days without hours are time away from study, busy or not, and so is anything added to «Личное».
    kind: PlanEvent['kind'] = event.kind ??
      (event.availability === 'free' || event.allDay || event.calendar === PERSONAL_CALENDAR ? 'personal' : 'study'),
  ) => {
    if (!calendarExists(event.calendar)) fail(`Unknown calendar "${event.calendar}"`)
    if (!LOCAL_TIME.test(event.start) || !LOCAL_TIME.test(event.end)) fail('Times must look like 2026-11-23T12:00')
    if (kind === 'routine' && event.calendar !== PERSONAL_CALENDAR) {
      fail(`A routine lives in «Личное»: it is not a course, and no course takes it`)
    }
    const { allDay, reminder, paced, stated, counts, ...fields } = event
    const created: PlanEvent = {
      ...fields,
      ...(kind === 'routine' && counts === true ? { counts } : {}),
      ...(reminder === undefined ? {} : { reminder }),
      ...(paced ? { paced } : {}),
      ...(stated === undefined ? {} : { stated }),
      uid: `${newId('custom')}@learning-curve`,
      kind,
      ...(kind === 'milestone' || allDay ? { allDay: true } : {}),
    }
    if (patchProblem(created, {})) fail('The event must end after it starts')
    next.added.push(created)
  }
  /** A series that ends takes the repeats moved alone from `day` on; a done one happened, so it stays. */
  const dropMoved = (shown: PlanEvent[], uid: string, day: string) => {
    for (const moved of shown) {
      if (moved.series === uid && !moved.done && (moved.seriesDay ?? '') >= day) removed.events[moved.uid] = removedAt
    }
  }
  const hide = (ids: string[], hidden: boolean) => {
    const others = (next.hidden ?? []).filter((other) => !ids.includes(other))
    if (hidden && !applyEdits(base, next).plan.calendars.some((c) => !ids.includes(c.id) && !c.hidden)) {
      fail('The last calendar shown cannot be hidden')
    }
    const all = hidden ? [...others, ...ids] : others
    if (all.length) next.hidden = all
    else delete next.hidden
  }
  const setLabels = (id: string, labels: string[]) => {
    const rest = without(next.labels ?? {}, id)
    const all = labels.length ? { ...rest, [id]: labels } : rest
    if (Object.keys(all).length) next.labels = all
    else delete next.labels
  }
  const setFinish = (id: string, day: string | null) => {
    const rest = without(next.finishes ?? {}, id)
    const all = day ? { ...rest, [id]: day } : rest
    if (Object.keys(all).length) next.finishes = all
    else delete next.finishes
  }

  // The event of a day set apart is drawn from its entry: changing or removing the event changes the entry.
  const entryId = 'uid' in change ? entryOfUid(change.uid) : null
  if (entryId !== null) {
    const entry =
      mergeDays(dayEntries(base), next.days ?? {}).find((e) => e.id === entryId && !e.calendars) ??
      fail(`Unknown event "${awayUid(entryId)}"`)
    if (change.type === 'event.remove') return applyOne(base, next, { type: 'day.remove', id: entryId }, now)
    if (change.type !== 'event.patch') {
      return fail(`"${awayUid(entryId)}" is a day set apart: change it with day.save or day.remove`)
    }
    if (!change.patch) return next
    const saved = patchedEntry(entry, change.patch)
    if (typeof saved === 'string') return fail(saved)
    return applyOne(base, next, { type: 'day.save', entry: saved }, now)
  }

  switch (change.type) {
    case 'event.patch': {
      const { uid } = change
      let { patch } = change
      if (patch?.calendar && !calendarExists(patch.calendar)) fail(`Unknown calendar "${patch.calendar}"`)
      if (patch?.rrule !== undefined) {
        const shown = applyEdits(base, next).plan.events
        const event = shown.find((e) => e.uid === uid)
        if (patch.rrule === null && event?.rrule) {
          patch = { ...singleKind(event), ...patch }
          dropMoved(shown, uid, event.start.slice(0, 10))
        } else if (patch.rrule && event && !event.rrule) {
          if (!canRepeat(event)) {
            fail(
              `"${event.title}" cannot repeat: a course session, a deadline and a done event are one dated event each`,
            )
          }
          const problem = ruleProblem(patch.rrule, patch.start ?? event.start)
          if (problem) fail(`"${event.title}": ${problem}`)
        }
      }
      const current = next.added.find((e) => e.uid === uid)
      if (current) {
        if (!patch) return next
        if (patchProblem(current, patch) === 'kind') fail(PATCH_PROBLEMS.kind)
        const { rrule, skip, reminder, goalDraft, ...fields } = patch
        const kept = fields.actual === undefined ? current : withoutRecord(current)
        const merged: PlanEvent = { ...kept, ...fields, ...(rrule ? { rrule } : {}), ...(skip ? { skip } : {}) }
        if (rrule === null) delete merged.rrule
        // Only an event that repeats can skip a day.
        if (!merged.rrule) delete merged.skip
        // The first resize keeps the length the session was planned with.
        if (merged.estimate === undefined && length(merged) !== length(current)) {
          merged.estimate = length(current) / MINUTE
        }
        if (reminder === 'usual') delete merged.reminder
        else if (reminder !== undefined) merged.reminder = reminder
        if (goalDraft === null) delete merged.goalDraft
        else if (goalDraft !== undefined) merged.goalDraft = goalDraft
        if (!merged.skip?.length) delete merged.skip
        if (!merged.done) {
          delete merged.done
          forgetFinish(merged)
        }
        if (!merged.unfinished) delete merged.unfinished
        if (merged.skipped) forgetTime(merged)
        else delete merged.skipped
        if (patchProblem(merged, {})) fail('The event must end after it starts')
        next.added[next.added.indexOf(current)] = merged
        return next
      }
      const original = base.events.find((e) => e.uid === uid) ?? fail(`Unknown event "${uid}"`)
      if (!patch) {
        next.events = without(next.events, uid)
        return next
      }
      const earlier = next.events[uid] ?? {}
      const merged: EventPatch = { ...(patch.actual === undefined ? earlier : withoutRecord(earlier)), ...patch }
      // Keep only what differs from the original event, so the edits list real changes.
      for (const key of ['title', 'description', 'start', 'end', 'calendar', 'rrule', 'kind'] as const) {
        // oxlint-disable-next-line typescript/no-dynamic-delete -- the key is one of the names above
        if (merged[key] === original[key]) delete merged[key]
      }
      if (merged.reminder === (original.reminder ?? 'usual')) delete merged.reminder
      if (merged.goalDraft === (original.goalDraft ?? null)) delete merged.goalDraft
      if (!(merged.done ?? original.done)) forgetFinish(merged)
      // An opened plan file carries its marks in the event itself: taking one back is a change to keep.
      if (!merged.unfinished === !original.unfinished) delete merged.unfinished
      if (merged.skipped) forgetTime(merged)
      else delete merged.skipped
      if (!merged.done === !original.done) delete merged.done
      if (merged.rrule === null && !original.rrule) delete merged.rrule
      const rule = merged.rrule === undefined ? original.rrule : merged.rrule
      if (!merged.skip?.length || !rule) delete merged.skip
      const problem = patchProblem(original, merged)
      if (problem) fail(PATCH_PROBLEMS[problem])
      if (Object.keys(merged).length) next.events[uid] = merged
      else next.events = without(next.events, uid)
      break
    }
    case 'event.add': {
      add(change.event)
      if (!change.slide && !change.moves && !change.splits) break
      const created = next.added.at(-1)
      const shown = applyEdits(base, next).plan
      if (!created?.allDay || eventSwitches(shown, created)?.study !== false) {
        fail('Only a whole day that keeps study off takes slide, moves or splits')
      }
      return followUp(base, next, change.event.start.slice(0, 10), change, now)
    }
    case 'events.add':
      for (const event of change.events) add(event)
      break
    case 'course.add': {
      const taken = applyEdits(base, next).plan.calendars.some(
        (c) => c.name.trim().toLowerCase() === change.name.toLowerCase(),
      )
      if (taken) fail(`A calendar named "${change.name}" already exists: add its sessions with events.add`)
      const id = newId('cal')
      next.calendars[id] = { name: change.name, color: change.color, ...(change.short ? { short: change.short } : {}) }
      if (change.labels?.length) setLabels(id, change.labels)
      for (const session of change.sessions) {
        if (session.kind === 'routine') fail(`"${session.title}": a routine is not a session of a course`)
        add({ ...session, calendar: id })
      }
      const last = next.added
        .filter((e) => e.calendar === id && isSession(e))
        .map((e) => e.start)
        .toSorted()
        .at(-1)
      const finish = change.finish ?? last?.slice(0, 10)
      if (finish) setFinish(id, finish)
      break
    }
    case 'reviews.plan':
      for (const review of change.reviews) add(review, 'review')
      break
    case 'event.detach': {
      const series = applyEdits(base, next).plan.events.find((e) => e.uid === change.uid && e.rrule)
      if (!series) return fail(`Unknown repeating event "${change.uid}"`)
      if (change.fields?.done !== undefined && !isRoutine(series)) {
        fail(`"${series.title}" is not a routine: only a routine's repeat can be marked done`)
      }
      if (change.fields?.calendar && !calendarExists(change.fields.calendar)) {
        fail(`Unknown calendar "${change.fields.calendar}"`)
      }
      const { rrule: _rule, skip = [], done: _done, ...copy } = series
      const single: PlanEvent = {
        ...copy,
        ...change.fields,
        uid: `${newId('custom')}@learning-curve`,
        start: change.start,
        end: change.end,
        series: series.uid,
        seriesDay: change.day,
      }
      if (patchProblem(single, {})) fail('The event must end after it starts')
      const skipped = applyOne(
        base,
        next,
        { type: 'event.patch', uid: series.uid, patch: { skip: [...new Set([...skip, change.day])] } },
        now,
      )
      skipped.added.push(single)
      return skipped
    }
    case 'event.split': {
      const event =
        applyEdits(base, next).plan.events.find((e) => e.uid === change.uid) ?? fail(`Unknown event "${change.uid}"`)
      const problem = splitProblem(event)
      if (problem) fail(problem)
      if (change.parts.some((part) => length(part) <= 0)) fail('Each part must end after it starts')
      const total = change.parts.reduce((sum, part) => sum + length(part), 0)
      if (total !== length(event)) fail(`The parts must add up to the length of the session, ${length(event) / HOUR} h`)
      const [first, ...rest] = change.parts
      if (!first) return fail('A split needs its parts')
      // The first part keeps the whole first length; the others name the session they came from, so they pool. A
      // draft waits for one answer, so it stays on the part that keeps the uid.
      const { uid: _uid, estimate: _estimate, goalDraft: _draft, ...copy } = event
      const split = applyOne(base, next, { type: 'event.patch', uid: event.uid, patch: { ...first } }, now)
      for (const part of rest) {
        split.added.push({ ...copy, ...part, from: event.from ?? event.uid, uid: `${newId('custom')}@learning-curve` })
      }
      return split
    }
    case 'event.following': {
      const { uid, day, patch } = change
      const shown = applyEdits(base, next).plan.events
      const series = shown.find((e) => e.uid === uid && e.rrule)
      if (!series?.rrule) return fail(`Unknown repeating event "${uid}"`)
      if (!repeatsOn(series, day)) fail(`"${series.title}" has no repeat on ${day}`)
      if (repeatsBefore(series, day) === 0) {
        return applyOne(base, next, patch ? { type: 'event.patch', uid, patch } : { type: 'event.remove', uid }, now)
      }
      const startDay = (patch?.start ?? day).slice(0, 10)
      const head = {
        rrule: endedBefore(series.rrule, day),
        skip: series.skip?.filter((skipped) => skipped < day) ?? [],
      }
      // Moved onto an earlier repeat's day, the new series has that day, as it has it in every week after.
      if (startDay < day && repeatsOn(series, startDay)) head.skip = [...new Set([...head.skip, startDay])]
      if (patch?.rrule === null) dropMoved(shown, uid, day)
      const ended = applyOne(base, next, { type: 'event.patch', uid, patch: head }, now)
      if (!patch) {
        for (const moved of shown) {
          if (moved.series === uid && (moved.seriesDay ?? '') >= day) ended.removed.events[moved.uid] = removedAt
        }
        return ended
      }
      if (patch.rrule === null) {
        const { rrule: _stopped, ...fields } = patch
        const { done: _done, rrule: _rule, skip: _skip, ...one } = followingOf(series, day)
        const single: PlanEvent = {
          ...one,
          ...singleKind(series),
          ...fields,
          uid: `${newId('custom')}@learning-curve`,
        }
        if (fields.calendar && !calendarExists(fields.calendar)) fail(`Unknown calendar "${fields.calendar}"`)
        if (patchProblem(single, {})) fail('The event must end after it starts')
        ended.added.push(single)
        return ended
      }
      if (patch.calendar && !calendarExists(patch.calendar)) fail(`Unknown calendar "${patch.calendar}"`)
      const { done: _done, ...rest } = followingOf(series, day)
      const { rrule = rest.rrule, ...fields } = patch
      const moved: PlanEvent = {
        ...rest,
        ...fields,
        ...(rrule ? { rrule } : {}),
        uid: `${newId('custom')}@learning-curve`,
      }
      const tail = withoutRepeatsOf(series, moved, day)
      if (patchProblem(tail, {})) fail('The event must end after it starts')
      if (!weekdaysOf(tail.rrule ?? '').includes(weekday(parseLocal(tail.start)))) {
        fail(`"${tail.title}": the first repeat must start on one of the days of its rrule`)
      }
      if (repeatEnd(tail.rrule ?? '') <= parseLocal(tail.start)) {
        fail(`"${tail.title}": the repeat ends before its first repeat`)
      }
      ended.added.push(tail)
      return ended
    }
    case 'event.remove': {
      const { uid } = change
      if (!next.added.some((e) => e.uid === uid) && !base.events.some((e) => e.uid === uid)) {
        fail(`Unknown event "${uid}"`)
      }
      removed.events[uid] = removedAt
      // The repeats moved alone are still repeats of the series: they go with it, and come back with it.
      for (const moved of applyEdits(base, next).plan.events) {
        if (moved.series === uid) removed.events[moved.uid] = removedAt
      }
      break
    }
    case 'calendar.save': {
      const id = change.id ?? newId('cal')
      if (change.id && !calendarExists(change.id)) fail(`Unknown calendar "${change.id}"`)
      const before = applyEdits(base, next).plan
      const short = change.short ?? before.calendars.find((c) => c.id === id)?.short
      const saved = { name: change.name, color: change.color, ...(short ? { short } : {}) }
      next.calendars[id] = saved
      // The calendar says the course from here on: its sessions stop opening with it.
      for (const event of before.events) {
        if (event.calendar !== id) continue
        const title = titleInside(event, saved)
        if (title === event.title) continue
        const own = next.added.find((e) => e.uid === event.uid)
        if (own) next.added[next.added.indexOf(own)] = { ...own, title }
        else next.events[event.uid] = { ...next.events[event.uid], title }
      }
      break
    }
    case 'calendar.remove': {
      const { id } = change
      if (!calendarExists(id)) fail(`Unknown calendar "${id}"`)
      if (isSystemCalendar(id)) fail(SYSTEM_STAYS)
      if (applyEdits(base, next).plan.calendars.length < 2) fail('The last calendar cannot be removed')
      removed.calendars[id] = removedAt
      break
    }
    case 'calendar.clear': {
      const { id } = change
      if (!calendarExists(id)) fail(`Unknown calendar "${id}"`)
      for (const event of applyEdits(base, next).plan.events) {
        if (event.calendar === id) removed.events[event.uid] = removedAt
      }
      break
    }
    case 'calendars.order': {
      const unknown = change.ids.find((id) => !calendarExists(id))
      if (unknown !== undefined) fail(`Unknown calendar "${unknown}"`)
      // The queue followed the list until now: it stays where it was (SC-queue-default).
      next.queue ??= queueOrder(applyEdits(base, edits).plan).map((c) => c.id)
      next.order = change.ids
      const listed = (sofar: PlanEdits) =>
        applyEdits(base, sofar)
          .plan.calendars.map((c) => c.id)
          .join()
      // The order the calendars come in by themselves is no edit at all.
      const { order: _order, ...natural } = next
      if (listed(next) === listed(natural)) delete next.order
      break
    }
    case 'queue.order': {
      const unknown = change.ids.find((id) => !calendarExists(id))
      if (unknown !== undefined) fail(`Unknown calendar "${unknown}"`)
      if (change.ids.some(isSystemCalendar)) fail('«Личное» is not a course and has no place in the queue')
      const rest = queueOrder(applyEdits(base, edits).plan).map((c) => c.id)
      next.queue = [...change.ids, ...rest.filter((id) => !change.ids.includes(id))]
      break
    }
    case 'calendar.hide':
      if (!calendarExists(change.id)) fail(`Unknown calendar "${change.id}"`)
      if (isSystemCalendar(change.id) && change.hidden) fail(SYSTEM_STAYS)
      hide([change.id], change.hidden)
      break
    case 'calendar.labels':
      if (!calendarExists(change.id)) fail(`Unknown calendar "${change.id}"`)
      setLabels(change.id, change.labels)
      break
    case 'calendar.finish':
      if (!calendarExists(change.id)) fail(`Unknown calendar "${change.id}"`)
      setFinish(change.id, change.day)
      break
    case 'calendar.exam': {
      if (!calendarExists(change.id) || isSystemCalendar(change.id)) fail(`Unknown course "${change.id}"`)
      const rest = without(next.exams ?? {}, change.id)
      if (change.exam === null) {
        if (Object.keys(rest).length) next.exams = rest
        else delete next.exams
        break
      }
      const day =
        deadlineOf(applyEdits(base, next).plan, change.id) ??
        fail('An exam is a deadline of a kind: give the course a deadline first')
      const margin = marginLeft(
        change.exam.margin ?? defaultMargin(applyEdits(base, next).plan, change.id, day),
        day,
        now,
      )
      next.exams = { ...rest, [change.id]: { margin } }
      break
    }
    case 'calendar.aside': {
      if (!calendarExists(change.id) || isSystemCalendar(change.id)) fail(`Unknown course "${change.id}"`)
      const shown = applyEdits(base, next).plan
      const rest = without(next.aside ?? {}, change.id)
      if (change.aside) {
        if (change.id in (next.aside ?? {})) fail('The course is already set aside')
        if (finishedCourseIds(shown).has(change.id)) fail('A finished course has nothing left to set aside')
        next.aside = { ...rest, [change.id]: ymd(toMinsk(now)) }
        break
      }
      if (!(change.id in (next.aside ?? {}))) fail('The course is not set aside')
      if (Object.keys(rest).length) next.aside = rest
      else delete next.aside
      const back = applyEdits(base, next).plan
      const from = toMinsk(now)
      const leaving = back.events
        .filter((e) => e.calendar === change.id && isSession(e) && !e.done)
        .map((e): Occurrence => ({ ...e, s: parseLocal(e.start), e: parseLocal(e.end) }))
        .toSorted((a, b) => a.s - b.s)
      return placeOnward(back, leaving, from).sessionMoves.reduce(
        (sofar, { uid, start, end }) => applyOne(base, sofar, { type: 'event.patch', uid, patch: { start, end } }, now),
        next,
      )
    }
    case 'calendar.pause': {
      if (!calendarExists(change.id) || isSystemCalendar(change.id)) fail(`Unknown course "${change.id}"`)
      const rest = without(next.pauses ?? {}, change.id)
      // An empty list is kept only to end the pauses an opened plan came with.
      const had = base.calendars.some((c) => c.id === change.id && c.pauses?.length)
      const pauses = change.pauses.length || had ? { ...rest, [change.id]: change.pauses } : rest
      if (Object.keys(pauses).length) next.pauses = pauses
      else delete next.pauses
      // An entry from before that names the course held a pause of it; the list given is now the whole of them.
      const own = dayEntries(base)
      for (const entry of next.days ? mergeDays(own, next.days) : own) {
        if (!entry.calendars?.includes(change.id)) continue
        const left = entry.calendars.filter((id) => id !== change.id)
        const days = left.length
          ? { ...next.days, [entry.id]: { ...entry, calendars: left } }
          : without(next.days ?? {}, entry.id)
        if (!left.length && own.some((first) => first.id === entry.id)) days[entry.id] = null
        if (Object.keys(days).length) next.days = days
        else delete next.days
      }
      const [first] = change.pauses
      if (!change.slide || !first) break
      return slideMoves(applyEdits(base, next).plan, { from: first.from, calendars: [change.id] }).reduce(
        (sofar, { uid, start, end }) => applyOne(base, sofar, { type: 'event.patch', uid, patch: { start, end } }, now),
        next,
      )
    }
    case 'label.rename': {
      const { from, to } = change
      const carriers = Object.entries(next.labels ?? {}).filter(([, list]) => list.some((own) => sameLabel(own, from)))
      if (!carriers.length) fail(`Unknown label "${from}"`)
      for (const [id, list] of carriers) {
        setLabels(
          id,
          to === null
            ? list.filter((own) => !sameLabel(own, from))
            : labelList(list.map((own) => (sameLabel(own, from) ? to : own))),
        )
      }
      break
    }
    case 'label.hide': {
      const ids = applyEdits(base, next)
        .plan.calendars.filter((c) => hasLabel(c, change.label))
        .map((c) => c.id)
      if (!ids.length) fail(`Unknown label "${change.label}"`)
      // «Личное» carries the label, and is shown all the same.
      hide(
        ids.filter((id) => !isSystemCalendar(id)),
        change.hidden,
      )
      break
    }
    case 'week.review': {
      const monday = parseLocal(`${change.week}T00:00`)
      const review = weekReview(applyEdits(base, next).plan, monday, toMinsk(now))
      const note: WeekNote = {
        week: change.week,
        note: change.note.trim().slice(0, NOTE_MAX),
        planned: review.planned,
        done: review.done,
        spent: review.spent,
        missed: review.missed,
        skipped: review.skipped,
        goals: review.goals.length,
        goalsMet: review.goals.filter((goal) => goal.done === goal.sessions).length,
      }
      next.weekNotes = [...(next.weekNotes ?? []).filter((other) => other.week !== change.week), note].toSorted(
        (a, b) => a.week.localeCompare(b.week),
      )
      break
    }
    case 'trash.restore': {
      const everything = !change.events && !change.calendars
      // A `null` mark is past restoring: the trash no longer lists it.
      for (const uid of everything ? Object.keys(removed.events) : (change.events ?? [])) {
        if (removed.events[uid]) removed.events = without(removed.events, uid)
      }
      for (const id of everything ? Object.keys(removed.calendars) : (change.calendars ?? [])) {
        if (removed.calendars[id]) removed.calendars = without(removed.calendars, id)
      }
      break
    }
    case 'trash.empty':
      return change.events || change.calendars ? deleteFromTrash(base, next, change) : purgeTrash(base, next, Infinity)
    case 'plan.rename':
      // The generated name again is no edit at all.
      if (change.title === base.meta.title) delete next.title
      else next.title = change.title
      break
    case 'plan.countdown':
      if (change.calendar === null) delete next.countdown
      else if (calendarExists(change.calendar)) next.countdown = change.calendar
      else fail(`Unknown calendar "${change.calendar}"`)
      break
    case 'plan.budget':
      // The generated budget again is no edit at all.
      if (change.hours === base.meta.weeklyBudgetHours) delete next.budget
      else next.budget = change.hours
      break
    case 'plan.dayLimit':
      if (change.hours === null) delete next.dayLimit
      else next.dayLimit = change.hours
      break
    case 'plan.quiet':
      if (change.on) next.quiet = true
      else delete next.quiet
      break
    case 'plan.goodHours':
      if (change.on) next.goodHours = true
      else delete next.goodHours
      break
    case 'plan.streak':
      setStreak(next, !change.shown, next.streak?.paused ?? [])
      break
    case 'streak.pause': {
      const kept = (next.streak?.paused ?? []).filter((week) => week !== change.week)
      setStreak(next, next.streak?.off === true, change.paused ? [...kept, change.week].toSorted() : kept)
      break
    }
    case 'week.capacity': {
      const { [change.week]: _old, ...others } = next.weekCapacity ?? {}
      // A share of the whole is no edit at all.
      const lowered = change.capacity && !('share' in change.capacity && change.capacity.share === 1)
      const weeks = lowered && change.capacity ? { ...others, [change.week]: change.capacity } : others
      if (Object.keys(weeks).length)
        next.weekCapacity = Object.fromEntries(Object.entries(weeks).toSorted(([a], [b]) => a.localeCompare(b)))
      else delete next.weekCapacity
      break
    }
    case 'plan.studyTime':
      if (change.windows === null) delete next.studyTime
      else next.studyTime = change.windows
      break
    case 'plan.away': {
      const { [change.kind]: _old, ...others } = next.away ?? {}
      const usual = AWAY_DEFAULTS[change.kind]
      const same =
        !change.switches || (change.switches.dayOff === usual.dayOff && change.switches.study === usual.study)
      const away = same ? others : { ...others, [change.kind]: change.switches }
      if (Object.keys(away).length) next.away = away
      else delete next.away
      break
    }
    case 'events.slide': {
      const unknown = change.calendars?.find((id) => !calendarExists(id))
      if (unknown !== undefined) fail(`Unknown calendar "${unknown}"`)
      const moves = slideMoves(applyEdits(base, next).plan, change)
      if (!moves.length) fail('No session is on a day without study')
      return moves.reduce(
        (sofar, { uid, start, end }) => applyOne(base, sofar, { type: 'event.patch', uid, patch: { start, end } }, now),
        next,
      )
    }
    case 'day.save': {
      const { id = newId('day'), ...entry } = change.entry
      if (entry.calendars) fail(PAUSE_NOT_DAY)
      next.days = { ...next.days, [id]: { id, ...entry } }
      return followUp(base, next, entry.from, change, now)
    }
    case 'day.remove': {
      const own = dayEntries(base).some((entry) => entry.id === change.id)
      if (!own && !next.days?.[change.id]) fail(`Unknown day "${change.id}"`)
      const rest = without(next.days ?? {}, change.id)
      const days: Record<string, DayEntry | null> = own ? { ...rest, [change.id]: null } : rest
      if (Object.keys(days).length) next.days = days
      else delete next.days
      break
    }
    case 'events.shift': {
      const unknown = change.calendars?.find((id) => !calendarExists(id))
      if (unknown !== undefined) fail(`Unknown calendar "${unknown}"`)
      const moved = shiftTargets(applyEdits(base, next).plan, change)
      if (!moved.length) fail('No sessions to move')
      const days = change.days ?? 0
      const by = days * DAY + (change.hours ?? 0) * HOUR
      // Every session is checked before any moves, so a refused shift changes nothing.
      const patches = moved.map((event) => {
        const start = parseLocal(event.start) + by
        const end = parseLocal(event.end) + by
        const day = startOfDay(parseLocal(event.start)) + days * DAY
        if (change.hours && (startOfDay(start) !== day || end > day + DAY)) {
          fail(`"${event.title}" would cross midnight`)
        }
        return { uid: event.uid, patch: { start: toLocalString(start), end: toLocalString(end) } }
      })
      if (change.deadlines) {
        for (const event of applyEdits(base, next).plan.events) {
          if (event.kind !== 'milestone' || (change.calendars && !change.calendars.includes(event.calendar))) continue
          const midnight = toLocalString(parseLocal(event.start) + days * DAY)
          patches.push({ uid: event.uid, patch: { start: midnight, end: midnight } })
        }
      }
      return patches.reduce(
        (sofar, { uid, patch }) => applyOne(base, sofar, { type: 'event.patch', uid, patch }, now),
        next,
      )
    }
    case 'events.move':
      for (const id of [change.calendar, ...(change.calendars ?? [])]) {
        if (id && !calendarExists(id)) fail(`Unknown calendar "${id}"`)
      }
      // A re-balance is worked out on the plan as it was; a session marked done or skipped since stays where it is,
      // and a day set apart since, by an earlier change of the same update too, takes nothing.
      if (change.reason === 'rebalance') {
        const shown = applyEdits(base, next).plan
        const slots = [
          ...change.moves.map(({ uid, start }) => ({ uid, starts: [start] })),
          ...(change.splits ?? []).map(({ uid, parts }) => ({ uid, starts: parts.map((part) => part.start) })),
        ]
        for (const { uid, starts } of slots) {
          const event = shown.events.find((e) => e.uid === uid)
          if (event?.done) fail(`"${event.title}" is done since the re-balance was worked out: it stays where it is`)
          if (event) refuseDaysOff(shown, event, starts)
        }
      }
      return (change.splits ?? []).reduce(
        (sofar, { uid, parts }) => applyOne(base, sofar, { type: 'event.split', uid, parts }, now),
        change.moves.reduce(
          (sofar, { uid, start, end, day }) =>
            applyOne(
              base,
              sofar,
              day === undefined
                ? { type: 'event.patch', uid, patch: change.paced ? { start, end, paced: true } : { start, end } }
                : { type: 'event.detach', uid, day, start, end },
              now,
            ),
          next,
        ),
      )
    case 'events.done': {
      const known = new Set(applyEdits(base, next).plan.events.map((e) => e.uid))
      return change.uids
        .filter((uid) => known.has(uid))
        .reduce((sofar, uid) => {
          const actual = change.done ? change.actual?.[uid] : undefined
          const patch: EventPatch = actual === undefined ? { done: change.done } : { done: true, actual }
          return applyOne(base, sofar, { type: 'event.patch', uid, patch }, now)
        }, next)
    }
    case 'goal.draft': {
      const { events } = applyEdits(base, next).plan
      return change.goals.reduce((sofar, { uid, goal }) => {
        const event = events.find((e) => e.uid === uid) ?? fail(`Unknown event "${uid}"`)
        if (!isSession(event)) fail(`"${event.title}" is not a session: only a session takes a goal`)
        return applyOne(base, sofar, { type: 'event.patch', uid, patch: { goalDraft: goal } }, now)
      }, next)
    }
    case 'goal.decide': {
      const { events } = applyEdits(base, next).plan
      const drafted = (uid: string): PlanEvent => {
        const event = events.find((e) => e.uid === uid) ?? fail(`Unknown event "${uid}"`)
        return event.goalDraft === undefined ? fail(`"${event.title}" has no drafted goal to answer`) : event
      }
      const patches: { uid: string; patch: EventPatch }[] = [
        ...change.keep.map(({ uid, goal }) => ({
          uid,
          patch: { description: withGoal(drafted(uid).description, goal), goalDraft: null },
        })),
        ...change.drop.map((uid) => ({ uid: drafted(uid).uid, patch: { goalDraft: null } })),
      ]
      return patches.reduce(
        (sofar, { uid, patch }) => applyOne(base, sofar, { type: 'event.patch', uid, patch }, now),
        next,
      )
    }
    case 'session.finish': {
      const { uid, actual, began, paused } = change
      const patch: EventPatch = { done: true, actual, measured: true, began, ...(paused ? { paused } : {}) }
      return applyOne(base, next, { type: 'event.patch', uid, patch }, now)
    }
    case 'session.pull': {
      const event =
        applyEdits(base, next).plan.events.find((e) => e.uid === change.uid) ?? fail(`Unknown event "${change.uid}"`)
      if (!isSession(event) || event.done) fail('Only a session that is not done is taken ahead')
      if (change.start.slice(0, 10) >= event.start.slice(0, 10)) fail('A session is taken ahead to an earlier day')
      // Taken ahead twice, it still left the day it was first planned on.
      const pulled = event.pulled ?? event.start.slice(0, 10)
      const patches: { uid: string; patch: EventPatch }[] = [
        { uid: change.uid, patch: { start: change.start, end: change.end, pulled } },
        ...change.moves.map(({ uid, start, end }) => ({ uid, patch: { start, end } })),
      ]
      return patches.reduce(
        (sofar, { uid, patch }) => applyOne(base, sofar, { type: 'event.patch', uid, patch }, now),
        next,
      )
    }
    case 'session.continue': {
      const { events } = applyEdits(base, next).plan
      const event = events.find((e) => e.uid === change.uid) ?? fail(`Unknown event "${change.uid}"`)
      const problem = continueProblem(event)
      if (problem) fail(problem)
      const start = parseLocal(change.start)
      if (parseLocal(change.end) <= start) fail('A sitting must end after it starts')
      if (parseLocal(change.end) > startOfDay(start) + DAY) {
        fail('A sitting ends by midnight: book the rest on another day')
      }
      const key = groupKey(event)
      const { calendar, title, description, availability, kind, reminder } = events.find((e) => e.uid === key) ?? event
      // A skipped sitting cannot carry the mark: the goal was missed in the last one worked.
      const worked = events
        .filter((e) => isSession(e) && groupKey(e) === key && isDone(e))
        .toSorted((a, b) => a.start.localeCompare(b.start))
        .at(-1)
      const marked =
        worked && !worked.unfinished
          ? applyOne(base, next, { type: 'event.patch', uid: worked.uid, patch: { unfinished: true } }, now)
          : next
      marked.added.push({
        uid: `${newId('custom')}@learning-curve`,
        calendar,
        title,
        description,
        availability,
        kind,
        ...(reminder === undefined ? {} : { reminder }),
        start: change.start,
        end: change.end,
        from: key,
      })
      return marked
    }
  }
  return next
}

const MINUTE = HOUR / 60
const length = (slot: Slot) => parseLocal(slot.end) - parseLocal(slot.start)

/** Why an event cannot be split, in words a model can act on; null when it can. */
export function splitProblem(event: PlanEvent): string | null {
  if (event.rrule) return 'A repeating event cannot be split: move one repeat with event.detach'
  if (event.allDay) return 'An all-day event cannot be split'
  if (event.kind === 'lab') return 'A lab is one block that cannot be paused: it cannot be split'
  if (event.done) return 'A finished session cannot be split'
  return null
}

/** Why another sitting of an event cannot be booked, in words a model can act on; null when it can. */
export function continueProblem(event: PlanEvent): string | null {
  if (event.rrule) return 'A repeating event is a habit, not a session: it cannot be continued'
  if (event.allDay) return 'An all-day event is not a session: it cannot be continued'
  if (!isSession(event)) return 'Free time and personal events are not sessions: only a session can be continued'
  return null
}

/**
 * The session in two halves on the half hour, the second right after the first, ready to be dragged elsewhere.
 * null when it cannot be split or is shorter than an hour.
 */
export function splitInHalves(event: PlanEvent): Extract<PlanChange, { type: 'event.split' }> | null {
  if (splitProblem(event) || length(event) < HOUR) return null
  const half = HOUR / 2
  const middle = toLocalString(parseLocal(event.start) + Math.round(length(event) / 2 / half) * half)
  return {
    type: 'event.split',
    uid: event.uid,
    parts: [
      { start: event.start, end: middle },
      { start: middle, end: event.end },
    ],
  }
}

/** The sessions an `events.shift` change would move, in `plan` as it is shown. */
export const shiftTargets = (
  plan: Plan,
  change: { calendars?: readonly string[] | undefined; from: string },
): PlanEvent[] =>
  plan.events.filter(
    (e) =>
      isSession(e) &&
      !e.done &&
      e.start.slice(0, 10) >= change.from &&
      (!change.calendars || change.calendars.includes(e.calendar)),
  )

/** Uids that differ from `base` after `edits`: patched or created. */
export const editedUids = (edits: PlanEdits): string[] => [
  ...Object.keys(edits.events),
  ...edits.added.map((e) => e.uid),
]
