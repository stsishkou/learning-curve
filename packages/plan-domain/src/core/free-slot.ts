import { blockedDays } from './blocked-days'
import type { BusyBlock } from './busy'
import { DAY, HOUR, mondayOf, startOfDay, weekday, ymd } from './dates'
import { occurrences } from './occurrences'
import { studyHoursOn } from './rules'
import { studyDayOf, windowsByDay } from './study-window'
import type { Plan } from './types'
import { weekBudget, weeklyHours } from './weekly-hours'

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
  /** The calendar the slot is for: the days that calendar alone is paused on are skipped too */
  calendar?: string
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

/** A slot with the hours this move adds past its week's budget, 0 when it keeps the week within it */
export interface NearestSlot extends FreeSlot {
  over: number
  /** The hours a session longer than the day limit takes its day past it, on a day with no other study; else 0 */
  overDay: number
}

/** How many days ahead a free slot is looked for, unless asked for another span */
export const FREE_SLOT_DAYS = 28

/**
 * The first slots of the given length that are free: on a study day (a weekday the plan's study time names; Monday
 * to Friday from 8 to 21 for a plan that names none) that is not a day off, inside one of that day's study windows
 * (one that runs past midnight included),
 * clear of every busy event (repeats included) and of the person's own calendar, and, for study, on a day the session
 * keeps within the plan's day limit. Each day is tried at the preferred hour first, then at the times nearest to it in
 * half-hour steps; without one, from morning to evening.
 */
export function freeSlots(plan: Plan, options: FreeSlotOptions): FreeSlots {
  return search(plan, options, false)
}

/** `freeSlots`; with `alone`, a study day past the limit is taken when the session is the day's only study. */
function search(plan: Plan, options: FreeSlotOptions, alone: boolean): FreeSlots {
  const { from, length, except, busy = [], days = FREE_SLOT_DAYS } = options
  const windows = plan.meta.studyTime ? windowsByDay(plan.meta.studyTime) : null
  const byDay = windowsByDay(plan.meta.studyTime ?? [])
  const limit = except?.study === false ? undefined : plan.meta.dayLimit
  const planned = weeklyHours(plan)
  const after = except ? Math.max(from, except.s + 1) : from
  const first = Math.ceil(after / STEP) * STEP
  const preferred = options.preferHour
  let sooner: FreeSlots['sooner'] = null
  const blocked = blockedDays(plan, options.calendar)
  for (let day = startOfDay(after); day < startOfDay(after) + days * DAY; day += DAY) {
    const spans = windows ? windows.get(weekday(day)) : weekday(day) % 6 === 0 ? undefined : WORK_HOURS
    if (!spans) continue
    if (blocked.has(ymd(day))) continue
    if (limit !== undefined) {
      // A session moved inside its own study day adds nothing to it.
      const mine = except && studyDayOf(except.s, byDay) === day ? (except.e - except.s) / HOUR : 0
      const others = studyHoursOn(plan, ymd(day)) - mine
      if (alone ? others > 0 : others + length / HOUR > limit) continue
    }
    const week = mondayOf(day)
    const before = planned[ymd(week)] ?? 0
    const own = except?.study && mondayOf(except.s) === week ? (except.e - except.s) / HOUR : 0
    const weekHours = before - own + length / HOUR
    // A week over the budget still takes what adds nothing to it: a session moved inside its own week.
    const fits = weekHours <= Math.max(weekBudget(plan, week), before)
    if (!fits && sooner) continue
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
    if (s === undefined) continue
    if (fits) {
      return { inside: { s, e: s + length }, sooner: sooner && mondayOf(sooner.s) < week ? sooner : null }
    }
    sooner = { s, e: s + length, weekHours }
  }
  return { inside: null, sooner }
}

/**
 * The nearest free slot, whatever it does to the week's budget: the sooner one over it when there is one, else the
 * first inside it; with the hours this move adds past the budget, never more than its own length. A study session
 * longer than the day limit fits no day within it: it takes the nearest day with no other study, past the limit.
 */
export function nearestFreeSlot(plan: Plan, options: FreeSlotOptions): NearestSlot | null {
  const hours = options.length / HOUR
  const limit = options.except?.study === false ? undefined : plan.meta.dayLimit
  const longer = limit !== undefined && hours > limit
  const { inside, sooner } = search(plan, options, longer)
  const overDay = longer ? hours - limit : 0
  if (sooner) {
    const { s, e, weekHours } = sooner
    const week = mondayOf(s)
    const budget = weekBudget(plan, week)
    const before = weeklyHours(plan)[ymd(week)] ?? 0
    const added = Math.max(0, weekHours - budget) - Math.max(0, before - budget)
    return { s, e, over: Math.min(hours, Math.max(0, added)), overDay }
  }
  return inside && { ...inside, over: 0, overDay }
}

/** The first free slot inside the weekly budget: `freeSlots(…).inside`. */
export function nextFreeSlot(plan: Plan, options: FreeSlotOptions): FreeSlot | null {
  return freeSlots(plan, options).inside
}
