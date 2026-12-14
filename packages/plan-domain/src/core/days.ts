import { addDays, DAY, parseLocal, ymd } from './dates'
import { isDone, isSession } from './progress'
import type { Plan, PlanEvent } from './types'

/**
 * Why a day is set apart. Every kind but `note` keeps study off its days; a `note` is a label on the day and nothing
 * more.
 */
export const DAY_KINDS = ['holiday', 'off', 'sick', 'vacation', 'note'] as const
export type DayKind = (typeof DAY_KINDS)[number]

/** Why a day is away: the kind of a day set apart, or `busy` for a busy all-day event. */
export type AwayKind = DayKind | 'busy'
export const AWAY_KINDS: readonly AwayKind[] = [...DAY_KINDS, 'busy']

/** What time away means to the plan; kept in the planner, never sent to a calendar app as its own field. */
export interface AwaySwitches {
  /** It counts as a day off: a weekday of it lowers the week's budget by a fifth */
  dayOff: boolean
  /** Study may happen here: the day is not kept free of sessions */
  study: boolean
}

/** The switches of a kind as Settings changed them; a kind not here keeps `AWAY_DEFAULTS` */
export type AwayDefaults = Partial<Record<AwayKind, AwaySwitches>>

/**
 * A day set apart is a day off without study, a label is neither, and a busy whole day keeps study off without
 * lowering the budget: the owner's busy day at the dacha is not a holiday unless said so.
 */
export const AWAY_DEFAULTS: Readonly<Record<AwayKind, AwaySwitches>> = {
  holiday: { dayOff: true, study: false },
  off: { dayOff: true, study: false },
  sick: { dayOff: true, study: false },
  vacation: { dayOff: true, study: false },
  note: { dayOff: false, study: true },
  busy: { dayOff: false, study: false },
}

/** An item of time away with its own switches, when it has them */
export interface AwaySwitchable {
  kind: AwayKind
  dayOff?: boolean | undefined
  study?: boolean | undefined
}

/** The switches of an item: its own, else its kind's as Settings have them, else the defaults. */
export function switchesOf(item: AwaySwitchable, defaults?: AwayDefaults): AwaySwitches {
  const kind = defaults?.[item.kind] ?? AWAY_DEFAULTS[item.kind]
  return { dayOff: item.dayOff ?? kind.dayOff, study: item.study ?? kind.study }
}

const isAwayKind = (value: unknown): value is AwayKind => AWAY_KINDS.some((kind) => kind === value)

/** Both switches from untrusted input; null when either is missing or not a boolean. */
export function parseSwitches(raw: unknown): AwaySwitches | null {
  if (typeof raw !== 'object' || raw === null || !('dayOff' in raw) || !('study' in raw)) return null
  const { dayOff, study } = raw
  return typeof dayOff === 'boolean' && typeof study === 'boolean' ? { dayOff, study } : null
}

/** The kinds' switches from untrusted input, the ones that differ from the defaults; null when there are none. */
export function parseAwayDefaults(raw: unknown): AwayDefaults | null {
  if (typeof raw !== 'object' || raw === null) return null
  const defaults: AwayDefaults = {}
  for (const [kind, value] of Object.entries(raw)) {
    const switches = parseSwitches(value)
    if (!isAwayKind(kind) || !switches) continue
    const usual = AWAY_DEFAULTS[kind]
    if (switches.dayOff !== usual.dayOff || switches.study !== usual.study) defaults[kind] = switches
  }
  return Object.keys(defaults).length ? defaults : null
}

/** A day or a run of days set apart from study, kept beside the calendars and not in one of them. */
export interface DayEntry {
  id: string
  kind: DayKind
  /** `YYYY-MM-DD` */
  from: string
  /** The last day, inclusive; without it the entry is one day */
  to?: string
  name?: string
  /** The calendars it holds for; without it, all of them */
  calendars?: string[]
  /**
   * Makes the days come back: again every `weeks` weeks, the last time starting on or before `until`, as every
   * second Friday off. The days must be over before they come back
   */
  repeat?: DayRepeat
  /** Its own "counts as a day off", over its kind's */
  dayOff?: boolean
  /** Its own "study may happen here", over its kind's */
  study?: boolean
}

/** Days one course is paused, the last included: its sessions stay off them while the others go on */
export interface CoursePause {
  /** `YYYY-MM-DD` */
  from: string
  to: string
}

export interface DayRepeat {
  weeks: number
  /** `YYYY-MM-DD`, after the first day and at most a year after it */
  until: string
}

/** A new entry, or the one with its `id` as it should be from now on */
export type DayDraft = Omit<DayEntry, 'id'> & { id?: string }

export const DAY_NAME_MAX = 80
/** The longest run of days one entry may cover */
export const DAY_SPAN_MAX = 366
/** The widest gap between two repeats of an entry, in weeks */
export const DAY_REPEAT_WEEKS_MAX = 8

const DATE = /^\d{4}-\d{2}-\d{2}$/
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isKind = (value: unknown): value is DayKind => DAY_KINDS.some((kind) => kind === value)
const isDay = (value: unknown): value is string =>
  typeof value === 'string' && DATE.test(value) && ymd(parseLocal(`${value}T00:00`)) === value

const daysBetween = (from: string, to: string) => (parseLocal(`${to}T00:00`) - parseLocal(`${from}T00:00`)) / DAY

function parseRepeat(raw: unknown, from: string, to: string): DayRepeat | null {
  if (!isRecord(raw)) return null
  const { weeks, until } = raw
  if (typeof weeks !== 'number' || !Number.isInteger(weeks) || weeks < 1 || weeks > DAY_REPEAT_WEEKS_MAX) return null
  if (!isDay(until) || until <= from || daysBetween(from, until) >= DAY_SPAN_MAX) return null
  return daysBetween(from, to) < weeks * 7 ? { weeks, until } : null
}

/** `raw` as an entry without its id; null when it is not one. */
export function parseDayDraft(raw: unknown): Omit<DayEntry, 'id'> | null {
  if (!isRecord(raw) || !isKind(raw.kind) || !isDay(raw.from)) return null
  const { kind, from } = raw
  const to = raw.to === undefined || raw.to === from ? undefined : raw.to
  if (to !== undefined) {
    if (!isDay(to) || to < from) return null
    if (daysBetween(from, to) >= DAY_SPAN_MAX) return null
  }
  const repeat = raw.repeat === undefined ? undefined : parseRepeat(raw.repeat, from, to ?? from)
  if (repeat === null) return null
  const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, DAY_NAME_MAX) : ''
  const calendars = Array.isArray(raw.calendars)
    ? [...new Set(raw.calendars.filter((id): id is string => typeof id === 'string' && id !== ''))]
    : []
  return {
    kind,
    from,
    ...(to === undefined ? {} : { to }),
    ...(name ? { name } : {}),
    ...(calendars.length ? { calendars } : {}),
    ...(repeat ? { repeat } : {}),
    ...(typeof raw.dayOff === 'boolean' ? { dayOff: raw.dayOff } : {}),
    ...(typeof raw.study === 'boolean' ? { study: raw.study } : {}),
  }
}

/** `raw` as a stored entry; null when it is not one. */
export function parseDayEntry(raw: unknown): DayEntry | null {
  const draft = parseDayDraft(raw)
  return draft && isRecord(raw) && typeof raw.id === 'string' && raw.id ? { id: raw.id, ...draft } : null
}

/** Every day the entry covers, `YYYY-MM-DD`, in order: each time it comes, for one that repeats. */
export function entryDays(entry: Pick<DayEntry, 'from' | 'to' | 'repeat'>): string[] {
  const days: string[] = []
  const length = daysBetween(entry.from, entry.to ?? entry.from)
  const step = (entry.repeat?.weeks ?? 0) * 7
  const until = entry.repeat?.until ?? entry.from
  for (let first = entry.from; first <= until; first = addDays(first, step)) {
    for (let i = 0; i <= length; i++) days.push(addDays(first, i))
    if (!step) break
  }
  return days
}

/** The last day the entry covers: of its last repeat, for one that repeats. */
export const lastDayOf = (entry: Pick<DayEntry, 'from' | 'to' | 'repeat'>): string =>
  entryDays(entry).at(-1) ?? entry.from

/** Whether the entry covers `day`, `YYYY-MM-DD`. */
export const coversDay = (entry: Pick<DayEntry, 'from' | 'to' | 'repeat'>, day: string): boolean =>
  entry.repeat ? entryDays(entry).includes(day) : entry.from <= day && day <= (entry.to ?? entry.from)

/** Whether the entry keeps study off its days: by its kind (a label never does) unless it or Settings say otherwise. */
export const blocksStudy = (entry: Pick<DayEntry, 'kind' | 'study'>, defaults?: AwayDefaults) =>
  !switchesOf(entry, defaults).study

/** The id of the entry a day of the plan's own content stands for: a holiday, or a label it names */
export const contentDayId = (day: string) => `holiday-${day}`

/**
 * The entries of a plan: the ones it keeps, or, for a plan nobody set a day in, its own days without study as
 * holidays of one day each.
 */
export function dayEntries(plan: Plan): DayEntry[] {
  return plan.meta.days ?? plan.meta.holidays.map((day) => ({ id: contentDayId(day), kind: 'holiday', from: day }))
}

/**
 * `base` with the edits made to its entries: one saved under an id takes that entry's place, `null` takes it away.
 * In order of their first day.
 */
export function mergeDays(base: readonly DayEntry[], edits: Readonly<Record<string, DayEntry | null>>): DayEntry[] {
  const kept = base.filter((entry) => !(entry.id in edits))
  const saved = Object.values(edits).filter((entry) => entry !== null)
  return [...kept, ...saved].toSorted((a, b) => a.from.localeCompare(b.from) || a.id.localeCompare(b.id))
}

/** The days without study in every calendar, sorted: what the entries that name no calendar cover. */
export function daysOffForAll(entries: readonly DayEntry[], defaults?: AwayDefaults): string[] {
  const days = entries.filter((entry) => blocksStudy(entry, defaults) && !entry.calendars).flatMap(entryDays)
  return [...new Set(days)].toSorted()
}

/** The days without study for `calendar` alone: the course's pauses, and the entries from before that name it. */
export function daysOffFor(plan: Plan, calendar: string): string[] {
  const pauses = plan.calendars.find((c) => c.id === calendar)?.pauses ?? []
  const entries = (plan.meta.days ?? []).filter(
    (entry) => blocksStudy(entry, plan.meta.away) && entry.calendars?.includes(calendar),
  )
  return [...new Set([...pauses.flatMap((p) => entryDays(p)), ...entries.flatMap(entryDays)])].toSorted()
}

/** Days in order as the runs of consecutive days they make: what an entry from before becomes as pauses. */
export function pauseRuns(days: readonly string[]): CoursePause[] {
  const runs: CoursePause[] = []
  for (const day of [...new Set(days)].toSorted()) {
    const last = runs.at(-1)
    if (last && addDays(last.to, 1) === day) last.to = day
    else runs.push({ from: day, to: day })
  }
  return runs
}

/** A course's pauses from untrusted input, by first day; null when one is not two days in order under a year apart. */
export function parsePauses(raw: unknown): CoursePause[] | null {
  if (!Array.isArray(raw)) return null
  const pauses: CoursePause[] = []
  for (const item of raw) {
    if (!isRecord(item) || !isDay(item.from) || !isDay(item.to)) return null
    if (item.to < item.from || daysBetween(item.from, item.to) >= DAY_SPAN_MAX) return null
    pauses.push({ from: item.from, to: item.to })
  }
  return pauses.toSorted((a, b) => a.from.localeCompare(b.from))
}

/** The open sessions that start on a day the entry keeps study off: the ones it leaves on a day without study. */
export function sessionsUnder(
  plan: Plan,
  entry: Pick<DayEntry, 'kind' | 'from' | 'to' | 'calendars' | 'repeat' | 'study'>,
): PlanEvent[] {
  if (!blocksStudy(entry, plan.meta.away)) return []
  const days = new Set(entryDays(entry))
  return plan.events.filter((e) => {
    const day = e.start.slice(0, 10)
    const held = !entry.calendars || entry.calendars.includes(e.calendar)
    return isSession(e) && !isDone(e) && !e.rrule && held && days.has(day)
  })
}

/** The entries that cover `day`, `YYYY-MM-DD`: for every calendar or for some, labels too. */
export function entriesOn(plan: Plan, day: string): DayEntry[] {
  return dayEntries(plan).filter((entry) => coversDay(entry, day))
}

/**
 * The sick leave that ended the day before `today` (`YYYY-MM-DD`), when today is not set apart already: the one to
 * ask "still sick?" about. A spell is rarely as long as it was first marked, and the day after it is when that shows.
 */
export function endedSickLeave(plan: Plan, today: string): DayEntry | null {
  const entries = plan.meta.days ?? []
  const covered = entries.some((entry) => blocksStudy(entry, plan.meta.away) && coversDay(entry, today))
  if (covered) return null
  return entries.find((entry) => entry.kind === 'sick' && addDays(lastDayOf(entry), 1) === today) ?? null
}

/** The change that makes `entry` last through `day`, moving the open sessions it then covers past it. */
export const extendedThrough = (entry: DayEntry, day: string): { entry: DayEntry; slide: true } => ({
  entry: { ...entry, to: day },
  slide: true,
})
