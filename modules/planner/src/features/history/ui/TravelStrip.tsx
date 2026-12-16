import { m } from '@lc/i18n/messages'
import type { HistoryStep } from '@lc/plan-domain'
import { Button } from '@lc/ui'
import { useEffect, useRef } from 'react'

import { changesIn, digest, digestText } from '../model/digest'
import { GO, NOTE } from './styles'

interface Props {
  steps: readonly HistoryStep[]
  cursor: number
  /** The picked point, other than `cursor` */
  to: number
  onMove: () => void
  /** Shows the move on the calendar first; offered for a move of more than one change that moves an event */
  onShow?: (() => void) | undefined
  /** Folds the steps after `to` into the current one; only back, over two steps or more */
  onFold: () => void
  onStay: () => void
  /** Moves the focus to Move the plan there on each pick, so that Enter again moves it; off where a scrubber keeps it */
  focusOnPick?: boolean | undefined
}

/** What moving the plan to the picked point takes with it, said before it is made. */
export function TravelStrip({ steps, cursor, to, onMove, onShow, onFold, onStay, focusOnPick = true }: Props) {
  const move = useRef<HTMLButtonElement>(null)
  const back = to < cursor
  const between = steps.slice(Math.min(to, cursor), Math.max(to, cursor))
  const count = changesIn(between)
  const text = digestText(between)
  const kinds = new Set(digest(between).map(({ kind }) => kind))
  // A keyboard pick is answered here: Enter again moves the plan, Tab reaches the other choices.
  useEffect(() => {
    if (focusOnPick) move.current?.focus()
  }, [to, focusOnPick])
  return (
    <div className={`${NOTE} mt-3 flex flex-wrap items-center gap-2`} data-strip>
      <p className="basis-full" role="status">
        {back ? m.history_back({ count, digest: text }) : m.history_forward({ count, digest: text })}
        {back && kinds.has('done') && ` ${m.history_reopens()}`}
        {back && kinds.has('removed') && ` ${m.history_untrashes()}`}
      </p>
      <button ref={move} type="button" className={GO} data-move onClick={onMove}>
        {m.history_move_there()}
      </button>
      {onShow && count > 1 && (kinds.has('moved') || kinds.has('longer') || kinds.has('replanned')) && (
        <Button className="max-md:flex-1" onClick={onShow}>
          {m.reschedule_show()}
        </Button>
      )}
      {back && cursor - to >= 2 && (
        <Button className="max-md:flex-1" data-tip={m.history_fold_here_hint()} onClick={onFold}>
          {m.history_fold_here()}
        </Button>
      )}
      <Button className="max-md:flex-1" onClick={onStay}>
        {m.history_stay()}
      </Button>
    </div>
  )
}
