import { entryEvent } from './away-events'
import { parseLocal, weekday, ymd } from './dates'
import {
  type AwayDefaults,
  blocksStudy,
  type CoursePause,
  dayEntries,
  type DayEntry,
  daysOffForAll,
  entryDays,
  mergeDays,
  parseAwayDefaults,
  parseDayEntry,
  parsePauses,
  pauseRuns,
} from './days'
import { isKindChoice, isSessionKind, isSystemCalendar, PERSONAL_CALENDAR, takesKind } from './kinds'
import { labelList } from './labels'
import { WEEKLY_RULE } from './recurrence'
import { isReminder, type Reminder } from './reminder'
import { parseStudyTime } from './study-window'
import type {
  Plan,
  PlanCalendar,
  PlanEvent,
  StreakSettings,
  StudyWindow,
  WeekCapacity,
  WeekNote,
  WeekPlan,
} from './types'

/** Fields of an event that can be changed in the viewer. Times are Europe/Minsk wall-clock strings. */
export type EventPatch = Partial<
  Pick<
    PlanEvent,
    | 'title'
    | 'description'
    | 'start'
    | 'end'
    | 'calendar'
    | 'done'
    | 'counts'
    | 'actual'
    | 'measured'
    | 'began'
    | 'paused'
    | 'unfinished'
    | 'skipped'
    | 'estimate'
    | 'from'
    | 'series'
    | 'seriesDay'
    | 'pulled'
    | 'paced'
    | 'skip'
    | 'kind'
    | 'dayOff'
    | 'study'
  >
> & {
  /** How the event repeats; `null` makes it one dated event again */
  rrule?: string | null
  /** The event's own reminder; `usual` takes it back to the lead kept for every event */
  reminder?: Reminder | 'usual'
  /** A goal drafted for the session; `null` takes it off */
  goalDraft?: string | null
}

/** What only the goal changes write: a patch never may. */
export const GOAL_FIELDS = ['goalDraft'] as const

/** The longest goal, drafted or kept: one line that says how to tell the session is finished. */
export const GOAL_MAX = 300

/** What the stopwatch records with a time it measured. Only `session.finish` writes it; a patch never may. */
export const STOPWATCH_FIELDS = ['measured', 'began', 'paused'] as const

/**
 * What the app keeps about where an event came from: its first planned length, the session it was split from, the
 * series and day it was a repeat of, and the day it was taken ahead from.
 */
export const ORIGIN_FIELDS = ['estimate', 'from', 'series', 'seriesDay', 'pulled'] as const

/** `fields` without the stopwatch's record: a time set any other way was not measured. */
export const withoutRecord = <T extends EventPatch>({
  measured: _measured,
  began: _began,
  paused: _paused,
  ...rest
}: T) => rest

/** Drops the logged time, the stopwatch's record and the unfinished mark: a skipped session was not studied. */
export function forgetTime(fields: EventPatch) {
  delete fields.actual
  delete fields.measured
  delete fields.began
  delete fields.paused
  delete fields.unfinished
}

/** Drops what only a done session has: its logged time, the stopwatch's record and the unfinished and skipped marks. */
export function forgetFinish(fields: EventPatch) {
  forgetTime(fields)
  delete fields.skipped
}

/** A calendar's look. For a generated calendar it overrides the content; an unknown id adds a calendar. */
export type CalendarPatch = Pick<PlanCalendar, 'name' | 'color' | 'short'>

/** Manual changes kept in `packages/plan-data/data/edits.json` and applied on top of the generated schedule. */
export interface PlanEdits {
  version: 1
  /** Patches by event uid */
  events: Record<string, EventPatch>
  /** Renamed, recolored and added calendars by id */
  calendars: Record<string, CalendarPatch>
  /** Events created in the viewer */
  added: PlanEvent[]
  /**
   * The trash, by event uid and calendar id: when each was removed (an ISO instant), or `null` once the time to
   * restore it has passed. A removed calendar hides its events too.
   */
  removed: { events: Record<string, string | null>; calendars: Record<string, string | null> }
  /** The plan's own name, when it was changed in the viewer */
  title?: string
  /** The calendar whose deadline the countdown follows, when one was chosen in the viewer */
  countdown?: string
  /** Calendar ids in the order the viewer lists them; the calendars not named follow in their own order */
  order?: string[]
  /** Course ids in order of priority, apart from `order`; the courses not named follow in the order of the list */
  queue?: string[]
  /** Ids of the calendars hidden from the list in the viewer */
  hidden?: string[]
  /**
   * The courses set aside, `YYYY-MM-DD` of the day by calendar id: their sessions not done are left out of the plan
   * until the course is picked up again (LIFE-aside)
   */
  aside?: Record<string, string>
  /** Labels of the calendars, by calendar id; a calendar with none is not listed */
  labels?: Record<string, string[]>
  /** Planned finishes of the calendars, `YYYY-MM-DD` by calendar id; a calendar without one is not listed */
  finishes?: Record<string, string>
  /**
   * The calendars whose deadline is an exam, by calendar id: the days before it kept for recall (`margin`), and
   * `placed`, the exam day and margin its recall sessions were last placed for (`day/margin`), so a move of either
   * places them again and nothing else does (EXAM-follow)
   */
  exams?: Record<string, { margin: number; placed?: string }>
  /** The weeks reviewed in the viewer, in date order */
  weekNotes?: WeekNote[]
  /**
   * The plan of each begun week as it stood at its Monday 00:00, by Monday `YYYY-MM-DD`: kept by the first change
   * that alters the week after that, so a move or an add does not change what the week asked (REW-week-frozen)
   */
  weekPlans?: Record<string, WeekPlan>
  /** Hours of study a week, when changed in the viewer */
  budget?: number
  /** The most hours of study in one day, when set in the viewer */
  dayLimit?: number
  /** The weekdays and hours kept for study, when set in the viewer */
  studyTime?: StudyWindow[]
  /** The days set apart in the viewer, by entry id; `null` takes away one the plan's own content has */
  days?: Record<string, DayEntry | null>
  /** The switches of each kind of time away, as changed in Settings */
  away?: AwayDefaults
  /** The days each course is paused, by calendar id */
  pauses?: Record<string, CoursePause[]>
  /** Progress says facts and no verdicts, when set in Settings */
  quiet?: true
  /** The placers prefer the person's good hours, when set in Settings (GH-switch) */
  goodHours?: true
  /** The week streak, when hidden or paused for some weeks */
  streak?: StreakSettings
  /** The weeks lowered in the viewer, by Monday `YYYY-MM-DD` (CAP-week-fraction) */
  weekCapacity?: Record<string, WeekCapacity>
}

/** The longest margin an exam keeps before its date, in days */
export const EXAM_MARGIN_MAX = 60

export const emptyEdits = (): PlanEdits => ({
  version: 1,
  events: {},
  calendars: {},
  added: [],
  removed: { events: {}, calendars: {} },
})

/** Longest plan title that is kept */
export const TITLE_MAX = 80
/** The weekly study budget and the day limit a person may set, hours */
export const BUDGET_RANGE = { min: 1, max: 80 } as const
export const DAY_LIMIT_RANGE = { min: 0.5, max: 16 } as const
/** A week's capacity as a share of its budget, or as hours (0 is a week with no study) */
export const SHARE_RANGE = { min: 0.05, max: 1 } as const
export const CAPACITY_HOURS_RANGE = { min: 0, max: BUDGET_RANGE.max } as const

/** A week's capacity as the person set it, shares to the 5 %, hours to the half hour; null when it is neither. */
export function weekCapacityOf(value: unknown): WeekCapacity | null {
  if (!isRecord(value) || ('share' in value && 'hours' in value)) return null
  if (typeof value.share === 'number' && Number.isFinite(value.share)) {
    const share = Math.round(value.share * 20) / 20
    return share >= SHARE_RANGE.min && share <= SHARE_RANGE.max ? { share } : null
  }
  const hours = halfHours(value.hours, CAPACITY_HOURS_RANGE)
  return hours === null ? null : { hours }
}

/** `value` as hours to the half hour, inside `range`; null when it is not a number there. */
export function halfHours(value: unknown, range: { min: number; max: number }): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  const hours = Math.round(value * 2) / 2
  return hours >= range.min && hours <= range.max ? hours : null
}
const DATE = /^\d{4}-\d{2}-\d{2}$/

/** A day of the calendar as `YYYY-MM-DD`, or null; `2027-02-30` is no day. */
export function calendarDay(value: unknown): string | null {
  if (typeof value !== 'string' || !DATE.test(value)) return null
  return ymd(parseLocal(`${value}T00:00`)) === value ? value : null
}
export const LOCAL_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/
export const HEX_COLOR = /^#[0-9a-f]{6}$/i
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

/** `record` without `key`; the other keys stay in their order. */
export const without = <T>(record: Record<string, T>, key: string): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([name]) => name !== key))

/** An event's length in minutes */
const lengthOf = (event: Pick<PlanEvent, 'start' | 'end'>) => (parseLocal(event.end) - parseLocal(event.start)) / 60_000

/** Whole minutes from `least` to a day */
const minutes = (field: unknown, least: number): field is number =>
  typeof field === 'number' && Number.isInteger(field) && field >= least && field <= 24 * 60

/** Reads a patch from untrusted input; returns null when a field has the wrong type or format. */
export function parsePatch(value: unknown): EventPatch | null {
  if (!isRecord(value)) return null
  const patch: EventPatch = {}
  for (const key of ['title', 'description', 'start', 'end', 'calendar'] as const) {
    const field = value[key]
    if (field === undefined) continue
    if (typeof field !== 'string') return null
    if ((key === 'start' || key === 'end') && !LOCAL_TIME.test(field)) return null
    if ((key === 'title' || key === 'calendar') && !field.trim()) return null
    patch[key] = key === 'title' ? field.trim() : field
  }
  for (const key of ['done', 'unfinished', 'skipped'] as const) {
    const field = value[key]
    if (field === undefined) continue
    if (typeof field !== 'boolean') return null
    patch[key] = field
  }
  if (value.paced !== undefined) {
    if (value.paced !== true) return null
    patch.paced = true
  }
  for (const key of ['dayOff', 'study', 'counts'] as const) {
    const field = value[key]
    if (field === undefined) continue
    if (typeof field !== 'boolean') return null
    patch[key] = field
  }
  if (value.kind !== undefined) {
    if (!isKindChoice(value.kind)) return null
    patch.kind = value.kind
  }
  if (value.actual !== undefined) {
    if (!minutes(value.actual, 5)) return null
    patch.actual = value.actual
  }
  if (value.measured !== undefined) {
    if (value.measured !== true) return null
    patch.measured = true
  }
  if (value.began !== undefined) {
    if (typeof value.began !== 'string' || !LOCAL_TIME.test(value.began)) return null
    patch.began = value.began
  }
  if (value.paused !== undefined) {
    if (!minutes(value.paused, 0)) return null
    patch.paused = value.paused
  }
  if (value.estimate !== undefined) {
    if (!minutes(value.estimate, 1)) return null
    patch.estimate = value.estimate
  }
  if (value.from !== undefined) {
    if (typeof value.from !== 'string' || !value.from) return null
    patch.from = value.from
  }
  if (value.series !== undefined || value.seriesDay !== undefined) {
    if (typeof value.series !== 'string' || !value.series) return null
    if (typeof value.seriesDay !== 'string' || !DATE.test(value.seriesDay)) return null
    patch.series = value.series
    patch.seriesDay = value.seriesDay
  }
  if (value.pulled !== undefined) {
    if (typeof value.pulled !== 'string' || !DATE.test(value.pulled)) return null
    patch.pulled = value.pulled
  }
  if (value.rrule !== undefined) {
    const rule = value.rrule
    if (rule !== null && (typeof rule !== 'string' || !WEEKLY_RULE.test(rule) || !rule.includes('BYDAY='))) {
      return null
    }
    patch.rrule = rule
  }
  if (value.reminder !== undefined) {
    if (value.reminder !== 'usual' && !isReminder(value.reminder)) return null
    patch.reminder = value.reminder
  }
  if (value.goalDraft !== undefined) {
    if (value.goalDraft !== null && (typeof value.goalDraft !== 'string' || !value.goalDraft.trim())) return null
    patch.goalDraft = value.goalDraft
  }
  if (value.skip !== undefined) {
    if (!Array.isArray(value.skip)) return null
    const days = value.skip.filter((day): day is string => typeof day === 'string' && DATE.test(day))
    if (days.length !== value.skip.length) return null
    patch.skip = [...new Set(days)].toSorted()
  }
  return patch
}

export function parseCalendarPatch(value: unknown): CalendarPatch | null {
  if (!isRecord(value) || typeof value.name !== 'string' || typeof value.color !== 'string') return null
  if (!value.name.trim() || !HEX_COLOR.test(value.color)) return null
  const short = typeof value.short === 'string' ? value.short.trim() : ''
  return { name: value.name.trim(), color: value.color, ...(short ? { short } : {}) }
}

/** Reads an event created in the viewer; returns null when it is not a complete, well-formed event. */
export function parseAddedEvent(value: unknown): PlanEvent | null {
  // Any kind is stored here; a patch reads only the ones a session can take.
  const patch = parsePatch(isRecord(value) ? { ...value, kind: undefined } : value)
  if (!isRecord(value) || !patch || typeof value.uid !== 'string' || !value.uid) return null
  const { title, start, end, calendar } = patch
  if (!title || !start || !end || !calendar) return null
  if (value.kind === 'milestone') {
    const milestone: PlanEvent = {
      uid: value.uid,
      calendar,
      title,
      start,
      end,
      description: patch.description ?? '',
      kind: 'milestone',
      availability: 'free',
      allDay: true,
    }
    return patchProblem(milestone, {}) ? null : milestone
  }
  const event: PlanEvent = {
    uid: value.uid,
    calendar,
    title,
    start,
    end,
    description: patch.description ?? '',
    // A repeat moved out of a personal series stays personal: it is not a study session.
    kind:
      value.availability === 'free' || value.kind === 'personal'
        ? 'personal'
        : value.kind === 'review' || value.kind === 'routine' || isSessionKind(value.kind)
          ? value.kind
          : 'study',
    availability: value.availability === 'free' ? 'free' : 'busy',
  }
  if (patch.done) event.done = true
  if (patch.done && patch.actual) {
    event.actual = patch.actual
    if (patch.measured) event.measured = true
    if (patch.began) event.began = patch.began
    if (patch.paused) event.paused = patch.paused
  }
  if (patch.done && patch.unfinished) event.unfinished = true
  if (patch.done && patch.skipped) event.skipped = true
  if (patch.estimate) event.estimate = patch.estimate
  if (typeof patch.goalDraft === 'string') event.goalDraft = patch.goalDraft
  if (patch.from) event.from = patch.from
  if (patch.series && patch.seriesDay) {
    event.series = patch.series
    event.seriesDay = patch.seriesDay
  }
  if (patch.pulled) event.pulled = patch.pulled
  if (patch.paced) event.paced = true
  const { stated } = value
  if (typeof stated === 'number' && Number.isInteger(stated) && stated >= 1 && stated <= 1440) event.stated = stated
  if (patch.reminder !== undefined && patch.reminder !== 'usual') event.reminder = patch.reminder
  if (value.allDay === true) event.allDay = true
  if (patch.dayOff !== undefined) event.dayOff = patch.dayOff
  if (event.kind === 'routine' && patch.counts === true) event.counts = true
  if (patch.study !== undefined) event.study = patch.study
  if (patch.rrule) event.rrule = patch.rrule
  if (patch.rrule && patch.skip?.length) event.skip = patch.skip
  return patchProblem(event, {}) ? null : event
}

/** Calendar ids from untrusted input, each once; anything else is dropped. */
const idList = (value: unknown): string[] =>
  Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string' && id !== ''))] : []

export function parseEdits(value: unknown): PlanEdits {
  const edits = emptyEdits()
  if (!isRecord(value)) return edits
  if (isRecord(value.events)) {
    for (const [uid, raw] of Object.entries(value.events)) {
      const patch = parsePatch(raw)
      if (patch && Object.keys(patch).length) edits.events[uid] = patch
    }
  }
  if (isRecord(value.calendars)) {
    for (const [id, raw] of Object.entries(value.calendars)) {
      const patch = parseCalendarPatch(raw)
      if (patch) edits.calendars[id] = patch
    }
  }
  if (Array.isArray(value.added)) {
    for (const raw of value.added) {
      const event = parseAddedEvent(raw)
      if (event) edits.added.push(event)
    }
  }
  if (isRecord(value.removed)) {
    for (const key of ['events', 'calendars'] as const) {
      const marks = value.removed[key]
      if (!isRecord(marks)) continue
      for (const [id, at] of Object.entries(marks)) {
        if (at === null || (typeof at === 'string' && !Number.isNaN(Date.parse(at)))) edits.removed[key][id] = at
      }
    }
  }
  if (typeof value.title === 'string' && value.title.trim()) edits.title = value.title.trim().slice(0, TITLE_MAX)
  if (typeof value.countdown === 'string' && value.countdown) edits.countdown = value.countdown
  const budget = halfHours(value.budget, BUDGET_RANGE)
  if (budget !== null) edits.budget = budget
  const dayLimit = halfHours(value.dayLimit, DAY_LIMIT_RANGE)
  if (dayLimit !== null) edits.dayLimit = dayLimit
  const studyTime = parseStudyTime(value.studyTime)
  if (studyTime) edits.studyTime = studyTime
  const away = parseAwayDefaults(value.away)
  if (away) edits.away = away
  if (value.quiet === true) edits.quiet = true
  if (value.goodHours === true) edits.goodHours = true
  if (isRecord(value.streak)) {
    const paused = Array.isArray(value.streak.paused)
      ? [
          ...new Set(
            value.streak.paused.filter((day): day is string => typeof day === 'string' && calendarDay(day) !== null),
          ),
        ]
      : []
    if (value.streak.off === true || paused.length) {
      edits.streak = {
        ...(value.streak.off === true ? { off: true } : {}),
        ...(paused.length ? { paused: paused.toSorted() } : {}),
      }
    }
  }
  if (isRecord(value.weekCapacity)) {
    const weeks = Object.entries(value.weekCapacity).flatMap(([monday, raw]): [string, WeekCapacity][] => {
      const capacity = weekCapacityOf(raw)
      return mondayDay(monday) && capacity ? [[monday, capacity]] : []
    })
    if (weeks.length) edits.weekCapacity = Object.fromEntries(weeks.toSorted(([a], [b]) => a.localeCompare(b)))
  }
  if (isRecord(value.pauses)) {
    const pauses = Object.fromEntries(
      Object.entries(value.pauses).flatMap(([id, raw]): [string, CoursePause[]][] => {
        const list = parsePauses(raw)
        return list ? [[id, list]] : []
      }),
    )
    if (Object.keys(pauses).length) edits.pauses = pauses
  }
  if (isRecord(value.days)) {
    const days = Object.entries(value.days).flatMap(([id, raw]): [string, DayEntry | null][] => {
      if (raw === null) return [[id, null]]
      const entry = parseDayEntry(isRecord(raw) ? { ...raw, id } : raw)
      return entry ? [[id, entry]] : []
    })
    if (days.length) edits.days = Object.fromEntries(days)
  }
  const order = idList(value.order)
  if (order.length) edits.order = order
  const queue = idList(value.queue)
  if (queue.length) edits.queue = queue
  const hidden = idList(value.hidden)
  if (hidden.length) edits.hidden = hidden
  if (isRecord(value.labels)) {
    const labels = Object.fromEntries(
      Object.entries(value.labels)
        .map(([id, list]): [string, string[]] => [id, labelList(list)])
        .filter(([, list]) => list.length > 0),
    )
    if (Object.keys(labels).length) edits.labels = labels
  }
  if (isRecord(value.finishes)) {
    const finishes = Object.fromEntries(
      Object.entries(value.finishes).flatMap(([id, raw]): [string, string][] => {
        const day = calendarDay(raw)
        return day ? [[id, day]] : []
      }),
    )
    if (Object.keys(finishes).length) edits.finishes = finishes
  }
  if (isRecord(value.exams)) {
    const exams = Object.fromEntries(
      Object.entries(value.exams).flatMap(([id, raw]): [string, { margin: number; placed?: string }][] => {
        if (!isRecord(raw) || typeof raw.margin !== 'number' || !Number.isInteger(raw.margin)) return []
        if (raw.margin < 1 || raw.margin > EXAM_MARGIN_MAX) return []
        return [[id, { margin: raw.margin, ...(typeof raw.placed === 'string' ? { placed: raw.placed } : {}) }]]
      }),
    )
    if (Object.keys(exams).length) edits.exams = exams
  }
  if (isRecord(value.aside)) {
    const aside = Object.fromEntries(
      Object.entries(value.aside).flatMap(([id, raw]): [string, string][] => {
        const day = calendarDay(raw)
        return day && !isSystemCalendar(id) ? [[id, day]] : []
      }),
    )
    if (Object.keys(aside).length) edits.aside = aside
  }
  if (Array.isArray(value.weekNotes)) {
    const notes = value.weekNotes.flatMap((raw) => {
      const note = parseWeekNote(raw)
      return note ? [note] : []
    })
    if (notes.length) edits.weekNotes = notes.toSorted((a, b) => a.week.localeCompare(b.week))
  }
  if (isRecord(value.weekPlans)) {
    const weeks = Object.entries(value.weekPlans).flatMap(([monday, raw]): [string, WeekPlan][] => {
      if (!calendarDay(monday) || !isRecord(raw)) return []
      const hours = Object.entries(raw).filter(
        (entry): entry is [string, number] =>
          typeof entry[1] === 'number' && Number.isFinite(entry[1]) && entry[1] >= 0,
      )
      return [[monday, Object.fromEntries(hours)]]
    })
    if (weeks.length) edits.weekPlans = Object.fromEntries(weeks)
  }
  return edits
}

/** True for an event created in the viewer, not generated from the course content. */
export const isCustomEvent = (event: PlanEvent) => event.uid.startsWith('custom-')

/** Longest note kept with a reviewed week */
export const NOTE_MAX = 280

/** A Monday as `YYYY-MM-DD`, or null. */
export function mondayDay(value: unknown): string | null {
  if (typeof value !== 'string' || !DATE.test(value)) return null
  const day = parseLocal(`${value}T00:00`)
  return Number.isNaN(day) || weekday(day) !== 1 ? null : value
}

function parseWeekNote(raw: unknown): WeekNote | null {
  if (!isRecord(raw) || typeof raw.note !== 'string') return null
  const count = (key: string) => {
    const n = raw[key]
    return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null
  }
  const week = mondayDay(raw.week)
  const planned = count('planned')
  const done = count('done')
  const spent = count('spent')
  const missed = count('missed')
  const skipped = count('skipped')
  const goals = count('goals')
  const goalsMet = count('goalsMet')
  if (
    week === null ||
    planned === null ||
    done === null ||
    spent === null ||
    missed === null ||
    skipped === null ||
    goals === null ||
    goalsMet === null
  ) {
    return null
  }
  const note = raw.note.trim().slice(0, NOTE_MAX)
  return { week, note, planned, done, spent, missed, skipped, goals, goalsMet }
}

/** Why a patched event cannot be saved, or null when it is fine. */
export function patchProblem(event: PlanEvent, patch: EventPatch): 'order' | 'kind' | null {
  const { rrule: _rule, ...single } = event
  const shape = patch.rrule === null ? single : event
  if (patch.kind !== undefined && !(isKindChoice(patch.kind) && takesKind(shape, patch.kind))) return 'kind'
  const merged = { ...event, ...patch }
  const start = parseLocal(merged.start)
  const end = parseLocal(merged.end)
  if (Number.isNaN(start) || Number.isNaN(end)) return 'order'
  if (event.allDay ? end < start : end <= start) return 'order'
  return null
}

/** «Личное» as a plan without it gets it: every plan has the calendar of time away. */
export const SYSTEM_CALENDAR: PlanCalendar = { id: PERSONAL_CALENDAR, name: 'Личное', color: '#C2456E', isNew: true }

const SYSTEM_MARK: Pick<PlanCalendar, 'system'> = { system: true }

/** The plan with every edit applied. Patches for unknown uids are returned in `orphans` and left out. */
export function applyEdits(plan: Plan, edits: PlanEdits): { plan: Plan; orphans: string[] } {
  const known = new Set(plan.events.map((e) => e.uid))
  const orphans = Object.keys(edits.events).filter((uid) => !known.has(uid))
  const days = edits.days && Object.keys(edits.days).length ? mergeDays(dayEntries(plan), edits.days) : null
  const away = edits.away ? { ...plan.meta.away, ...edits.away } : plan.meta.away
  const entries = days ?? dayEntries(plan)
  // An entry that names calendars is from before a course had pauses of its own: it is shown as their pauses.
  const shared = entries.filter((entry) => !entry.calendars)
  const pausesOf = ({ id, pauses }: PlanCalendar): CoursePause[] =>
    pauseRuns([
      ...(edits.pauses?.[id] ?? pauses ?? []).flatMap((pause) => entryDays(pause)),
      ...entries.filter((entry) => entry.calendars?.includes(id) && blocksStudy(entry, away)).flatMap(entryDays),
    ])

  const own = plan.calendars.some((c) => isSystemCalendar(c.id)) || PERSONAL_CALENDAR in edits.calendars
  const generated = own ? plan.calendars : [...plan.calendars, SYSTEM_CALENDAR]
  const generatedIds = new Set(generated.map((c) => c.id))
  const rank = new Map((edits.order ?? []).map((id, at) => [id, at]))
  const rankOf = (c: PlanCalendar) => rank.get(c.id) ?? rank.size
  // An edit made before «Личное» was the system calendar may hide or remove it: it is shown and kept all the same.
  const hidden = new Set(edits.hidden?.filter((id) => !isSystemCalendar(id)))
  const goneCalendars = new Set(Object.keys(edits.removed.calendars).filter((id) => !isSystemCalendar(id)))
  const calendars: PlanCalendar[] = [
    ...generated.map((c) => ({ ...c, ...edits.calendars[c.id] })),
    ...Object.entries(edits.calendars)
      .filter(([id]) => !generatedIds.has(id))
      .map(([id, patch]) => ({ id, ...patch, isNew: true, custom: true })),
  ]
    .toSorted((a, b) => rankOf(a) - rankOf(b))
    .map((c) => {
      const labels = edits.labels?.[c.id]
      const finish = edits.finishes?.[c.id]
      const exam = edits.exams?.[c.id]
      const aside = edits.aside?.[c.id]
      const pauses = pausesOf(c)
      const next: PlanCalendar = {
        ...c,
        ...(labels?.length ? { labels } : {}),
        ...(finish ? { finish } : {}),
        ...(exam ? { exam: { margin: exam.margin } } : {}),
        ...(hidden.has(c.id) ? { hidden: true } : {}),
        ...(aside && !isSystemCalendar(c.id) ? { aside } : {}),
        ...(isSystemCalendar(c.id) ? SYSTEM_MARK : {}),
        ...(pauses.length ? { pauses } : {}),
      }
      if (!pauses.length) delete next.pauses
      return next
    })
  const calendarIds = new Set(calendars.map((c) => c.id))
  const gone = edits.removed

  // The events of the days set apart are drawn from the entries each time, never kept: a plan that has them already
  // gets them again as its entries now are.
  const awayEvents = shared.map((entry) => entryEvent(entry))
  const events = [
    ...plan.events
      .filter((event) => event.away === undefined)
      .map((event) => {
        const patch = edits.events[event.uid]
        if (!patch || patchProblem(event, patch)) return event
        const { reminder, goalDraft, rrule, ...fields } = patch
        const next = { ...event, ...fields, ...(rrule ? { rrule } : {}) }
        if (rrule === null) {
          delete next.rrule
          delete next.skip
        }
        if (reminder === 'usual') delete next.reminder
        else if (reminder !== undefined) next.reminder = reminder
        if (goalDraft === null) delete next.goalDraft
        else if (goalDraft !== undefined) next.goalDraft = goalDraft
        delete next.from
        delete next.series
        delete next.seriesDay
        // A generated session's first length is the one it is generated with.
        const planned = lengthOf(event)
        if (lengthOf(next) === planned) delete next.estimate
        else next.estimate = planned
        if (!next.done) {
          delete next.done
          forgetFinish(next)
        }
        if (!next.unfinished) delete next.unfinished
        if (!next.skipped) delete next.skipped
        if (!next.skip?.length) delete next.skip
        return calendarIds.has(next.calendar) ? next : { ...next, calendar: event.calendar }
      }),
    ...edits.added.filter((event) => calendarIds.has(event.calendar) && !known.has(event.uid)),
  ]
    .filter((event) => !(event.uid in gone.events) && !goneCalendars.has(event.calendar))
    // A course set aside keeps what it did; what it had still to do waits outside the plan (LIFE-aside).
    .filter((event) => event.done === true || !edits.aside?.[event.calendar])
    .concat(awayEvents)
    .toSorted((a, b) => a.start.localeCompare(b.start) || a.calendar.localeCompare(b.calendar))

  // An event moved or added past the generated end must still be inside the range the list view shows.
  const touched = new Set([...Object.keys(edits.events), ...edits.added.map((e) => e.uid)])
  const lastDay = events.reduce(
    (max, e) => (touched.has(e.uid) && !e.rrule && e.start.slice(0, 10) > max ? e.start.slice(0, 10) : max),
    plan.meta.planEnd,
  )
  const shown = calendars.filter((c) => !goneCalendars.has(c.id))
  const meta = {
    ...plan.meta,
    ...(days || shared.length < entries.length ? { days: shared } : {}),
    ...(days || edits.away ? { holidays: daysOffForAll(entries, away) } : {}),
    ...(away ? { away } : {}),
    planEnd: lastDay,
    title: edits.title ?? plan.meta.title,
    weeklyBudgetHours: edits.budget ?? plan.meta.weeklyBudgetHours,
    ...(edits.countdown ? { countdown: edits.countdown } : {}),
    ...(edits.queue ? { queue: edits.queue } : {}),
    ...(edits.dayLimit ? { dayLimit: edits.dayLimit } : {}),
    ...(edits.studyTime ? { studyTime: edits.studyTime } : {}),
    ...(edits.quiet ? { quiet: true as const } : {}),
    ...(edits.goodHours ? { goodHours: true as const } : {}),
    ...(edits.streak ? { streak: edits.streak } : {}),
    ...(edits.weekCapacity ? { weekCapacity: edits.weekCapacity } : {}),
  }
  const weekNotes = edits.weekNotes?.length ? { weekNotes: edits.weekNotes } : {}
  const weekPlans = edits.weekPlans ? { weekPlans: { ...plan.weekPlans, ...edits.weekPlans } } : {}
  return { plan: { ...plan, meta, calendars: shown, events, ...weekNotes, ...weekPlans }, orphans }
}

/** Ids of the calendars hidden from the list in the viewer. */
export const hiddenCalendarIds = (plan: Plan): ReadonlySet<string> =>
  new Set(plan.calendars.filter((c) => c.hidden).map((c) => c.id))

/**
 * The plan as the viewer shows it: without the calendars hidden from the list and their events. Only for showing:
 * they are still planned, so the rules of the plan and anything that changes it work on the whole plan.
 */
export function shownPlan(plan: Plan): Plan {
  const hidden = hiddenCalendarIds(plan)
  if (!hidden.size) return plan
  return {
    ...plan,
    calendars: plan.calendars.filter((c) => !hidden.has(c.id)),
    events: plan.events.filter((e) => !hidden.has(e.calendar)),
  }
}
