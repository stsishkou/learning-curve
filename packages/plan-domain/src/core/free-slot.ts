import { blockedDays } from './blocked-days'
import type { BusyBlock } from './busy'
import { DAY, HOUR, mondayOf, startOfDay, weekday, ymd } from './dates'
import { occurrences } from './occurrences'
import { studyHoursOn } from './rules'
import { studyDayOf, windowsByDay } from './study-window'
import type { Plan } from './types'
import { weeklyHours } from './weekly-hours'

const STEP = HOUR / 2
const MINUTE = HOUR / 60
const NO_CALENDARS: ReadonlySet<string> = new Set()
/** The hours a weekday offers in a plan that names no study time, as minutes of the day */
const WORK_HOURS = [{ open: 8 * 60, close: 21 * 60 }]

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

/** The first free slot of one study day, and what it does to the week. */
export interface DaySlot extends FreeSlot {
  /** Study hours of the slot's week with the slot in it */
  weekHours: number
  /** The week stays inside the weekly budget, or gains nothing from the slot */
  fits: boolean
}

/**
 * The first free slot of each day, day by day: on a study day (a weekday the plan's study time names; Monday to Friday
 * from 8 to 21 for a plan that names none) that is not a day off, inside one of that day's study windows (one that
 * runs past midnight included), clear of every busy event (repeats included) and of the person's own calendar. A day
 * the slot would take past the plan's day limit offers none. Each day is tried at the preferred hour first, then at
 * the times nearest to it in half-hour steps; without one, from morning to evening.
 */
export function* daySlots(plan: Plan, options: FreeSlotOptions): Generator<DaySlot> {
  const { from, length, except, busy = [], days = 28 } = options
  const windows = plan.meta.studyTime ? windowsByDay(plan.meta.studyTime) : null
  const byDay = windows ?? new Map()
  const planned = weeklyHours(plan)
  const limit = plan.meta.dayLimit
  // An event that is not study, such as a personal one, counts toward neither the budget nor the day limit.
  const adds = except && !except.study ? 0 : length / HOUR
  const ownIn = (span: (t: number) => number, at: number) =>
    except?.study && span(except.s) === at ? (except.e - except.s) / HOUR : 0
  const after = except ? Math.max(from, except.s + 1) : from
  const first = Math.ceil(after / STEP) * STEP
  const preferred = options.preferHour
  const blocked = blockedDays(plan)
  for (let day = startOfDay(after); day < startOfDay(after) + days * DAY; day += DAY) {
    const spans = windows ? windows.get(weekday(day)) : weekday(day) % 6 === 0 ? undefined : WORK_HOURS
    if (!spans) continue
    if (blocked.has(ymd(day))) continue
    if (limit && adds) {
      const studied = studyHoursOn(plan, ymd(day))
      // As with the budget, a day already past the limit still takes a session moved inside it.
      const hours = studied - ownIn((t) => studyDayOf(t, byDay), day) + adds
      if (hours > Math.max(limit, studied)) continue
    }
    const week = mondayOf(day)
    const before = planned[ymd(week)] ?? 0
    const weekHours = before - ownIn(mondayOf, week) + adds
    // A week over the budget still takes what adds nothing to it: a session moved inside its own week.
    const fits = weekHours <= Math.max(plan.meta.weeklyBudgetHours, before)
    // A window past midnight reaches into the next day: what is busy there takes its slots too.
    const reach = Math.max(...spans.map((w) => w.close)) * MINUTE
    const taken = [
      ...occurrences(plan, day, day + Math.max(DAY, reach), NO_CALENDARS).filter(
        (o) => !o.allDay && o.availability !== 'free' && o.uid !== except?.uid,
      ),
      ...busy.filter((b) => !b.allDay),
    ]
    const starts = spans.flatMap(({ open, close }) =>
      Array.from(
        { length: Math.max(0, ((close - open) * MINUTE - length) / STEP + 1) },
        (_, i) => day + open * MINUTE + i * STEP,
      ),
    )
    if (preferred !== undefined) {
      const at = day + preferred * HOUR
      starts.sort((a, b) => Math.abs(a - at) - Math.abs(b - at) || a - b)
    }
    const s = starts.find((start) => start >= first && !taken.some((t) => t.s < start + length && start < t.e))
    if (s !== undefined) yield { s, e: s + length, weekHours, fits }
  }
}

/** The first slot of `daySlots` inside the weekly budget, and the first one in an earlier week that passes it. */
export function freeSlots(plan: Plan, options: FreeSlotOptions): FreeSlots {
  let sooner: FreeSlots['sooner'] = null
  for (const { fits, ...slot } of daySlots(plan, options)) {
    if (fits) {
      return {
        inside: { s: slot.s, e: slot.e },
        sooner: sooner && mondayOf(sooner.s) < mondayOf(slot.s) ? sooner : null,
      }
    }
    sooner ??= slot
  }
  return { inside: null, sooner }
}

/** The first free slot inside the weekly budget: `freeSlots(…).inside`. */
export function nextFreeSlot(plan: Plan, options: FreeSlotOptions): FreeSlot | null {
  return freeSlots(plan, options).inside
}
