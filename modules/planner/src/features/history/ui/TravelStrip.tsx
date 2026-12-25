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
  /** Shows the move on the calendar first; offered for a move of more than one change */
  onShow?: (() => void) | undefined
  /** Showing the move was asked and no event changes its time: the strip says so and offers the move alone */
  still?: boolean | undefined
  /**
   * Folds the steps after `to` into the current one; only back, over two steps or more. Absent where the plan cannot
   * be changed.
   */
  onFold?: (() => void) | undefined
  /** How many tidied steps folding here makes impossible to put back, when it reaches below them */
  forgets?: number | undefined
  onStay: () => void
  /** Moves the focus to Move the plan there on each pick, so that Enter again moves it; off where a scrubber keeps it */
  focusOnPick?: boolean | undefined
}

/** What moving the plan to the picked point takes with it, said before it is made. */
export function TravelStrip({
  steps,
  cursor,
  to,
  onMove,
  onShow,
  still = false,
  onFold,
  forgets,
  onStay,
  focusOnPick = true,
}: Props) {
  const move = useRef<HTMLButtonElement>(null)
  const back = to < cursor
  const between = steps.slice(Math.min(to, cursor), Math.max(to, cursor))
  const count = changesIn(between)
  const text = digestText(between)
  const kinds = new Set(digest(between).map(({ kind }) => kind))
  const folds = back && cursor - to >= 2 && onFold !== undefined
  // A keyboard pick is answered here: Enter again moves the plan, Tab reaches the other choices. Show on the
  // calendar gone from under the focus leaves it on the move.
  useEffect(() => {
    if (focusOnPick || still) move.current?.focus()
  }, [to, focusOnPick, still])
  return (
    <div className={`${NOTE} mt-3 flex flex-wrap items-center gap-2`} data-strip>
      <p className="basis-full" role="status">
        {back ? m.history_back({ count, digest: text }) : m.history_forward({ count, digest: text })}
        {back && kinds.has('done') && ` ${m.history_reopens()}`}
        {back && kinds.has('removed') && ` ${m.history_untrashes()}`}
        {still && ` ${m.history_show_nothing()}`}
        {folds && forgets !== undefined && ` ${m.history_fold_forgets({ count: forgets })}`}
      </p>
      <button ref={move} type="button" className={GO} data-move onClick={onMove}>
        {m.history_move_there()}
      </button>
      {onShow && count > 1 && !still && (
        <Button className="max-md:flex-1" onClick={onShow}>
          {m.reschedule_show()}
        </Button>
      )}
      {folds && (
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
