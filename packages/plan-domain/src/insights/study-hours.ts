import { MIN_LOGGED } from '../core/accuracy'
import { parseLocal, startOfDay, weekday } from '../core/dates'
import { isSession } from '../core/progress'
import { studyTimeOf } from '../core/study-time'
import {
  clockOf,
  endClock,
  parseStudyTime,
  sameStudyTime,
  spanOf,
  studyDayOf,
  windowsByDay,
  type WindowSpan,
} from '../core/study-window'
import type { Plan, PlanEvent, StudyWindow } from '../core/types'

const MINUTE = 60_000
const DAY_MINUTES = 24 * 60
/** A start before this hour belongs to the night before: a sitting at 01:00 is the evening's, not the morning's. */
export const NIGHT_ENDS = 5 * 60
const GRID = 30
/** Sittings less than an hour apart are one stretch of study. */
const MERGE_GAP = 60
/** A stretch needs this many sittings to be an hour the person keeps, not an exception. */
const CLUSTER_MIN = 2
const WINDOWS_MAX = 3
/**
 * Paused minutes a sitting holds and still runs on; more is a break. The stopwatch keeps only the total, not where
 * the pause fell, so a break leaves the sitting its work alone rather than a span hours long.
 */
const PAUSE_MAX = 30

/** A done session whose time the stopwatch measured, at the time it was really worked. */
export interface MeasuredSitting {
  uid: string
  calendar: string
  /** When the stopwatch first started, wall-clock ms */
  start: number
  /** `start` with the minutes worked and the paused ones that were not a break */
  end: number
  /** Minutes worked */
  actual: number
  /** Minutes the stopwatch stood paused, up to `PAUSE_MAX`; 0 when the pause was a break */
  paused: number
  /** Minutes the session was planned with */
  planned: number
  unfinished: boolean
  /** The real start falls in a study window of its study day */
  inside: boolean
}

/** The sessions the stopwatch measured, done and not skipped, in the order they were worked. */
export function measuredSittings(plan: Plan): MeasuredSitting[] {
  const byDay = windowsByDay(studyTimeOf(plan))
  return plan.events
    .flatMap((e): MeasuredSitting[] => {
      if (!isSession(e) || !e.done || e.skipped || !e.measured || !e.began || !e.actual) return []
      const start = parseLocal(e.began)
      const paused = (e.paused ?? 0) <= PAUSE_MAX ? (e.paused ?? 0) : 0
      return [
        {
          uid: e.uid,
          calendar: e.calendar,
          start,
          end: start + (e.actual + paused) * MINUTE,
          actual: e.actual,
          paused,
          planned: Math.max(1, (parseLocal(e.end) - parseLocal(e.start)) / MINUTE),
          unfinished: Boolean(e.unfinished),
          inside: insideWindows(start, byDay),
        },
      ]
    })
    .toSorted((a, b) => a.start - b.start)
}

function insideWindows(t: number, byDay: ReadonlyMap<number, readonly WindowSpan[]>): boolean {
  const day = studyDayOf(t, byDay)
  const minutes = (t - day) / MINUTE
  return byDay.get(weekday(day))?.some((w) => minutes >= w.open && minutes < w.close) ?? false
}

const minutesOfDay = (t: number) => (t - startOfDay(t)) / MINUTE

/** Minutes after the midnight of the day a moment belongs to, a night's small hours counted after 24:00. */
export function nightMinutes(t: number): number {
  const minutes = minutesOfDay(t)
  return minutes < NIGHT_ENDS ? minutes + DAY_MINUTES : minutes
}

/** The nights an open study session from `from` on runs past midnight in, or starts in before `NIGHT_ENDS`. */
export function lateNights(plan: Plan, from: number): number {
  const nights = new Set<number>()
  for (const e of plan.events) {
    const [s, end] = [parseLocal(e.start), parseLocal(e.end)]
    if (!isSession(e) || e.done || s < from) continue
    const midnight = startOfDay(s) + DAY_MINUTES * MINUTE
    if (minutesOfDay(s) < NIGHT_ENDS) nights.add(startOfDay(s))
    else if (end > midnight) nights.add(midnight)
  }
  return nights.size
}

/** One of the day's hours as the measured sittings used it. */
export interface RealHours {
  from: string
  to: string
  /** Sittings started in it */
  sittings: number
}

/**
 * The hours the person really studies, from the measured sittings: each sitting on the half-hour grid (its start
 * down, its end up), joined with the next when less than an hour lies between, each stretch kept only with two
 * sittings or more, at most the three fullest, earliest first. Null below `MIN_LOGGED` sittings or without a stretch.
 */
export function realHours(sittings: readonly MeasuredSitting[]): RealHours[] | null {
  if (sittings.length < MIN_LOGGED) return null
  const spans = sittings
    .map((s) => {
      const at = nightMinutes(s.start)
      return {
        open: Math.floor(at / GRID) * GRID,
        close: Math.ceil((at + (s.end - s.start) / MINUTE) / GRID) * GRID,
      }
    })
    .toSorted((a, b) => a.open - b.open)
  const stretches: { open: number; close: number; count: number }[] = []
  for (const span of spans) {
    const last = stretches.at(-1)
    if (last && span.open - last.close < MERGE_GAP) {
      last.close = Math.max(last.close, span.close)
      last.count += 1
    } else stretches.push({ ...span, count: 1 })
  }
  const kept = stretches
    .filter((s) => s.count >= CLUSTER_MIN)
    .toSorted((a, b) => b.count - a.count || b.close - b.open - (a.close - a.open))
    .slice(0, WINDOWS_MAX)
    .toSorted((a, b) => a.open - b.open)
  if (!kept.length) return null
  return kept.map(({ open, close, count }) => {
    // A stretch wholly after midnight opens on the clock it shows; one longer than a day is cut to the grid's last step.
    const from = open % DAY_MINUTES
    const to = Math.min(close, open + DAY_MINUTES - GRID) - (open - from)
    return { from: clockOf(from), to: endClock(to), sittings: count }
  })
}

/** What Settings offers: where the measured sittings were really worked, as study windows, and what they cost. */
export interface StudyHoursOffer {
  /** Measured sittings */
  measured: number
  /** Of them, the ones that started outside the study windows */
  outside: number
  /** The study windows now */
  current: StudyWindow[]
  /** The plan keeps no study time: `current` is the plan's guess */
  guessed: boolean
  /** The real hours; null while too few sittings show any */
  hours: RealHours[] | null
  /** The real hours on each study day the plan has now; null when they are the windows already, or cannot be */
  proposal: StudyWindow[] | null
  /** Open sessions from now on that would start outside the proposal */
  openOutside: number
  /** Hours a week the windows hold now */
  weekBefore: number
  /** Hours a week the proposal holds */
  weekRoom: number
  /** The proposal reaches past midnight, before `NIGHT_ENDS` */
  night: boolean
}

const weekHours = (windows: readonly StudyWindow[]) =>
  windows.reduce((sum, w) => sum + (spanOf(w).close - spanOf(w).open) / 60, 0)

/** Where the person really studies compared with the study windows, and the windows that would match it. */
export function studyHoursOffer(plan: Plan, now: number): StudyHoursOffer {
  const sittings = measuredSittings(plan)
  const current = studyTimeOf(plan)
  const hours = realHours(sittings)
  const days = [...new Set(current.map((w) => w.day))]
  const proposed = hours && parseStudyTime(days.flatMap((day) => hours.map(({ from, to }) => ({ day, from, to }))))
  const proposal = proposed && !sameStudyTime(proposed, current) ? proposed : null
  const byDay = proposal ? windowsByDay(proposal) : null
  return {
    measured: sittings.length,
    outside: sittings.filter((s) => !s.inside).length,
    current,
    guessed: !plan.meta.studyTime?.length,
    hours,
    proposal,
    openOutside: byDay
      ? plan.events.filter(
          (e: PlanEvent) =>
            isSession(e) && !e.done && parseLocal(e.start) >= now && !insideWindows(parseLocal(e.start), byDay),
        ).length
      : 0,
    weekBefore: weekHours(current),
    weekRoom: proposal ? weekHours(proposal) : 0,
    night: proposal?.some((w) => spanOf(w).close > DAY_MINUTES || spanOf(w).open < NIGHT_ENDS) ?? false,
  }
}

/** Measured sittings before «Лучшие часы» say anything: the owner's ruling (D8). */
export const BEST_HOURS_AT = 60
/** Sittings a band's effect is shrunk with toward none, so a few lucky ones do not make a best hour. */
const PRIOR = 6
/** The least shrunk gap, as a ratio, that is worth naming. */
const GAP = 1.15
/** The 95 % two-sided z with Bonferroni over the three bands: 1 − 0.05 / 3 / 2. */
const Z_BONFERRONI = 2.394

export type BandId = 'morning' | 'day' | 'evening'
const BANDS: readonly BandId[] = ['morning', 'day', 'evening']

const bandOf = (start: number): BandId => {
  const minutes = minutesOfDay(start)
  if (minutes >= NIGHT_ENDS && minutes < 12 * 60) return 'morning'
  return minutes >= 12 * 60 && minutes < 18 * 60 ? 'day' : 'evening'
}

/** One part of the day as the measured sittings went in it. */
export interface Band {
  band: BandId
  sittings: number
  /** Real ÷ planned time, the course's own pace taken out and shrunk toward the usual; null without a sitting */
  ratio: number | null
  /** Minutes paused per hour worked; null without a sitting */
  pausedPerHour: number | null
  /** Share of sittings ended before their goal; null without a sitting */
  unfinished: number | null
}

/** «Лучшие часы»: only shown, never read by a placer. */
export interface BestHours {
  measured: number
  /** From `BEST_HOURS_AT` measured sittings on */
  settled: boolean
  bands: Band[]
  /** The band that goes best, once the difference is clear; null before that */
  best: { band: BandId; ratio: number; others: number } | null
}

const mean = (xs: readonly number[]) => xs.reduce((sum, x) => sum + x, 0) / xs.length
const variance = (xs: readonly number[]) => {
  const m = mean(xs)
  return xs.reduce((sum, x) => sum + (x - m) ** 2, 0) / (xs.length - 1)
}
const shrunk = (xs: readonly number[]) => (xs.length ? (mean(xs) * xs.length) / (xs.length + PRIOR) : 0)

/**
 * How each part of the day goes: the ratio of real to planned time on a log scale, each sitting's taken from its
 * course's mean so a slow course does not make its hour look slow, shrunk toward the usual with a prior of `PRIOR`
 * sittings; paused minutes an hour; the share left unfinished. A band is named only once settled, when its interval
 * against the others excludes no difference (Bonferroni over three) and the shrunk gap is at least ×`GAP`.
 */
export function bestHours(plan: Plan): BestHours {
  const sittings = measuredSittings(plan)
  const logs = sittings.map((s) => Math.log(s.actual / s.planned))
  const courseMean = new Map(
    [...new Set(sittings.map((s) => s.calendar))].map((c) => [
      c,
      mean(logs.filter((_, i) => sittings[i]?.calendar === c)),
    ]),
  )
  const centred = sittings.map((s, i) => ({
    band: bandOf(s.start),
    value: (logs[i] ?? 0) - (courseMean.get(s.calendar) ?? 0),
    sitting: s,
  }))
  const overall = logs.length ? mean(logs) : 0
  const settled = sittings.length >= BEST_HOURS_AT
  const bands = BANDS.map((band): Band => {
    const own = centred.filter((c) => c.band === band)
    const worked = own.reduce((sum, c) => sum + c.sitting.actual, 0)
    return {
      band,
      sittings: own.length,
      ratio: own.length ? Math.exp(overall + shrunk(own.map((c) => c.value))) : null,
      pausedPerHour: own.length ? own.reduce((sum, c) => sum + c.sitting.paused, 0) / (worked / 60) : null,
      unfinished: own.length ? own.filter((c) => c.sitting.unfinished).length / own.length : null,
    }
  })
  const clear = settled
    ? BANDS.flatMap((band) => {
        const own = centred.filter((c) => c.band === band).map((c) => c.value)
        const rest = centred.filter((c) => c.band !== band).map((c) => c.value)
        if (own.length < 2 || rest.length < 2) return []
        const high =
          mean(own) - mean(rest) + Z_BONFERRONI * Math.sqrt(variance(own) / own.length + variance(rest) / rest.length)
        const gap = Math.exp(shrunk(rest) - shrunk(own))
        return high < 0 && gap >= GAP
          ? [{ band, ratio: Math.exp(overall + shrunk(own)), others: Math.exp(overall + shrunk(rest)) }]
          : []
      })
    : []
  return {
    measured: sittings.length,
    settled,
    bands,
    best: clear.toSorted((a, b) => a.ratio - b.ratio).at(0) ?? null,
  }
}
