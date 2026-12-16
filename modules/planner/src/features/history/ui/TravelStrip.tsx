import { m } from '@lc/i18n/messages'
import type { HistoryStep } from '@lc/plan-domain'
import { Button } from '@lc/ui'
import { useEffect, useRef } from 'react'

import { changesIn, digest, digestText } from '../model/digest'

export const NOTE =
  'rounded-xl border border-today/40 bg-[color-mix(in_srgb,var(--today)_6%,var(--surface))] px-3 py-2.5 text-[13px] text-today-ink'

interface Props {
  steps: readonly HistoryStep[]
  cursor: number
  /** The picked point, other than `cursor` */
  to: number
  onMove: () => void
  /** Folds the steps after `to` into the current one; only back, over two steps or more */
  onFold: () => void
  onStay: () => void
}

/** What moving the plan to the picked point takes with it, said before it is made. */
export function TravelStrip({ steps, cursor, to, onMove, onFold, onStay }: Props) {
  const move = useRef<HTMLButtonElement>(null)
  const back = to < cursor
  const between = steps.slice(Math.min(to, cursor), Math.max(to, cursor))
  const count = changesIn(between)
  const text = digestText(between)
  const kinds = new Set(digest(between).map(({ kind }) => kind))
  // A keyboard pick is answered here: Enter again moves the plan, Tab reaches the other choices.
  useEffect(() => {
    move.current?.focus()
  }, [to])
  return (
    <div className={`${NOTE} mt-3 flex flex-wrap items-center gap-2`} data-strip>
      <p className="basis-full" role="status">
        {back ? m.history_back({ count, digest: text }) : m.history_forward({ count, digest: text })}
        {back && kinds.has('done') && ` ${m.history_reopens()}`}
        {back && kinds.has('removed') && ` ${m.history_untrashes()}`}
      </p>
      <button
        ref={move}
        type="button"
        className="rounded-[10px] border border-today bg-surface px-3.5 py-2 font-medium whitespace-nowrap text-today-ink shadow-card hover:bg-surface-2 max-md:flex-1"
        onClick={onMove}
      >
        {m.history_move_there()}
      </button>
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
