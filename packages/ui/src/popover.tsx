import { useEffect, useId, useRef, useState, type FocusEvent, type MouseEvent, type ReactNode } from 'react'

interface Props {
  /** Accessible name of the trigger and of the panel; the trigger's tooltip too */
  label: string
  /** The trigger's icon */
  icon?: ReactNode
  /**
   * What the trigger shows instead of the icon alone, a word among it: the trigger is then named by what it shows,
   * and `label` names the panel only
   */
  face?: ReactNode
  /** The panel's controls */
  children: ReactNode
  /** Extra classes for the trigger button */
  className?: string
  /** Extra classes for the panel: its width, and its most height as `[--cap:…]` */
  panelClassName?: string
  /** Which edge of the trigger the panel lines up with: `end` for a trigger at a bar's end, `start` at its start */
  align?: 'start' | 'end'
}

const TRIGGER =
  'hit grid size-9 place-items-center rounded-[10px] border border-line bg-surface shadow-card transition-[background-color,transform] duration-150 hover:bg-surface-2 motion-safe:active:scale-[0.96]'

const FACE =
  'hit inline-flex h-9 items-center gap-2 rounded-[10px] border border-line bg-surface px-3 whitespace-nowrap shadow-card transition-[background-color,transform] duration-150 hover:bg-surface-2 motion-safe:active:scale-[0.96]'

const anchored = () => typeof CSS !== 'undefined' && CSS.supports('position-area: block-end')
const FOCUSABLE = 'button:not(:disabled), a[href], input:not(:disabled), select, textarea'

/**
 * A button that opens a small panel of controls under itself: choices and switches that change in place, and links
 * or buttons that go somewhere else. Opening it puts the focus on its first control. A press on a choice or a switch
 * (a button with `aria-pressed`) leaves it open, as a switch leaves `Menu` open, and so does a button marked
 * `data-keep-open`, an action whose result the panel shows; any other button or a link closes it, and so do Escape,
 * a click outside and Tab past its last control.
 */
export function Popover({ label, icon, face, children, className = '', panelClassName = '', align = 'end' }: Props) {
  const id = useId()
  const anchor = `--popover-${id.replaceAll(/[^a-z0-9]/gi, '')}`
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const element = panel.current
    if (!element) return undefined
    const sync = (e: Event) => {
      const shown = 'newState' in e && e.newState === 'open'
      setOpen(shown)
      if (!shown) return
      // Without anchor positioning the panel is placed by hand, under the trigger and inside the window.
      if (!anchored() && trigger.current) {
        const box = trigger.current.getBoundingClientRect()
        const left = align === 'start' ? box.left : box.right - element.offsetWidth
        const below = box.bottom + 6 + element.offsetHeight <= window.innerHeight
        element.style.top = `${below ? box.bottom + 6 : box.top - 6 - element.offsetHeight}px`
        element.style.left = `${Math.max(8, Math.min(left, window.innerWidth - element.offsetWidth - 8))}px`
      }
      element.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    }
    // The panel's height is cut to the larger room, above or below the trigger, so one side always fits it: a tall
    // list from a trigger in the middle of a phone's screen scrolls inside rather than running off the screen.
    const room = (e: Event) => {
      if (!('newState' in e) || e.newState !== 'open' || !trigger.current) return
      const box = trigger.current.getBoundingClientRect()
      element.style.setProperty('--room', `${Math.max(window.innerHeight - box.bottom, box.top) - 14}px`)
    }
    element.addEventListener('beforetoggle', room)
    element.addEventListener('toggle', sync)
    return () => {
      element.removeEventListener('beforetoggle', room)
      element.removeEventListener('toggle', sync)
    }
  }, [align])

  function click(e: MouseEvent<HTMLDivElement>) {
    const pressed = e.target instanceof Element ? e.target.closest('button, a[href]') : null
    if (pressed && !pressed.hasAttribute('aria-pressed') && !pressed.hasAttribute('data-keep-open')) {
      panel.current?.hidePopover()
    }
  }

  function leave(e: FocusEvent<HTMLDivElement>) {
    const next = e.relatedTarget
    if (next instanceof Node && (panel.current?.contains(next) || trigger.current?.contains(next))) return
    panel.current?.hidePopover()
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={`${face === undefined ? TRIGGER : FACE} ${className}`}
        style={{ anchorName: anchor }}
        aria-label={face === undefined ? label : undefined}
        data-tip={face === undefined ? label : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        popoverTarget={id}
      >
        {icon}
        {face}
      </button>
      {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- the handlers watch the controls inside: a key presses a control, whose click comes up here */}
      <div
        ref={panel}
        id={id}
        popover="auto"
        role="dialog"
        aria-label={label}
        // Focusable itself, so a click between its controls keeps the focus inside instead of closing it.
        tabIndex={-1}
        // --cap: a caller's own ceiling on the panel's height, under the room it has.
        className={`lc-layer m-0 max-h-[min(var(--room),var(--cap,100dvh))] min-w-[260px] overflow-y-auto overscroll-contain rounded-xl border border-line bg-surface p-3 text-ink shadow-[0_16px_40px_rgb(10_16_30/0.25)] outline-none max-md:ml-2 ${panelClassName}`}
        style={{
          positionAnchor: anchor,
          inset: 'auto',
          positionArea: align === 'start' ? 'block-end span-inline-end' : 'block-end span-inline-start',
          // Every flip, a corner's too, and the one with the most height: a tall panel under a trigger low on a phone
          // opens upward instead of running off the screen.
          positionTryFallbacks: 'flip-block, flip-inline, flip-block flip-inline',
          positionTryOrder: 'most-height',
          marginBlockStart: 6,
        }}
        onClick={click}
        onBlur={leave}
      >
        {children}
      </div>
    </>
  )
}
