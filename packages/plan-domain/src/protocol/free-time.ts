import type { BusyBlock } from '../core/busy'
import { PlanChangeError, type PlanChange } from '../core/changes'
import { DAY as DAY_MS, HOUR, parseLocal, startOfDay, toLocalString, ymd } from '../core/dates'
import { daySlots, type DaySlot, type FreeSlotOptions } from '../core/free-slot'
import { DAY, MOMENT, MOVES_UPDATE, count, hours, list, nullable, object, type Schema } from '../core/json-schema'
import { isStudy } from '../core/kinds'
import type { Plan } from '../core/types'

const MINUTE = HOUR / 60
/** Days looked at when a query names none: four weeks, as the planner's Move looks */
export const FREE_TIME_DAYS = 28
/** Offers inside the budget when a query names no count */
export const FREE_TIME_COUNT = 5

export interface FreeTimeQuery {
  /** Minutes the time must hold; the event's own length when `uid` names one and this is left out */
  minutes?: number | undefined
  /** The event to find a new time for: its own time does not block it, and each offer is the update that moves it */
  uid?: string | undefined
  /** The first day to look on, YYYY-MM-DD; nothing earlier than now is offered */
  from?: string | undefined
  /** How many days to look at */
  days?: number | undefined
  /** At most this many offers inside the budget */
  count?: number | undefined
  /** The hour of the day to try first; the event's own hour when `uid` names one */
  hour?: number | undefined
}

/** Whether the person's own busy calendar was read: `none` when no address is set, `unreadable` when it failed. */
export type BusyRead = 'read' | 'none' | 'unreadable'

export interface FreeTimeOffer {
  start: string
  end: string
  /** Study hours of its week with the session there */
  weekHours: number
  /** The update that moves the event `uid` names there; only when the query named one */
  update?: { changes: PlanChange[] }
}

/** Free time as a tool or a route answers it. */
export interface FreeTimeReport {
  minutes: number
  /** The first and the last day looked at */
  from: string
  to: string
  /** The weekly study budget, and the most study hours a day (null when the plan sets none) */
  budget: number
  dayLimit: number | null
  busy: BusyRead
  /** The first free time of each day that has one, in weeks the session keeps inside the budget; earliest first */
  slots: FreeTimeOffer[]
  /** An earlier time than every one of `slots`, in a week the session takes over the budget; null when none is */
  sooner: FreeTimeOffer | null
}

/** The stretch a query looks at, Minsk wall-clock ms: what the busy calendar is read for. */
export function freeTimeSpan(query: FreeTimeQuery, now: number): { from: number; to: number } {
  const from = Math.max(now, query.from ? parseLocal(`${query.from}T00:00`) : now)
  // One day more: a study window past midnight reaches into it.
  return { from, to: startOfDay(from) + ((query.days ?? FREE_TIME_DAYS) + 1) * DAY_MS }
}

/**
 * The free time of the plan for a session the query describes: the first free time of each day, as the planner's Move
 * finds it (study windows, days off, the plan's events, the busy calendar, the day limit), in weeks the session keeps
 * inside the weekly budget, and the time before them that would take its week over. Throws a `PlanChangeError` when
 * the query names an event that has no single time to move.
 */
export function freeTimeReport(
  plan: Plan,
  query: FreeTimeQuery,
  now: number,
  busy: { blocks: readonly BusyBlock[]; read: BusyRead },
): FreeTimeReport {
  const event = query.uid === undefined ? null : plan.events.find((e) => e.uid === query.uid)
  if (event === undefined) throw new PlanChangeError(`No event has the uid "${query.uid}"`)
  if (event?.rrule) throw new PlanChangeError(`"${event.title}" repeats: it has no single time to move`)
  if (event?.allDay) throw new PlanChangeError(`"${event.title}" takes whole days: it has no time of day to move`)
  const s = event ? parseLocal(event.start) : 0
  const minutes = query.minutes ?? (event ? (parseLocal(event.end) - s) / MINUTE : undefined)
  if (minutes === undefined) throw new PlanChangeError('Give the minutes the time must hold, or the uid of an event')
  const hour = query.hour ?? (event ? Math.floor((s - startOfDay(s)) / HOUR) : undefined)
  const days = query.days ?? FREE_TIME_DAYS
  const span = freeTimeSpan(query, now)
  const options: FreeSlotOptions = {
    from: span.from,
    length: minutes * MINUTE,
    days,
    busy: [...busy.blocks],
    ...(hour === undefined ? {} : { preferHour: hour }),
    ...(event ? { calendar: event.calendar } : {}),
    ...(event
      ? {
          except: {
            uid: event.uid,
            s,
            e: parseLocal(event.end),
            study: isStudy(event),
          },
        }
      : {}),
  }
  const offer = (slot: DaySlot): FreeTimeOffer => {
    const start = toLocalString(slot.s)
    const end = toLocalString(slot.e)
    return {
      start,
      end,
      weekHours: Math.round(slot.weekHours * 100) / 100,
      ...(event ? { update: { changes: [{ type: 'events.move', moves: [{ uid: event.uid, start, end }] }] } } : {}),
    }
  }
  const limit = query.count ?? FREE_TIME_COUNT
  const slots: FreeTimeOffer[] = []
  let sooner: FreeTimeOffer | null = null
  for (const slot of daySlots(plan, options)) {
    if (slot.fits) slots.push(offer(slot))
    else if (!slots.length) sooner ??= offer(slot)
    if (slots.length === limit) break
  }
  // An event still ahead is offered later times only, as the planner's Move offers them.
  const first = event ? Math.max(span.from, s) : span.from
  return {
    minutes,
    from: ymd(first),
    to: ymd(startOfDay(first) + (days - 1) * DAY_MS),
    budget: plan.meta.weeklyBudgetHours,
    dayLimit: plan.meta.dayLimit ?? null,
    busy: busy.read,
    slots,
    sooner,
  }
}

const OFFER = object(
  {
    start: MOMENT,
    end: MOMENT,
    weekHours: hours('Study hours of its week with the session there'),
    update: { ...MOVES_UPDATE, description: 'Moves the event the query named there: preview it, then apply it' },
  },
  ['update'],
)

/** `freeTimeReport`, as `find_free_time` and `GET /api/plan-free-time` answer it. */
export const FREE_TIME_RESULT_SCHEMA: Schema = object({
  minutes: count('Minutes each offer holds'),
  from: DAY,
  to: DAY,
  budget: hours('The weekly study budget, in hours'),
  dayLimit: nullable(hours('The most study hours a day; null when the plan sets none')),
  busy: {
    enum: ['read', 'none', 'unreadable'],
    description:
      'The busy calendar of the person: read and kept clear of, none set, or set and unreadable now, so an offer may clash with it',
  },
  slots: list(
    OFFER,
    'The first free time of each day that has one, in weeks the session keeps inside the budget; earliest first',
  ),
  sooner: nullable({
    ...OFFER,
    description: 'An earlier time than all of slots, in a week the session takes over the budget: the person decides',
  }),
})
