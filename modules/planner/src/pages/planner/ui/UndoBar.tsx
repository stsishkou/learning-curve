import { m } from '@lc/i18n/messages'
import { X } from '@lc/ui'
import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent } from 'react'

interface Props {
  /** What was just changed */
  label: string
  /** Read after the label and not shown: what else the change brought, said in the same message */
  said?: string | undefined
  /** Milliseconds it floats for before it goes by itself */
  hideAfter?: number | undefined
  /** In the flow of the page, and there until it is answered: for a change the person did not just make */
  notice?: boolean | undefined
  /**
   * Asks before an undo that takes back more than one change: it waits for Undo or Cancel with the focus on Undo,
   * and gives the focus back after
   */
  ask?: boolean | undefined
  /** Asks before a redo instead: the answer reads Redo */
  redo?: boolean | undefined
  onUndo: () => void
  /** Absent while it asks */
  onHistory?: (() => void) | undefined
  onDismiss: () => void
}

const FLOATING =
  // Floats over the page: a bar in the flow would push the calendar down right after every drag.
  'fixed inset-x-3 bottom-4 z-20 mx-auto max-w-[560px] px-3.5 py-2.5 shadow-[0_12px_32px_rgb(10_16_30/0.28)]'
const NOTICE = 'mb-3 px-3.5 py-2'

/**
 * Offers to take back the change that was just made. Over the calendar it would cover the last events of the day,
 * so it goes by itself after a moment, unless the pointer or the keyboard is on it; the toolbar's Undo stays.
 */
export function UndoBar({
  label,
  said,
  hideAfter = 8000,
  notice = false,
  ask = false,
  redo = false,
  onUndo,
  onHistory,
  onDismiss,
}: Props) {
  const [held, setHeld] = useState(false)
  const undo = useRef<HTMLButtonElement>(null)
  const dismiss = useEffectEvent(onDismiss)
  useEffect(() => {
    if (notice || held || ask) return undefined
    const timer = setTimeout(dismiss, hideAfter)
    return () => clearTimeout(timer)
  }, [notice, held, ask, hideAfter, label])
  const cancelOnEsc = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (ask && e.key === 'Escape') onDismiss()
  }
  useEffect(() => {
    if (!ask) return undefined
    const before = document.activeElement
    undo.current?.focus()
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus()
    }
  }, [ask])
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- only watches whether someone is on it
    <div
      className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-line bg-surface text-[13.5px] ${notice ? NOTICE : FLOATING}`}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      {/* The words alone are the live region, so the buttons are not read with them; one message says the step. */}
      <span className="min-w-0 flex-1 truncate" role="status" data-undo-label>
        {label}
        {said && <span className="sr-only">. {said}</span>}
      </span>
      <button
        ref={undo}
        type="button"
        className="font-semibold text-focus hover:underline max-md:hit-44"
        onClick={onUndo}
        onKeyDown={cancelOnEsc}
      >
        {redo ? m.redo() : m.undo()}
      </button>
      {ask ? (
        <button
          type="button"
          className="text-muted hover:text-ink max-md:hit-44"
          onClick={onDismiss}
          onKeyDown={cancelOnEsc}
        >
          {m.cancel()}
        </button>
      ) : (
        <>
          {onHistory && (
            <button type="button" className="text-muted hover:text-ink" onClick={onHistory}>
              {m.history()}
            </button>
          )}
          <button
            type="button"
            className="grid place-items-center text-muted hover:text-ink max-md:hit-44"
            aria-label={m.close()}
            onClick={onDismiss}
          >
            <X size={16} aria-hidden />
          </button>
        </>
      )}
    </div>
  )
}
