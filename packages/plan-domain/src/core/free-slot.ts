import { blockedDays } from './blocked-days'
import type { BusyBlock } from './busy'
import { DAY, HOUR, mondayOf, startOfDay, weekday, ymd } from './dates'
import { occurrences } from './occurrences'
import { clockMinutes } from './study-window'
import type { Plan } from './types'
import { weeklyHours } from './weekly-hours'

const STEP = HOUR / 2
const NO_CALENDARS: ReadonlySet<string> = new Set()

export interface FreeSlotOptions {
  /** Nothing earlier than this moment is offered, Minsk wall-clock ms */
  from: number
  /** Length of the slot in ms */
  length: number
  /** The hour of the day to try first on every day, e.g. the one the event has now */
  preferHour?: number
  /**
   * The event being moved: its own time does not block it, its hours are not counted twice, and one that has not
   * started is looked for after its start, so the offer is never where it stands or earlier
   */
  except?: { uid: string; s: number; e: number; study: boolean }
  /** Busy time of the person's own calendar */
  busy?: BusyBlock[]
  /**
   * The hours a slot may take, as hours of the day. Left out: the hours the plan keeps for study on that weekday,
   * or 8 to 21 for a plan that names no study time
   */
  dayStart?: number
  dayEnd?: number
  /** How many days ahead to look; four weeks when left out */
  days?: number
}

export interface FreeSlot {
  s: number
  e: number
}

export interface FreeSlots {
  /** The first free slot in a week the session fits into without passing the budget */
  inside: FreeSlot | null
  /** A free slot in an earlier week than `inside`, where the session takes the week to `weekHours`, over the budget */
  sooner: (FreeSlot & { weekHours: number }) | null
}

/**
 * The first slots of the given length that are free: on a study day (a weekday the plan's study time names; Monday
 * to Friday for a plan that names none) that is not a day off, clear of every busy event (repeats included) and of
 * the person's own calendar. Each day is tried at the preferred hour first,
 * then at the times nearest to it in half-hour steps; without one, from morning to evening.
 */
export function freeSlots(plan: Plan, options: FreeSlotOptions): FreeSlots {
  const { from, length, except, busy = [], days = 28 } = options
  const windows = plan.meta.studyTime
  const planned = weeklyHours(plan)
  const after = except ? Math.max(from, except.s + 1) : from
  const first = Math.ceil(after / STEP) * STEP
  const preferred = options.preferHour
  let sooner: FreeSlots['sooner'] = null
  const blocked = blockedDays(plan)
  for (let day = startOfDay(after); day < startOfDay(after) + days * DAY; day += DAY) {
    const window = windows?.find((w) => w.day === weekday(day))
    if (windows ? !window : weekday(day) % 6 === 0) continue
    if (blocked.has(ymd(day))) continue
    const dayStart = options.dayStart ?? (window ? clockMinutes(window.from) / 60 : 8)
    const dayEnd = options.dayEnd ?? (window ? clockMinutes(window.to) / 60 : 21)
    const week = mondayOf(day)
    const before = planned[ymd(week)] ?? 0
    const own = except?.study && mondayOf(except.s) === week ? (except.e - except.s) / HOUR : 0
    const weekHours = before - own + length / HOUR
    // A week over the budget still takes what adds nothing to it: a session moved inside its own week.
    const fits = weekHours <= Math.max(plan.meta.weeklyBudgetHours, before)
    if (!fits && sooner) continue
    const taken = [
      ...occurrences(plan, day, day + DAY, NO_CALENDARS).filter(
        (o) => !o.allDay && o.availability !== 'free' && o.uid !== except?.uid,
      ),
      ...busy.filter((b) => !b.allDay),
    ]
    const starts = Array.from(
      { length: Math.max(0, ((dayEnd - dayStart) * HOUR - length) / STEP + 1) },
      (_, i) => day + dayStart * HOUR + i * STEP,
    )
    if (preferred !== undefined) {
      const at = day + preferred * HOUR
      starts.sort((a, b) => Math.abs(a - at) - Math.abs(b - at) || a - b)
    }
    const s = starts.find((start) => start >= first && !taken.some((t) => t.s < start + length && start < t.e))
    if (s === undefined) continue
    if (fits) {
      return { inside: { s, e: s + length }, sooner: sooner && mondayOf(sooner.s) < week ? sooner : null }
    }
    sooner = { s, e: s + length, weekHours }
  }
  return { inside: null, sooner }
}

/** The first free slot inside the weekly budget: `freeSlots(…).inside`. */
export function nextFreeSlot(plan: Plan, options: FreeSlotOptions): FreeSlot | null {
  return freeSlots(plan, options).inside
}
