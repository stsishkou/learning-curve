import {
  blockedDays,
  countsToBudget,
  DAY,
  earlyEnd,
  hiddenCalendarIds,
  isSession,
  mondayOf,
  occurrences,
  parseLocal,
  startOfDay,
  weekBudget,
  weeklyHours,
  windowsByDay,
  ymd,
  weekday,
  type Plan,
  type PlanChange,
  type PlanEvent,
} from '../core'
import { pullStep } from './pull'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

/** What the time a session left free can take, offered once and never done by itself */
export type EarlyOffer =
  /** The next open session of today, which can start now */
  | { kind: 'next'; uid: string; title: string; start: string; freed: number }
  /** The next open session of a later day, as the change that takes it ahead */
  | { kind: 'ahead'; uid: string; title: string; change: Extract<PlanChange, { type: 'session.pull' }>; freed: number }
  /** Nothing today is left, and nothing ahead fits the day and the week */
  | { kind: 'rest'; freed: number }

const lengthOf = (e: PlanEvent) => parseLocal(e.end) - parseLocal(e.start)

/**
 * What to offer at `now`, Minsk wall-clock ms, for the session `uid` just done, in `plan` as stored: null unless it
 * ended early (`earlyEnd`). The next open session of today comes first; else the next of a later day, only when it
 * fits before what stands in the calendar, in a study window, the day limit and the week's budget, the hours the
 * early end freed taken out; else the rest of the day is the person's.
 */
export function earlyOffer(plan: Plan, uid: string, now: number): EarlyOffer | null {
  const done = plan.events.find((e) => e.uid === uid)
  const realEnd = done ? earlyEnd(done) : null
  if (!done || realEnd === null) return null
  const freed = Math.round((parseLocal(done.end) - realEnd) / MINUTE)
  const today = startOfDay(now)
  const parked = hiddenCalendarIds(plan)
  const open = plan.events
    .filter((e) => isSession(e) && !e.done && !parked.has(e.calendar))
    .toSorted((a, b) => a.start.localeCompare(b.start))
  const next = open.find((e) => startOfDay(parseLocal(e.start)) === today && parseLocal(e.end) > now)
  if (next) return { kind: 'next', uid: next.uid, title: next.title, start: next.start, freed }

  const windows = windowsByDay(plan.meta.studyTime ?? []).get(weekday(today)) ?? []
  const stands = occurrences(plan, now, today + DAY, new Set()).filter((o) => o.s < today + DAY && o.e > now)
  const dayHours =
    occurrences(plan, today, today + DAY, new Set())
      .filter((o) => countsToBudget(o) && startOfDay(o.s) === today)
      .reduce((sum, o) => sum + (o.e - o.s) / HOUR, 0) -
    freed / 60
  const monday = mondayOf(today)
  const weekKey = ymd(monday)
  const weekHours = (weeklyHours(plan)[weekKey] ?? 0) - freed / 60

  for (const e of open) {
    if (startOfDay(parseLocal(e.start)) <= today) continue
    const change = pullStep(plan, e.uid, now)
    if (!change) continue
    const [s, end] = [parseLocal(change.start), parseLocal(change.end)]
    const length = lengthOf(e) / HOUR
    const clock = (s - today) / MINUTE
    const inWindow = windows.length === 0 || windows.some((w) => clock >= w.open && (end - today) / MINUTE <= w.close)
    const clear = !stands.some((o) => o.s < end && o.e > s && o.uid !== uid)
    const sameWeek = mondayOf(parseLocal(e.start)) === monday
    const withinDay = !plan.meta.dayLimit || dayHours + length <= plan.meta.dayLimit
    const withinWeek = weekHours + (sameWeek ? 0 : length) <= weekBudget(plan, monday)
    const unblocked = !blockedDays(plan, e.calendar).has(ymd(today))
    if (inWindow && clear && withinDay && withinWeek && unblocked) {
      return { kind: 'ahead', uid: e.uid, title: e.title, change, freed }
    }
    return { kind: 'rest', freed }
  }
  return { kind: 'rest', freed }
}
