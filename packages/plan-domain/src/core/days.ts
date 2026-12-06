import { addDays, DAY, parseLocal, ymd } from './dates'
import { isDone, isSession } from './progress'
import type { Plan, PlanEvent } from './types'

/**
 * Why a day is set apart. Every kind but `note` keeps study off its days; a `note` is a label on the day and nothing
 * more.
 */
export const DAY_KINDS = ['holiday', 'off', 'sick', 'vacation', 'note'] as const
export type DayKind = (typeof DAY_KINDS)[number]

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
}

/** A new entry, or the one with its `id` as it should be from now on */
export type DayDraft = Omit<DayEntry, 'id'> & { id?: string }

export const DAY_NAME_MAX = 80
/** The longest run of days one entry may cover */
export const DAY_SPAN_MAX = 366

const DATE = /^\d{4}-\d{2}-\d{2}$/
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isKind = (value: unknown): value is DayKind => DAY_KINDS.some((kind) => kind === value)
const isDay = (value: unknown): value is string =>
  typeof value === 'string' && DATE.test(value) && ymd(parseLocal(`${value}T00:00`)) === value

/** `raw` as an entry without its id; null when it is not one. */
export function parseDayDraft(raw: unknown): Omit<DayEntry, 'id'> | null {
  if (!isRecord(raw) || !isKind(raw.kind) || !isDay(raw.from)) return null
  const { kind, from } = raw
  const to = raw.to === undefined || raw.to === from ? undefined : raw.to
  if (to !== undefined) {
    if (!isDay(to) || to < from) return null
    if ((parseLocal(`${to}T00:00`) - parseLocal(`${from}T00:00`)) / DAY >= DAY_SPAN_MAX) return null
  }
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
  }
}

/** `raw` as a stored entry; null when it is not one. */
export function parseDayEntry(raw: unknown): DayEntry | null {
  const draft = parseDayDraft(raw)
  return draft && isRecord(raw) && typeof raw.id === 'string' && raw.id ? { id: raw.id, ...draft } : null
}

/** Every day the entry covers, `YYYY-MM-DD`, in order. */
export function entryDays(entry: Pick<DayEntry, 'from' | 'to'>): string[] {
  const days: string[] = []
  for (let day = entry.from; day <= (entry.to ?? entry.from); day = addDays(day, 1)) days.push(day)
  return days
}

/** Whether the entry keeps study off its days: a label never does. */
export const blocksStudy = (entry: Pick<DayEntry, 'kind'>) => entry.kind !== 'note'

/** The id of the entry a day without study of the plan's own content stands for */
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
export function daysOffForAll(entries: readonly DayEntry[]): string[] {
  const days = entries.filter((entry) => blocksStudy(entry) && !entry.calendars).flatMap(entryDays)
  return [...new Set(days)].toSorted()
}

/** The days without study for `calendar` alone: what the entries that name it cover. */
export function daysOffFor(plan: Plan, calendar: string): string[] {
  return (plan.meta.days ?? [])
    .filter((entry) => blocksStudy(entry) && entry.calendars?.includes(calendar))
    .flatMap(entryDays)
}

/** The open sessions that start on a day the entry keeps study off: the ones it leaves on a day without study. */
export function sessionsUnder(plan: Plan, entry: Pick<DayEntry, 'kind' | 'from' | 'to' | 'calendars'>): PlanEvent[] {
  if (!blocksStudy(entry)) return []
  const last = entry.to ?? entry.from
  return plan.events.filter((e) => {
    const day = e.start.slice(0, 10)
    const held = !entry.calendars || entry.calendars.includes(e.calendar)
    return isSession(e) && !isDone(e) && !e.rrule && held && day >= entry.from && day <= last
  })
}

/** The entries that cover `day`, `YYYY-MM-DD`: for every calendar or for some, labels too. */
export function entriesOn(plan: Plan, day: string): DayEntry[] {
  return dayEntries(plan).filter((entry) => entry.from <= day && day <= (entry.to ?? entry.from))
}

/**
 * The sick leave that ended the day before `today` (`YYYY-MM-DD`), when today is not set apart already: the one to
 * ask "still sick?" about. A spell is rarely as long as it was first marked, and the day after it is when that shows.
 */
export function endedSickLeave(plan: Plan, today: string): DayEntry | null {
  const entries = plan.meta.days ?? []
  const covered = entries.some(
    (entry) => blocksStudy(entry) && entry.from <= today && today <= (entry.to ?? entry.from),
  )
  if (covered) return null
  return entries.find((entry) => entry.kind === 'sick' && addDays(entry.to ?? entry.from, 1) === today) ?? null
}

/** The change that makes `entry` last through `day`, moving the open sessions it then covers past it. */
export const extendedThrough = (entry: DayEntry, day: string): { entry: DayEntry; slide: true } => ({
  entry: { ...entry, to: day },
  slide: true,
})
