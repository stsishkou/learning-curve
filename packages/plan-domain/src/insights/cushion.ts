import type { BusyBlock } from '../core/busy'
import { DAY, parseLocal, startOfDay, toLocalString } from '../core/dates'
import { examOf } from '../core/deadlines'
import { aimOf } from '../core/exam'
import { freeSlots } from '../core/free-slot'
import { isSession } from '../core/progress'
import type { Plan, PlanEvent } from '../core/types'
import { finishOf, gapTo } from './schedule'

/** The most places counted: past them the number tells nothing more */
export const CUSHION_MOST = 6

/** How much a course can lose before its deadline goes. Days are `YYYY-MM-DD`. */
export interface Cushion {
  calendar: string
  deadline: string
  /** Set when `deadline` is the day an exam's material must end before */
  exam?: true
  /** The day of its last session */
  finish: string
  /** Days from the finish to the last day the deadline allows; below 0 the plan is late already */
  days: number
  /** How many more sessions of its usual length fit before the deadline, up to `CUSHION_MOST` */
  places: number
  /** With no place left: one is free if the week goes over its budget */
  overBudget: boolean
}

/**
 * The cushion of a course with a deadline and sessions still open; null for any other, and once the deadline has come.
 * The places are looked for as any placer looks: in the study time, off the days set apart, clear of the plan and of
 * `busy`, within the day limit and the week's budget.
 */
export function courseCushion(plan: Plan, now: number, calendar: string, busy: BusyBlock[] = []): Cushion | null {
  const deadline = aimOf(plan, calendar)
  const sessions = plan.events
    .filter((e) => isSession(e) && e.calendar === calendar)
    .toSorted((a, b) => a.start.localeCompare(b.start))
  const finish = finishOf(sessions)
  const open = sessions.filter((e) => !e.done)
  const usual = open
    .map((e) => ({ e, length: parseLocal(e.end) - parseLocal(e.start) }))
    .toSorted((a, b) => a.length - b.length)
    .at(Math.floor(open.length / 2))
  if (deadline === null || finish === null || !usual) return null
  const end = parseLocal(`${deadline}T00:00`)
  if (end <= now) return null
  const options = {
    from: now,
    length: usual.length,
    calendar,
    busy,
    days: Math.ceil((end - startOfDay(now)) / DAY),
  }
  const added: PlanEvent[] = []
  let overBudget = false
  while (added.length < CUSHION_MOST) {
    const { inside, sooner } = freeSlots({ ...plan, events: [...plan.events, ...added] }, options)
    if (!inside || inside.e > end) {
      overBudget = added.length === 0 && sooner !== null && sooner.e <= end
      break
    }
    const { e } = usual
    added.push({
      ...e,
      uid: `${e.uid}-place-${added.length}`,
      start: toLocalString(inside.s),
      end: toLocalString(inside.e),
    })
  }
  const days = gapTo({ kind: 'deadline', day: deadline }, finish)
  return {
    calendar,
    deadline,
    ...(examOf(plan, calendar) ? { exam: true as const } : {}),
    finish,
    days,
    places: added.length,
    overBudget,
  }
}
