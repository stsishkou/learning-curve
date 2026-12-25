import { m } from '@lc/i18n/messages'
import { DAY, occurrences, type GroupShift, type Occurrence, type Plan } from '@lc/plan-domain'
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { eventKey } from '../../../shared/lib/event-key'
import { addAll, follow, resolve, toggle, turnKept, type EventPick } from './selection'

export interface EventSelection {
  /** The selected occurrences that are on the page now, in order of start */
  members: Occurrence[]
  keys: ReadonlySet<string>
  pick: (os: Occurrence[], how: 'toggle' | 'add') => void
  clear: () => void
  /** Tells the selection the members moved by `shift`, so it follows them to their new places */
  moved: (members: readonly Occurrence[], shift: GroupShift) => void
  /** A change of `period` within a second, does not clear the selection: the move itself turned the page */
  keepTurn: () => void
  /** Text for a live region */
  announce: string
}

interface Args {
  plan: Plan
  hidden: ReadonlySet<string>
  /** The occurrences the page shows (the filters on top of `hidden`) */
  kept: (o: Occurrence) => boolean
  /** Names the page's place in time and view: a change of it clears the selection */
  period: string
}

interface State {
  picks: EventPick[]
  /** How many events the last group move took, said until the picks change */
  moved: number | null
}

const EMPTY: State = { picks: [], moved: null }

export function useEventSelection({ plan, hidden, kept, period }: Args): EventSelection {
  const [state, setState] = useState<State>(EMPTY)
  const { picks } = state
  const keptAt = useRef<number | null>(null)
  const lastPeriod = useRef(period)

  // The same object while there is nothing to clear, so a clear of nothing renders nothing.
  const clear = useCallback(() => setState(EMPTY), [])

  // Before paint: the bar of a selection the turn ends must not show for a frame.
  useLayoutEffect(() => {
    if (lastPeriod.current === period) return
    lastPeriod.current = period
    if (!turnKept(keptAt.current, Date.now())) clear()
    keptAt.current = null
  }, [period, clear])

  const members = useMemo<Occurrence[]>(() => {
    if (!picks.length) return []
    const from = Math.min(...picks.map((p) => p.s)) - DAY
    const to = Math.max(...picks.map((p) => p.s)) + 2 * DAY
    return resolve(picks, occurrences(plan, from, to, hidden).filter(kept))
  }, [plan, hidden, kept, picks])

  const keys = useMemo<ReadonlySet<string>>(() => new Set(members.map(eventKey)), [members])

  const pick = useCallback((os: Occurrence[], how: 'toggle' | 'add') => {
    setState((prev) => ({
      picks: how === 'toggle' ? os.reduce(toggle, prev.picks) : addAll(prev.picks, os),
      moved: null,
    }))
  }, [])

  const moved = useCallback((from: readonly Occurrence[], shift: GroupShift) => {
    setState({ picks: follow(from, shift), moved: from.length })
  }, [])

  const keepTurn = useCallback(() => {
    keptAt.current = Date.now()
  }, [])

  // The members, as the bar counts them: a pick that is hidden or gone is not said.
  const announce = !members.length
    ? ''
    : state.moved === null
      ? m.list_selected({ count: members.length })
      : m.history_moved_many({ count: state.moved })

  return { members, keys, pick, clear, moved, keepTurn, announce }
}
