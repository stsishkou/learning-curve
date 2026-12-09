import { m } from '@lc/i18n/messages'
import { DAY, occurrences, type GroupShift, type Occurrence, type Plan } from '@lc/plan-domain'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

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
  /** The plan's history: a new change steps `cursor` up by one with `steps === cursor`; anything else travels */
  history: { cursor: number; steps: number }
}

export function useEventSelection({ plan, hidden, kept, period, history }: Args): EventSelection {
  const [picks, setPicks] = useState<EventPick[]>([])
  const [announce, setAnnounce] = useState('')
  const keptAt = useRef<number | null>(null)
  const last = useRef({ period, cursor: history.cursor })

  const clear = useCallback(() => {
    setPicks([])
    setAnnounce('')
  }, [])

  useEffect(() => {
    const before = last.current
    last.current = { period, cursor: history.cursor }
    if (before.period !== period) {
      if (!turnKept(keptAt.current, Date.now())) clear()
      keptAt.current = null
    }
    if (
      before.cursor !== history.cursor &&
      !(history.steps === history.cursor && history.cursor === before.cursor + 1)
    ) {
      clear()
    }
  }, [period, history.cursor, history.steps, clear])

  const members = useMemo<Occurrence[]>(() => {
    if (!picks.length) return []
    const from = Math.min(...picks.map((p) => p.s)) - DAY
    const to = Math.max(...picks.map((p) => p.s)) + 2 * DAY
    return resolve(picks, occurrences(plan, from, to, hidden).filter(kept))
  }, [plan, hidden, kept, picks])

  const keys = useMemo<ReadonlySet<string>>(() => new Set(members.map(eventKey)), [members])

  const pick = useCallback(
    (os: Occurrence[], how: 'toggle' | 'add') => {
      const next = how === 'toggle' ? os.reduce(toggle, picks) : addAll(picks, os)
      setPicks(next)
      setAnnounce(next.length ? m.list_selected({ count: next.length }) : '')
    },
    [picks],
  )

  const moved = useCallback((from: readonly Occurrence[], shift: GroupShift) => {
    setPicks(follow(from, shift))
    setAnnounce(m.history_moved_many({ count: from.length }))
  }, [])

  const keepTurn = useCallback(() => {
    keptAt.current = Date.now()
  }, [])

  return { members, keys, pick, clear, moved, keepTurn, announce }
}
