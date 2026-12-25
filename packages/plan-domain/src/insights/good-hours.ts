import { blockedDays } from '../core/blocked-days'
import { parseLocal, startOfDay, weekday, ymd } from '../core/dates'
import { DAY_PARTS, partOfMinute, type DayPart, type HourPreference } from '../core/hour-bands'
import { earlyEnd, isDone, isSession } from '../core/progress'
import { clockMinutes, studyDayOf, windowsByDay } from '../core/study-window'
import type { Plan } from '../core/types'

/** Past study sessions a band needs before it is called good or weak (GH-thin) */
export const MIN_BAND_SESSIONS = 6
/** Past study sessions in all before any band is called (GH-thin) */
export const MIN_ALL_SESSIONS = 20
/** How far a band's share of undone sessions must lie from the person's overall share, as a fraction (GH-margin) */
export const SLIP_MARGIN = 0.2
const MINUTE = 60_000

export type HourVerdict = 'good' | 'weak' | 'none'

/** The sessions planned in one band of hours, and how they went. */
export interface HourBand {
  /** The study day's weekday (0 = Sunday); null for a part of the day over every weekday */
  weekday: number | null
  part: DayPart
  planned: number
  /** Done and not cut short */
  held: number
  /** Done, ending at least `EARLY_MINUTES` before the planned end */
  cut: number
  /** Not done by now, or skipped */
  undone: number
  /** `none` is "not enough yet", and also a band that sits within the margin of the person's overall share */
  verdict: HourVerdict
}

/** One study window the person keeps in a weak band, with a band that holds and has no window. */
export interface WindowOffer {
  weak: { weekday: number; part: DayPart; from: string }
  good: { weekday: number; part: DayPart }
}

/** The hours sessions get done in, as the person's own history says. */
export interface GoodHours {
  /** Past study sessions counted, away days left out */
  sessions: number
  /** The sessions it takes before any band is called, and before the whole is */
  minBand: number
  minAll: number
  /** Bands with at least one session, by weekday and part, then each part over every weekday */
  cells: HourBand[]
  parts: HourBand[]
  /** A study window in a weak band next to a band that holds; null when there is none */
  offer: WindowOffer | null
}

const key = (day: number | null, part: DayPart) => `${day ?? '*'}:${part}`
const score = (band: HourBand | undefined) => (band?.verdict === 'good' ? 1 : band?.verdict === 'weak' ? -1 : 0)

/**
 * Where each past study session of the plan stood and how it went, per weekday and part of the day, and per part of
 * the day over the weekdays. Only sessions of days before `now`'s, on a day study could happen on, count (GH-count);
 * a band is called good or weak only with `MIN_BAND_SESSIONS` of them, once `MIN_ALL_SESSIONS` are counted, and only
 * when its share of undone sessions lies `SLIP_MARGIN` from the person's overall (GH-thin, GH-margin).
 */
export function goodHours(plan: Plan, now: number): GoodHours {
  const byDay = windowsByDay(plan.meta.studyTime ?? [])
  // A session of today may still be marked tonight: only days that are over count.
  const today = startOfDay(now)
  const bands = new Map<string, HourBand>()
  const touch = (day: number | null, part: DayPart) => {
    const found = bands.get(key(day, part))
    if (found) return found
    const band: HourBand = { weekday: day, part, planned: 0, held: 0, cut: 0, undone: 0, verdict: 'none' }
    bands.set(key(day, part), band)
    return band
  }
  const blockedOf = new Map<string, ReadonlySet<string>>()
  let sessions = 0
  let undone = 0
  for (const e of plan.events) {
    if (!isSession(e) || e.rrule || parseLocal(e.end) > today) continue
    const start = parseLocal(e.start)
    const day = studyDayOf(start, byDay)
    const blocked = blockedOf.get(e.calendar) ?? blockedDays(plan, e.calendar)
    blockedOf.set(e.calendar, blocked)
    if (blocked.has(ymd(day))) continue
    const part = partOfMinute((start - day) / MINUTE)
    const outcome = !isDone(e) ? 'undone' : earlyEnd(e) === null ? 'held' : 'cut'
    for (const band of [touch(weekday(day), part), touch(null, part)]) {
      band.planned += 1
      band[outcome] += 1
    }
    sessions += 1
    if (outcome === 'undone') undone += 1
  }
  if (sessions >= MIN_ALL_SESSIONS) {
    const overall = undone / sessions
    for (const band of bands.values()) {
      if (band.planned < MIN_BAND_SESSIONS) continue
      const share = band.undone / band.planned
      if (share >= overall + SLIP_MARGIN) band.verdict = 'weak'
      else if (share <= overall - SLIP_MARGIN) band.verdict = 'good'
    }
  }
  const all = [...bands.values()].toSorted(
    (a, b) => (a.weekday ?? 7) - (b.weekday ?? 7) || DAY_PARTS.indexOf(a.part) - DAY_PARTS.indexOf(b.part),
  )
  const cells = all.filter((b) => b.weekday !== null)
  return {
    sessions,
    minBand: MIN_BAND_SESSIONS,
    minAll: MIN_ALL_SESSIONS,
    cells,
    parts: all.filter((b) => b.weekday === null),
    offer: windowOffer(plan, cells),
  }
}

function windowOffer(plan: Plan, cells: readonly HourBand[]): WindowOffer | null {
  const kept = new Set<string>()
  const windows = (plan.meta.studyTime ?? []).map((w) => {
    const part = partOfMinute(clockMinutes(w.from))
    kept.add(key(w.day, part))
    return { w, part }
  })
  const verdictOf = (weekdayOf: number, part: DayPart) =>
    cells.find((c) => c.weekday === weekdayOf && c.part === part)?.verdict
  const weak = windows.find(({ w, part }) => verdictOf(w.day, part) === 'weak')
  const good = cells.find((c) => c.verdict === 'good' && c.weekday !== null && !kept.has(key(c.weekday, c.part)))
  if (!weak || !good || good.weekday === null) return null
  return {
    weak: { weekday: weak.w.day, part: weak.part, from: weak.w.from },
    good: { weekday: good.weekday, part: good.part },
  }
}

/** Whether any band is called good or weak: the card offers the switch then (GH-offer). */
export const hasVerdict = (hours: GoodHours): boolean =>
  [...hours.cells, ...hours.parts].some((b) => b.verdict !== 'none')

/**
 * What the free-slot placer reads when the person switched "Prefer my good hours" on: a band's own verdict, else its
 * part of the day's; undefined when the switch is off, so that nothing is read at all (GH-off).
 */
export function hourPreference(plan: Plan, now: number): HourPreference | undefined {
  if (plan.meta.goodHours !== true) return undefined
  const { cells, parts } = goodHours(plan, now)
  return (weekdayOf, minute) => {
    const part = partOfMinute(minute)
    const cell = cells.find((c) => c.weekday === weekdayOf && c.part === part)
    return cell && cell.verdict !== 'none' ? score(cell) : score(parts.find((p) => p.part === part))
  }
}
