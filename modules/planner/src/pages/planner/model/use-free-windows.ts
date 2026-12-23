import {
  type BusyBlock,
  DAY,
  type FreeSlot,
  type Occurrence,
  openWindows,
  type OpenWindow,
  parseLocal,
  type Plan,
  type PlanEvent,
  slotIn,
} from '@lc/plan-domain'
import { useMemo, useState } from 'react'

import { WINDOW } from '../../../widgets/free-windows'

interface Context {
  /** With the hidden calendars: their sessions still take their time */
  plan: Plan
  weekStart: number
  now: number | null
  busy: BusyBlock[]
  /** The event the browser's own drag carries, a missed session or a rest */
  carried: PlanEvent | null
}

const standsAt = (e: PlanEvent): FreeSlot => ({ s: parseLocal(e.start), e: parseLocal(e.end) })

/** The study windows still open in the week on screen, and where a held session lands in them. */
export function useFreeWindows({ plan, weekStart, now, busy, carried }: Context) {
  const weekEnd = weekStart + 7 * DAY
  // The minutes move nothing until the next half hour.
  const half = now === null ? null : Math.ceil(now / (DAY / 48)) * (DAY / 48)
  const windows = useMemo(
    () =>
      half === null || half >= weekEnd
        ? null
        : openWindows(plan, { from: Math.max(weekStart, half), to: weekEnd, busy }),
    [plan, weekStart, weekEnd, half, busy],
  )
  const [held, setHeld] = useState<Occurrence | null>(null)
  const [aimed, setAimed] = useState<number | null>(null)
  const landing = (window: OpenWindow, event: PlanEvent, at: FreeSlot) => slotIn(plan, window, event, at)
  const holding = held ? { event: held, at: held } : carried ? { event: carried, at: standsAt(carried) } : null

  return {
    windows,
    /** An event of the grid is held: the windows come over the side column */
    held: held !== null,
    aimed: holding ? aimed : null,
    fits: holding ? (window: OpenWindow) => landing(window, holding.event, holding.at) !== null : undefined,
    hold: (o: Occurrence | null) => {
      setHeld(o)
      setAimed(null)
    },
    /** Over the list but in no window that takes it, the event stays where it was: a near miss must not move it. */
    aim: (o: Occurrence, x: number, y: number): FreeSlot | null => {
      const start = document.elementFromPoint(x, y)?.closest(`[${WINDOW}]`)?.getAttribute(WINDOW)
      const window = start ? windows?.find((w) => w.s === Number(start)) : undefined
      const slot = window ? landing(window, o, o) : null
      setAimed(slot && window ? window.s : null)
      if (start === undefined || start === null) return null
      return slot ?? { s: o.s, e: o.e }
    },
    /** For the browser's own drag, which says itself what is under it */
    carry: carried && {
      over: (window: OpenWindow | null) => setAimed(window?.s ?? null),
      landing: (window: OpenWindow) => landing(window, carried, standsAt(carried)),
    },
  }
}
