import {
  applyChange,
  applyEdits,
  blockedDays,
  budgetDaysOff,
  emptyEdits,
  type NewEvent,
  sessionsNewlyBlocked,
  slideMoves,
  type Plan,
  type PlanEvent,
  type SessionMove,
  type SlideMove,
} from '@lc/plan-domain'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { rebalanceAround, type AroundOutcome, type Rebalance } from './rebalance'

/** Waits this long after the last change of the days before asking, as Reschedule does. */
const DEBOUNCE_MS = 300

export type DayOffChoice = 'rebalance' | 'slide' | 'leave'

export type RebalanceState =
  | { kind: 'working'; index: number; count: number; calendar: string }
  | AroundOutcome
  | { kind: 'error'; reason: string }

export interface DayOffAskState {
  /** The open sessions the new days land on, by start: none asks nothing */
  under: PlanEvent[]
  /** The first of their days, where a re-balance starts */
  from: string
  /** The slide past the days, from the change's first day */
  slide: SlideMove[]
  /** The re-balance from that day; null where the host cannot re-balance or no course has a session to move */
  rebalance: RebalanceState | null
  choice: DayOffChoice
  choose: (choice: DayOffChoice) => void
  /** What the change carries for the choice */
  follow: { slide?: true; moves?: SessionMove[] }
  /** The re-balance is the choice and is still worked out: the change waits */
  waiting: boolean
}

/**
 * The plan with `event` added, when it is a busy whole day that a form asks about, repeating or not: null for anything
 * else, or for one the plan would refuse.
 */
export function planWithBusyDay(plan: Plan, event: NewEvent | null): Plan | null {
  if (!event?.allDay || event.availability !== 'busy') return null
  try {
    return applyEdits(plan, applyChange(plan, emptyEdits(), { type: 'event.add', event })).plan
  } catch {
    return null
  }
}

const ids = new WeakMap<Plan, number>()
let lastId = 0
/** A number for each plan the form is given, so a new plan from the host asks again. */
const idOf = (plan: Plan) => {
  const known = ids.get(plan)
  if (known !== undefined) return known
  lastId += 1
  ids.set(plan, lastId)
  return lastId
}

/**
 * What a form that sets days apart asks about the open sessions they land on: re-balancing their courses from that
 * day, first and chosen while it can be worked out, then sliding them past the days, then leaving them. `after` is the
 * plan with the change, null while the form does not make one; `start` is the change's first day. The re-balance is
 * asked again whenever the days change, after a pause, and only the newest answer is kept; while `open` is false
 * nothing is asked.
 */
export function useDayOffAsk(
  rebalance: Rebalance | undefined,
  plan: Plan,
  after: Plan | null,
  start: string,
  open: boolean,
): DayOffAskState {
  const under = after ? sessionsNewlyBlocked(plan, after) : []
  const from = under[0]?.start.slice(0, 10) ?? ''
  const slide = after && under.length ? slideMoves(after, { from: start }) : []
  const courses = plan.calendars
    .map((c) => c.id)
    .filter((id) => under.some((e) => e.calendar === id && e.kind !== 'review'))
  // The days a week's budget leaves out change what a re-balance works out, though they block nothing new.
  const days = after
    ? JSON.stringify([idOf(plan), from, under.map((e) => e.uid), [...blockedDays(after)], [...budgetDaysOff(after)]])
    : ''
  const key = after && rebalance && courses.length ? days : null

  const latest = useRef({ after, courses, from })
  useLayoutEffect(() => {
    latest.current = { after, courses, from }
  })
  const [answer, setAnswer] = useState<{ asked: string; state: RebalanceState } | null>(null)
  // A choice holds for the days it was made on: other days ask afresh.
  const [picked, setPicked] = useState<{ on: string; choice: DayOffChoice } | null>(null)
  const newest = useRef(0)

  useEffect(() => {
    const id = ++newest.current
    if (!open || key === null || !rebalance) return undefined
    const stale = () => id !== newest.current
    const tell = (state: RebalanceState | null) => {
      if (state && !stale()) setAnswer({ asked: key, state })
    }
    async function ask(work: Rebalance) {
      const { after: on, courses: those, from: day } = latest.current
      if (!on) return
      try {
        tell(
          await rebalanceAround(work, on, those, day, {
            cancelled: stale,
            onStep: (index) => tell({ kind: 'working', index, count: those.length, calendar: those[index] ?? '' }),
          }),
        )
      } catch (err) {
        tell({ kind: 'error', reason: err instanceof Error ? err.message : String(err) })
      }
    }
    const timer = setTimeout(() => void ask(rebalance), DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [open, key, rebalance])

  const state: RebalanceState | null =
    key === null
      ? null
      : answer?.asked === key
        ? answer.state
        : { kind: 'working', index: 0, count: courses.length, calendar: courses[0] ?? '' }
  const can = state !== null && (state.kind === 'working' || state.kind === 'ready')
  const wanted = picked?.on === days ? picked.choice : state ? 'rebalance' : 'slide'
  const fallback = wanted === 'rebalance' && !can ? 'slide' : wanted
  const choice = fallback === 'slide' && !slide.length ? 'leave' : fallback
  const follow: DayOffAskState['follow'] =
    choice === 'rebalance' && state?.kind === 'ready' && state.moves.length
      ? { moves: state.moves }
      : choice === 'slide'
        ? { slide: true }
        : {}
  return {
    under,
    from,
    slide,
    rebalance: state,
    choice,
    choose: (next) => setPicked({ on: days, choice: next }),
    follow,
    waiting: under.length > 0 && choice === 'rebalance' && state?.kind === 'working',
  }
}
