import { blockedDays } from './blocked-days'
import type { PlanChange } from './changes'
import { DAY, startOfDay, toLocalString, ymd } from './dates'
import { isRoutine } from './kinds'
import { occurrences, type Occurrence } from './occurrences'
import type { Plan } from './types'

const NO_CALENDARS: ReadonlySet<string> = new Set()

/**
 * The occurrences of routines in [from, to), the ones on a day without study left out (RTN-time-away): time away
 * covers a routine as it covers a session, so a day set apart is a day the routine is not expected.
 */
export function routineOccurrences(plan: Plan, from: number, to: number): Occurrence[] {
  const routines = { ...plan, events: plan.events.filter(isRoutine) }
  if (!routines.events.length) return []
  const blocked = blockedDays(plan)
  return occurrences(routines, from, to, NO_CALENDARS).filter((o) => !o.allDay && !blocked.has(ymd(startOfDay(o.s))))
}

/** One routine's week: the series' own uid, what it is called, and how many of its occurrences are done */
export interface RoutineWeek {
  uid: string
  title: string
  counts: boolean
  /** Occurrences of the week that were expected (not on a day away) */
  planned: number
  done: number
  /** The first occurrence not done: the one a press of «Done» marks */
  next: Occurrence | null
}

/**
 * The routines of the week from `monday` (wall-clock ms), by series: a plain count and nothing else (RTN-count).
 * An occurrence moved or marked alone is a dated event that remembers its series, and counts with it.
 */
export function routinesWeek(plan: Plan, monday: number): RoutineWeek[] {
  const weeks = new Map<string, RoutineWeek>()
  const series = new Map(plan.events.filter((e) => isRoutine(e) && e.rrule).map((e) => [e.uid, e]))
  for (const o of routineOccurrences(plan, monday, monday + 7 * DAY)) {
    const key = o.series ?? o.uid
    const root = series.get(key) ?? o
    const week = weeks.get(key) ?? {
      uid: key,
      title: root.title,
      counts: root.counts === true,
      planned: 0,
      done: 0,
      next: null,
    }
    week.planned += 1
    if (o.done) week.done += 1
    else week.next ??= o
    weeks.set(key, week)
  }
  return [...weeks.values()].toSorted((a, b) => a.title.localeCompare(b.title))
}

/** Marks an occurrence done, or takes the mark back: a repeat leaves its series on its day to carry the mark. */
export function markRoutine(o: Occurrence, done: boolean): PlanChange {
  if (!o.rrule) return { type: 'event.patch', uid: o.uid, patch: { done } }
  return {
    type: 'event.detach',
    uid: o.uid,
    day: ymd(startOfDay(o.s)),
    start: toLocalString(o.s),
    end: toLocalString(o.e),
    fields: { done },
  }
}
