import { fmtDuration } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { hm, type PlanChange } from '@lc/plan-domain'
import type { LateDay } from '@lc/plan-domain/focus'
import { Button } from '@lc/ui'
import { useState } from 'react'

interface Props {
  late: LateDay | null
  busy: boolean
  /** The plan's last step, by the moment it was made: Undo is offered only while that is the move */
  lastStep: string | undefined
  /** Stores the move; false when it was refused */
  onMove: (change: PlanChange) => Promise<boolean>
  onMoveBack?: (() => Promise<void>) | undefined
}

/**
 * The day runs late: says by how much, and moves on what the session in hand now runs into. The new hours are shown
 * before anything is stored.
 */
export function LateOffer({ late, busy, lastStep, onMove, onMoveBack }: Props) {
  const [open, setOpen] = useState(false)
  // The step before the move, until the plan comes back with the move's own: a full history drops its oldest step for
  // each new one, so a count of steps would not tell.
  const [before, setBefore] = useState<{ step: string | undefined } | null>(null)
  const [own, setOwn] = useState<string | null>(null)
  if (before && lastStep !== undefined && lastStep !== before.step) {
    setBefore(null)
    setOwn(lastStep)
  }
  const moved = own !== null && own === lastStep

  async function move(change: PlanChange) {
    if (!(await onMove(change))) return
    setOpen(false)
    setBefore({ step: lastStep })
  }

  return (
    <>
      {late && !moved && (
        <div className="mt-2 rounded-lg bg-surface-2 px-2 py-2 text-[0.8125rem]" data-late>
          <p className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span>{m.day_late({ time: fmtDuration(late.late) })}</span>
            {!open && (
              <button
                type="button"
                className="hit font-medium text-focus hover:underline pointer-coarse:min-h-11"
                onClick={() => setOpen(true)}
              >
                {m.day_slide()}
              </button>
            )}
          </p>
          {open && (
            <>
              <ul className="mt-1.5 grid grid-cols-[minmax(0,1fr)] gap-1">
                {late.moves.map(({ event, s }) => (
                  <li key={`${event.uid}-${event.s}`} className="flex items-baseline gap-2">
                    <span className="flex-none text-[0.78125rem] tabular-nums">
                      <span className="text-muted">{hm(event.s)} → </span>
                      <b className="font-semibold">{hm(s)}</b>
                    </span>
                    <span className="min-w-0">{event.title}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-[0.75rem] text-muted">{m.day_slide_hint()}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button primary disabled={busy} onClick={() => void move(late.change)}>
                  {m.day_slide_apply()}
                </Button>
                <Button onClick={() => setOpen(false)}>{m.cancel()}</Button>
              </div>
            </>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-baseline gap-x-3 px-2">
        <p role="status" className={moved ? 'mt-2 text-[0.78125rem] text-muted' : ''}>
          {moved ? m.day_slid() : ''}
        </p>
        {moved && onMoveBack && (
          <button
            type="button"
            className="hit text-[0.78125rem] font-semibold text-focus hover:underline disabled:opacity-40"
            disabled={busy}
            onClick={() => void onMoveBack()}
          >
            {m.undo()}
          </button>
        )}
      </div>
    </>
  )
}
