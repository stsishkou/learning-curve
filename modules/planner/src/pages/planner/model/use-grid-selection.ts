import { DAY, moveGroup, type GroupShift, type Occurrence, type Plan, type PlanChange } from '@lc/plan-domain'
import { useEffect } from 'react'

import { followDay } from './selection'
import { useEventSelection, type EventSelection } from './use-event-selection'
import type { PlannerViewState } from './use-planner-view'

interface Args {
  plan: Plan
  hidden: ReadonlySet<string>
  /** The occurrences the page shows (the filters on top of `hidden`) */
  kept: (o: Occurrence) => boolean
  nav: PlannerViewState
  /** False while the plan cannot be edited or a re-balance preview is shown: nothing is picked then */
  canEdit: boolean
  /** Whether the host holds the event `uid` yet, or it is only on screen while the change that made it is saved */
  saved: (uid: string) => boolean
  /** Stores a change made on the calendar */
  change: (change: PlanChange) => void
}

export interface GridSelection extends EventSelection {
  /** Events can be picked: the plan can be edited and a week, work week, day or month grid is on screen */
  on: boolean
  /** Moves every member by `shift` as one change; the calendar follows a group that leaves the days on screen */
  moveBy: (shift: GroupShift) => void
  /** Shows the period that holds `day` while an event is held at the edge of the grid */
  turn: (day: number) => void
}

const NO_MEMBERS: Occurrence[] = []
const NO_KEYS: ReadonlySet<string> = new Set()

/**
 * The selection of the calendar's grids and what the page does with it: it is there only where its events can be
 * moved, Esc ends it, a move of the group is one change, and the calendar goes along with a group that leaves it.
 */
export function useGridSelection({ plan, hidden, kept, nav, canEdit, saved, change }: Args): GridSelection {
  const on = canEdit && (nav.view === 'week' || nav.view === 'day' || nav.view === 'month')
  const selection = useEventSelection({
    plan,
    hidden,
    kept,
    // The days of the grid count: work week on or off would keep weekend members picked, out of sight, still moving.
    period: nav.view === 'month' ? `month/${nav.monthStart}` : `${nav.view}/${nav.grid.start}/${nav.grid.days}`,
  })
  const { clear, moved, keepTurn } = selection
  const members = on ? selection.members : NO_MEMBERS
  const held = members.length > 0

  useEffect(() => {
    if (!on) clear()
  }, [on, clear])

  useEffect(() => {
    if (!held) return undefined
    const escape = (e: KeyboardEvent) => {
      // A grid's drag stops its Esc on the window first: that Esc gives the drag up and never reaches here.
      if (e.key !== 'Escape' || e.defaultPrevented) return
      // Esc closes what is open over the page first; a tooltip is a manual popover that Esc does not close.
      if (document.querySelector('dialog[open], [popover]:popover-open:not([popover="manual"])')) return
      clear()
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [held, clear])

  const shown =
    nav.view === 'month'
      ? { start: nav.monthGridStart, end: nav.monthGridStart + nav.monthWeeks * 7 * DAY }
      : { start: nav.grid.start, end: nav.grid.start + nav.grid.days * DAY }

  return {
    ...selection,
    members,
    keys: on ? selection.keys : NO_KEYS,
    announce: on ? selection.announce : '',
    on,
    moveBy: (shift) => {
      // A repeat the last move took out of its series is saved under another uid: a move sent now would name one the
      // host does not know, and fail. The press is let go; once the save answers, the group moves again.
      if (members.some((o) => !saved(o.uid))) return
      const group = moveGroup(members, shift)
      if (!group) return
      change(group)
      moved(members, shift)
      const day = followDay(members, shift, shown)
      if (day === null) return
      keepTurn()
      nav.goTo(day)
    },
    turn: (day) => {
      // A grid lets the picks go once an event outside them moves: a turn while there are picks is the group's.
      if (held) keepTurn()
      nav.goTo(day, true)
    },
  }
}
