import { fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { addDays, DAY, deadlineOf, mondayOf, parseLocal, ymd, type Plan, type PlanChange } from '@lc/plan-domain'
import {
  calendarLanes,
  parseLevers,
  type LeftOut,
  type WhatIfLever,
  type WhatIfReport,
  type WhatIfSide,
} from '@lc/plan-domain/insights'

/** What the host answers for a scenario worked out over the plan as it is; nothing is stored by it */
export interface WhatIfExplored {
  report: WhatIfReport
  left: readonly LeftOut[]
  changes: readonly PlanChange[]
  /** The plan the levers give, for the chart */
  after: Plan
  /** The revision it was worked out on: Keep is made over it */
  over: string
}

/** The host's way to work a scenario out and to keep one, both over its own server */
export interface WhatIfSource {
  /** Rejects with the reason */
  explore: (levers: WhatIfLever[]) => Promise<WhatIfExplored>
  /** Stores the scenario as one step named `name`, over the revision it was worked out on; rejects with the reason */
  keep: (levers: WhatIfLever[], name: string, over: string) => Promise<void>
}

const KEY = 'learning-curve:what-if'

/** The levers a tab kept from before a reload; none when nothing valid was kept. */
export function savedLevers(): WhatIfLever[] | null {
  try {
    const text = sessionStorage.getItem(KEY)
    return text === null ? null : parseLevers(JSON.parse(text))
  } catch {
    return null
  }
}

/** Keeps the levers in this tab only; null forgets them. Never the server (WIF-session). */
export function saveLevers(levers: readonly WhatIfLever[] | null): void {
  try {
    if (levers === null || levers.length === 0) sessionStorage.removeItem(KEY)
    else sessionStorage.setItem(KEY, JSON.stringify(levers))
  } catch {
    // A tab that refuses storage simply does not keep the levers.
  }
}

/** The courses a lever can be about: those with work still ahead. */
export function openCourses(plan: Plan, now: number | null): { id: string; name: string }[] {
  return calendarLanes(plan, now, new Set())
    .filter((lane) => lane.openFrom !== null)
    .map((lane) => ({ id: lane.calendar.id, name: lane.calendar.name }))
}

/** A new lever of a kind, filled with something a person can read and change. */
export function newLever(kind: WhatIfLever['kind'], plan: Plan, now: number): WhatIfLever {
  const today = ymd(now)
  const monday = ymd(mondayOf(now) + 7 * DAY)
  const [first] = openCourses(plan, now)
  const course = first?.id ?? ''
  switch (kind) {
    case 'hours':
      // The lever only takes hours away (more of them moves nothing), so the least it can say is a step under now.
      return { kind, perWeek: Math.max(0.5, plan.meta.weeklyBudgetHours - 2) }
    case 'off':
      return { kind, from: monday, to: addDays(monday, 13) }
    case 'lighter':
      return { kind, from: monday, to: addDays(monday, 27), share: 0.5 }
    case 'aside':
      return { kind, calendar: course }
    case 'deadline': {
      const due = deadlineOf(plan, course)
      return { kind, calendar: course, day: addDays(due ?? today, 14) }
    }
    case 'queue':
      return { kind }
    default:
      return kind satisfies never
  }
}

const day = (value: string) => fmtShort(parseLocal(`${value}T00:00`))
const courseName = (plan: Plan, id: string) => plan.calendars.find((c) => c.id === id)?.name ?? id

/** One lever in a few words, for its remove button and for the step's name. */
export function leverText(lever: WhatIfLever, plan: Plan): string {
  switch (lever.kind) {
    case 'hours':
      return m.whatif_name_hours({ hours: fmtHours(lever.perWeek) })
    case 'off':
      return m.whatif_name_off({ from: day(lever.from), to: day(lever.to) })
    case 'lighter':
      return m.whatif_name_lighter({ percent: Math.round(lever.share * 100), from: day(lever.from), to: day(lever.to) })
    case 'aside':
      return m.whatif_name_aside({ name: courseName(plan, lever.calendar) })
    case 'deadline':
      return m.whatif_name_deadline({ name: courseName(plan, lever.calendar), date: day(lever.day) })
    case 'queue':
      return m.whatif_name_queue()
    default:
      return lever satisfies never
  }
}

/** The levers of a scenario in one line. */
export const leversText = (levers: readonly WhatIfLever[], plan: Plan): string =>
  levers.map((lever) => leverText(lever, plan)).join(', ')

/** The name the kept step gets: "What if: 8 h a week, time off 1 Feb–14 Feb". */
export const scenarioName = (levers: readonly WhatIfLever[], plan: Plan): string =>
  m.whatif_name({ changes: leversText(levers, plan) })

/** The text for a lever that could not be made, in the words of its reason. */
export function leftText(left: LeftOut, levers: readonly WhatIfLever[], plan: Plan): string {
  const lever = levers[left.index]
  const reasons = {
    'more-hours': m.whatif_left_more_hours(),
    'in-the-past': m.whatif_left_in_the_past(),
    'unknown-course': m.whatif_left_unknown_course(),
    'no-change': m.whatif_left_no_change(),
    exam: m.whatif_left_exam(),
    'already-aside': m.whatif_left_already_aside(),
  } satisfies Record<LeftOut['reason'], string>
  return m.whatif_left({ change: lever ? leverText(lever, plan) : '', reason: reasons[left.reason] })
}

/** The days a finish moves, in words. */
export const shiftText = (days: number) =>
  days === 0
    ? m.whatif_shift_same()
    : days > 0
      ? m.whatif_shift_later({ count: days })
      : m.whatif_shift_earlier({ count: -days })

/** Where a finish stands against its date; null without one. */
export const standingText = (side: WhatIfSide) =>
  side.spare === null ? null : side.spare >= 0 ? m.whatif_before_date() : m.whatif_after_date({ count: -side.spare })
