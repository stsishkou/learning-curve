import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  canTrim,
  hm,
  providerOfConnection,
  startOfDay,
  toMinsk,
  type HistoryView,
  type StepSource,
  type PlanChange,
} from '@lc/plan-domain'
import { Button, CalendarSync, Eraser, Kbd, Modal, Redo2, Undo2 } from '@lc/ui'
import { useState } from 'react'

import { appTitle } from '../../../shared/lib'
import { describeStep } from '../model/describe-step'

interface Props {
  /** The parent owns it and sets it to false in `onClose` */
  open: boolean
  /** The stored steps, oldest first, and `cursor`: how many of them are applied now */
  history: HistoryView
  /** `⌘` or `Ctrl`, for the shortcut hints */
  mod: string
  /** Wall-clock ms, to leave the date out for today's steps; null before the clock is known */
  now: number | null
  /** Rejects with the reason when the plan cannot be moved there */
  onTravel: (cursor: number) => Promise<void>
  /** Keeps the first change and the current one; rejects with the reason */
  onTrim: () => Promise<void>
  onClose: () => void
}

const SIGN: Partial<Record<PlanChange['type'], string>> = {
  'event.add': '＋',
  'reviews.plan': '＋',
  'event.remove': '−',
  'calendar.remove': '−',
  'calendar.clear': '−',
  'trash.empty': '−',
  'trash.restore': '↺',
}

/** Every change as a timeline: pick a point to move the plan there, back or forward. */
export function HistoryDialog({ open, history, mod, now, onTravel, onTrim, onClose }: Props) {
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)
  const { steps, cursor } = history

  async function attempt(work: () => Promise<void>) {
    try {
      await work()
      setError('')
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    }
    setConfirming(false)
  }
  const go = (to: number) => attempt(() => onTravel(to))

  const point = (
    to: number,
    sign: string,
    label: string,
    time: string,
    { source, folded }: { source?: StepSource | undefined; folded?: number | undefined } = {},
  ) => {
    const current = to === cursor
    // The connection's app; which of its accounts is told by the notice that took the edit in.
    const app = source ? providerOfConnection(source) : null
    const undone = to > cursor
    return (
      <li key={to}>
        <button
          type="button"
          className={`grid w-full grid-cols-[22px_1fr_auto] items-baseline gap-x-2.5 rounded-xl border px-3 py-2 text-left text-[13.5px] ${
            current
              ? 'border-focus bg-[color-mix(in_srgb,var(--focus)_10%,var(--surface))]'
              : 'border-transparent hover:bg-surface-2'
          } ${undone ? 'text-muted' : ''}`}
          aria-current={current ? 'step' : undefined}
          // Not the newest step, which comes first: after an undo, a stray Enter on it would redo.
          data-autofocus={current ? '' : undefined}
          onClick={() => void go(to)}
        >
          <span aria-hidden className={`text-center ${current ? 'text-focus' : 'text-muted'}`}>
            {current ? '●' : sign}
          </span>
          <span className="flex min-w-0 items-center gap-1.5">
            <span className={`min-w-0 truncate ${undone ? 'line-through decoration-line' : ''}`}>{label}</span>
            {app && (
              <span className="flex flex-none text-muted" data-tip={appTitle(app)}>
                <CalendarSync size={13} aria-hidden />
                <span className="sr-only">{appTitle(app)}</span>
              </span>
            )}
            {folded !== undefined && (
              <span className="flex-none text-[12px] text-muted" data-tip={m.history_folded_hint()}>
                {m.history_folded({ count: folded })}
              </span>
            )}
          </span>
          <span className="text-[12.5px] text-muted tabular-nums">
            {current ? m.history_here() : undone ? m.history_undone() : time}
          </span>
        </button>
      </li>
    )
  }

  return (
    <Modal
      open={open}
      title={m.history()}
      closeLabel={m.close()}
      meta={m.history_hint()}
      actions={
        canTrim(history) && (
          <Button
            className="-my-1 flex flex-none items-center gap-1.5 px-2.5! py-1! text-[13px]"
            icon={<Eraser size={14} aria-hidden />}
            label={m.history_trim()}
            aria-expanded={confirming}
            onClick={() => setConfirming(!confirming)}
          />
        )
      }
      head={
        confirming && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-today/40 bg-[color-mix(in_srgb,var(--today)_6%,var(--surface))] px-3 py-2.5">
            <p className="basis-full text-[13px] text-today-ink">{m.history_trim_confirm()}</p>
            <Button className="border-today text-today-ink" onClick={() => void attempt(onTrim)}>
              {m.history_trim_now()}
            </Button>
            <Button onClick={() => setConfirming(false)}>{m.cancel()}</Button>
          </div>
        )
      }
      // The shortcuts mean nothing on a touch screen, where the row would only wrap on their account
      footer={
        <>
          <span className="mr-auto flex flex-wrap gap-2">
            <Button
              className="flex items-center gap-1.5"
              disabled={cursor === 0}
              icon={<Undo2 size={15} aria-hidden />}
              label={m.undo()}
              onClick={() => void go(cursor - 1)}
            >
              <span className="hidden md:inline-flex">
                <Kbd>{mod} Z</Kbd>
              </span>
            </Button>
            <Button
              className="flex items-center gap-1.5"
              disabled={cursor >= steps.length}
              icon={<Redo2 size={15} aria-hidden />}
              label={m.redo()}
              onClick={() => void go(cursor + 1)}
            >
              <span className="hidden md:inline-flex">
                <Kbd>{mod} ⇧ Z</Kbd>
              </span>
            </Button>
          </span>
          <Button onClick={onClose}>{m.close()}</Button>
        </>
      }
      onClose={() => {
        setConfirming(false)
        onClose()
      }}
    >
      {steps.length === 0 ? (
        <p className="mt-3 mb-2 text-center text-[14px] text-muted">{m.history_empty()}</p>
      ) : (
        <ol className="mt-0.5 grid grid-cols-[minmax(0,1fr)] gap-0.5">
          {steps
            .map((step, i) => {
              const at = toMinsk(Date.parse(step.at))
              const today = now !== null && startOfDay(at) === startOfDay(now)
              const time = today ? hm(at) : fmtDay(at)
              return point(i + 1, SIGN[step.change.type] ?? '✎', describeStep(step), time, step)
            })
            .toReversed()}
          {point(0, '○', m.history_start(), '')}
        </ol>
      )}

      {error && (
        <p className="mt-2 text-[13px] text-today-ink" role="alert">
          {error}
        </p>
      )}
    </Modal>
  )
}
