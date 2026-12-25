import { DAY, parseLocal, weekday, ymd } from './dates'
import { daysOffFor } from './days'
import { changedFields, type PlanDiff } from './diff'
import { countsToBudget, durationHours, occurrences, overlapping } from './occurrences'
import { isSession } from './progress'
import { studyDayOf, windowsByDay } from './study-window'
import type { Plan, PlanEvent } from './types'

/**
 * A rule of the plan that a change breaks. The guide states the rules for a model; these are the ones a program can
 * check. They warn and do not refuse: the person may want a session on a Saturday.
 */
export type RuleWarning =
  /** `day` is the study day the session is of, `YYYY-MM-DD` */
  | { rule: 'holiday' | 'weekend'; event: PlanEvent; day: string }
  | { rule: 'overlap'; event: PlanEvent; other: PlanEvent }
  | { rule: 'deadline'; event: PlanEvent; deadline: PlanEvent }
  | { rule: 'done'; event: PlanEvent; removed: boolean }
  /** The event's day holds more study than the plan's day limit */
  | { rule: 'day'; event: PlanEvent; day: string; hours: number; limit: number }

/**
 * The study day of a moment in `plan`, as wall-clock ms of its midnight: the day it falls on, or the evening before
 * when it falls after midnight inside a study window of the plan that opened then.
 */
const studyDays = (plan: Plan) => {
  const byDay = windowsByDay(plan.meta.studyTime ?? [])
  return (t: number) => studyDayOf(t, byDay)
}
const sameSlot = (a: PlanEvent, b: PlanEvent) => a.start === b.start && a.end === b.end && a.calendar === b.calendar
const NO_CALENDARS: ReadonlySet<string> = new Set()

/**
 * Hours of study on a day, `YYYY-MM-DD`, counted as the weekly budget counts them. A session counts whole toward the
 * study day it starts in, however far past midnight it runs.
 */
export function studyHoursOn(plan: Plan, day: string): number {
  const start = parseLocal(`${day}T00:00`)
  const studyDay = studyDays(plan)
  return occurrences(plan, start, start + 2 * DAY, NO_CALENDARS)
    .filter((o) => countsToBudget(o) && studyDay(o.s) === start)
    .reduce((sum, o) => sum + durationHours(o), 0)
}

const anyPause = (plan: Plan) => plan.calendars.some((c) => c.pauses?.length)

/**
 * The rules `diff` breaks in `after`, the plan it led to. Only what the change touched is checked; with `from`,
 * the plan it started from, that includes the open sessions left on a day the change set apart.
 */
export function ruleWarnings(after: Plan, diff: PlanDiff, from?: Plan): RuleWarning[] {
  const holidays = new Set(after.meta.holidays)
  const paused = (e: PlanEvent, day: string) => daysOffFor(after, e.calendar).includes(day)
  const deadlines = after.events.filter((e) => e.kind === 'milestone')
  const previous = new Map(diff.changed.map((c) => [c.after.uid, c.before]))
  const warnings: RuleWarning[] = []
  const pairs = new Set<string>()
  const limit = after.meta.dayLimit
  const longDays = new Set<string>()
  const studyDay = studyDays(after)
  const dayOf = (e: PlanEvent) => ymd(studyDay(parseLocal(e.start)))
  const onWeekend = (e: PlanEvent) => weekday(studyDay(parseLocal(e.start))) % 6 === 0

  for (const event of [...diff.added, ...diff.changed.map((c) => c.after)]) {
    const was = previous.get(event.uid)
    // A rename leaves the slot as it was: whatever it broke there is not news.
    if (!isSession(event) || (was && sameSlot(was, event))) continue
    const day = dayOf(event)
    if (holidays.has(day) || paused(event, day)) warnings.push({ rule: 'holiday', event, day })
    if (onWeekend(event) && !(was && onWeekend(was))) warnings.push({ rule: 'weekend', event, day })
    for (const other of overlapping(after, { s: parseLocal(event.start), e: parseLocal(event.end) }, event.uid)) {
      const pair = [event.uid, other.uid].toSorted().join(' ')
      if (pairs.has(pair)) continue
      pairs.add(pair)
      warnings.push({ rule: 'overlap', event, other })
    }
    const deadline = deadlines.find((d) => d.calendar === event.calendar && event.end > d.start)
    if (deadline) warnings.push({ rule: 'deadline', event, deadline })
    if (limit && !longDays.has(day)) {
      const hours = studyHoursOn(after, day)
      if (hours > limit) {
        longDays.add(day)
        warnings.push({ rule: 'day', event, day, hours, limit })
      }
    }
  }

  for (const { before, after: event } of diff.changed) {
    // Logging how long a finished session took, and whether it met its goal, is what finishing it asks for, not a
    // change to it.
    const timeLogged =
      event.done === true && changedFields(before, event).every((field) => field === 'actual' || field === 'unfinished')
    if (before.done && !timeLogged) warnings.push({ rule: 'done', event, removed: false })
  }
  for (const event of diff.removed) if (event.done) warnings.push({ rule: 'done', event, removed: true })
  // Pauses are drawn afresh each time, so a plan with any is checked: the days off before are left out below.
  if (from && (from.meta.days !== after.meta.days || anyPause(from) || anyPause(after))) {
    const wasOff = new Set(from.meta.holidays)
    const touched = new Set([...diff.added, ...diff.changed.map((c) => c.after)].map((e) => e.uid))
    for (const event of after.events) {
      if (!isSession(event) || event.done || event.rrule || touched.has(event.uid)) continue
      const day = dayOf(event)
      const off = holidays.has(day) || paused(event, day)
      if (off && !wasOff.has(day) && !daysOffFor(from, event.calendar).includes(day)) {
        warnings.push({ rule: 'holiday', event, day })
      }
    }
  }
  return warnings
}

/** A warning in words a model or a log can act on. The interface words them in the person's language itself. */
export function warningText(warning: RuleWarning): string {
  const { title, uid } = warning.event
  const named = `"${title}" (${uid})`
  switch (warning.rule) {
    case 'holiday':
      return `${named} falls on ${warning.day}, a holiday`
    case 'weekend':
      return `${named} falls on a weekend, ${warning.day}`
    case 'overlap':
      return `${named} shares its time with "${warning.other.title}" (${warning.other.uid})`
    case 'deadline':
      return `${named} ends after the deadline of its course, ${warning.deadline.start.slice(0, 10)}`
    case 'done':
      return `${named} is already done and the update ${warning.removed ? 'removes' : 'changes'} it`
    case 'day':
      return `${named} makes ${warning.day} a day of ${warning.hours} h of study, past the limit of ${warning.limit} h`
    default:
      return warning satisfies never
  }
}
