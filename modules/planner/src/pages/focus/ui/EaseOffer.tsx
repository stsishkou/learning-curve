import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { hm, type PlanChange } from '@lc/plan-domain'
import type { DayEase, EasedDay } from '@lc/plan-domain/focus'
import { Button } from '@lc/ui'
import { useState } from 'react'

interface Props {
  /** What easing today in this way would move; null when it moves nothing */
  ease: (mode: DayEase) => Promise<EasedDay | null>
  busy: boolean
  /** The plan's last step, by the moment it was made: Undo is offered only while that is the move */
  lastStep: string | undefined
  /** Stores the move; false when it was refused */
  onMove: (change: PlanChange) => Promise<boolean>
  onMoveBack?: (() => Promise<void>) | undefined
}

/**
 * Today made light or free in one press (CAP-light-step): the person picks which, sees where the rest of the day goes
 * before anything is stored, and keeps it as one step that Undo takes back. Nothing here is called missed.
 */
export function EaseOffer({ ease, busy, lastStep, onMove, onMoveBack }: Props) {
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<DayEase | null>(null)
  const [shown, setShown] = useState<EasedDay | null>(null)
  const [before, setBefore] = useState<{ step: string | undefined } | null>(null)
  const [own, setOwn] = useState<string | null>(null)
  if (before && lastStep !== undefined && lastStep !== before.step) {
    setBefore(null)
    setOwn(lastStep)
  }
  const moved = own !== null && own === lastStep

  async function pick(next: DayEase) {
    setMode(next)
    setShown(await ease(next))
  }
  async function apply() {
    if (!shown || !(await onMove(shown.change))) return
    setOpen(false)
    setMode(null)
    setShown(null)
    setBefore({ step: lastStep })
  }

  return (
    <div className="px-2">
      {!open && !moved && (
        <button
          type="button"
          className="mt-1.5 -ml-2 rounded-md px-2 py-1 text-[0.78125rem] font-medium text-focus hover:underline disabled:opacity-40 pointer-coarse:min-h-11"
          disabled={busy}
          data-ease-open
          onClick={() => setOpen(true)}
        >
          {m.day_ease()}
        </button>
      )}
      {open && (
        <div className="-mx-2 mt-2 rounded-lg bg-surface-2 px-2 py-2 text-[0.8125rem]" data-ease>
          <div className="flex flex-wrap gap-2" role="group" aria-label={m.day_ease()}>
            {(['light', 'off'] as const).map((id) => (
              <Button
                key={id}
                className="aria-pressed:border-ink aria-pressed:font-semibold"
                aria-pressed={mode === id}
                disabled={busy}
                onClick={() => void pick(id)}
              >
                {id === 'light' ? m.day_ease_light() : m.day_ease_off()}
              </Button>
            ))}
          </div>
          <p className="mt-1.5 text-[0.75rem] text-muted">
            {mode === 'off' ? m.day_ease_off_hint() : m.day_ease_light_hint()}
          </p>
          {mode !== null && !shown && <p className="mt-1.5">{m.day_ease_none()}</p>}
          {shown && (
            <>
              {shown.kept && <p className="mt-1.5 text-muted">{m.day_ease_stays({ title: shown.kept.title })}</p>}
              <ul className="mt-1.5 grid grid-cols-[minmax(0,1fr)] gap-1">
                {shown.moves.map(({ event, s }) => (
                  <li key={`${event.uid}-${event.s}`} className="flex items-baseline gap-2">
                    <span className="flex-none text-[0.78125rem] tabular-nums">
                      <span className="text-muted">{hm(event.s)} → </span>
                      <b className="font-semibold">
                        {fmtDay(s)}, {hm(s)}
                      </b>
                    </span>
                    <span className="min-w-0">{event.title}</span>
                  </li>
                ))}
              </ul>
              {shown.unplaced.length > 0 && (
                <p className="mt-1.5 text-muted">
                  {m.day_ease_nowhere({ titles: shown.unplaced.map((e) => e.title).join(', ') })}
                </p>
              )}
              <p className="mt-1.5 text-[0.75rem] text-muted">{m.day_ease_note()}</p>
            </>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            <Button primary disabled={busy || !shown} onClick={() => void apply()}>
              {m.day_ease_apply()}
            </Button>
            <Button
              onClick={() => {
                setOpen(false)
                setMode(null)
                setShown(null)
              }}
            >
              {m.cancel()}
            </Button>
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-baseline gap-x-3">
        <p role="status" className={moved ? 'mt-2 text-[0.78125rem] text-muted' : ''}>
          {moved ? m.day_eased() : ''}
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
    </div>
  )
}
