import { useEffect, useId, useLayoutEffect, useRef, type MouseEvent, type ReactNode } from 'react'

import { X } from './icons'

export const TITLE = 'mb-1 text-[18px]/[1.3] font-semibold'
export const META = 'flex flex-wrap items-center gap-2 text-[13.5px] text-muted'
// The button row stays in view at the bottom of a dialog that scrolls. It reaches over the padding of the dialog's
// body (22px across, 20px below), so it has to be the body's last element; its top fades in, so that what scrolls
// under it fades out instead of being cut, and a dialog that does not scroll looks as it would without it.
export const FOOT =
  'sticky bottom-0 z-10 -mx-[22px] mt-1.5 -mb-5 flex flex-wrap justify-end gap-2 bg-[linear-gradient(to_bottom,transparent,var(--surface)_12px)] px-[22px] pt-3 pb-5'
// Its mirror at the top, for a heading row that stays in view: the body's first element, reaching over the padding
// above (20px), its lower edge fading.
export const HEAD =
  'sticky top-0 z-10 -mx-[22px] -mt-5 bg-[linear-gradient(to_top,transparent,var(--surface)_12px)] px-[22px] pt-5 pb-3'

const CLOSE =
  'grid size-8 max-md:size-11 place-items-center rounded-lg text-muted transition-colors duration-150 hover:bg-surface-2 hover:text-ink'
const BIG_TITLE = 'mb-1 min-w-0 flex-1 break-words text-[22px]/[1.3] font-semibold'
const CONTROL = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'

/** What the frame draws: a dialog without a `title` draws none and keeps laying out its own head and button row. */
type Frame =
  | {
      /** Draws the head and names the dialog: its `h2` */
      title: ReactNode
      /** The close button's name and tooltip: `@lc/ui` cannot import the messages, so the caller passes it */
      closeLabel: string
      /** `large` is the reading layout of the event dialog */
      titleSize?: 'normal' | 'large' | undefined
      /** The line under the title */
      meta?: ReactNode | undefined
      /** In the title row, before the close button */
      actions?: ReactNode | undefined
      /** Stays in view under the title and its meta line */
      head?: ReactNode | undefined
      /** The close button takes the focus when the dialog opens, instead of the first control of the body */
      focusClose?: boolean | undefined
    }
  | {
      title?: undefined
      closeLabel?: undefined
      titleSize?: undefined
      meta?: undefined
      actions?: undefined
      head?: undefined
      focusClose?: undefined
    }

type Props = Frame & {
  /** The parent owns it: the dialog follows this value and never closes on its own account */
  open: boolean
  /** Called when the person closes the dialog with Esc or a click on the backdrop: set `open` to false here */
  onClose: () => void
  /** Accessible name, when the content has no heading to point at */
  label?: string
  /** `wide` for dialogs that hold a list or a comparison, `full` for a document that fills the window */
  size?: 'normal' | 'wide' | 'full'
  /** Sticks to the top of the window instead of the middle, for a search box whose results change height */
  top?: boolean
  /**
   * Returns the element the dialog is about. On a wide window the dialog then opens beside that element, on the
   * side with more room, and leaves the page behind it readable; without an element it stays in the middle.
   */
  anchor?: (() => Element | null) | undefined
  /** The button row: last in the body, and stays in view at the bottom */
  footer?: ReactNode | undefined
  children: ReactNode
}

/** Below this width a dialog beside its element would cover it anyway. */
export const ANCHOR_FROM = 768
const GAP = 12
const EDGE = 16

/** Puts the dialog beside `target`: right of it when it fits, otherwise left, kept inside the window. */
function placeBeside(dlg: HTMLDialogElement, target: Element | null) {
  if (!target || window.innerWidth < ANCHOR_FROM) {
    dlg.style.margin = dlg.style.left = dlg.style.top = ''
    return
  }
  const at = target.getBoundingClientRect()
  // The layout size, not the box on screen: that one is still scaled down while the dialog grows in.
  const { offsetWidth: width, offsetHeight: height } = dlg
  const right = at.right + GAP
  const left = at.left - GAP - width
  const fits = right + width <= window.innerWidth - EDGE
  const x = fits || left < EDGE ? right : left
  dlg.style.margin = '0'
  dlg.style.left = `${Math.max(EDGE, Math.min(x, window.innerWidth - EDGE - width))}px`
  dlg.style.top = `${Math.max(EDGE, Math.min(at.top, window.innerHeight - EDGE - height))}px`
}

/** The row that sticks at one end of the body: its first (or last) element, or that one's own, and so on down. */
function stickyAt(body: Element, end: 'first' | 'last'): HTMLElement | null {
  let el = end === 'first' ? body.firstElementChild : body.lastElementChild
  while (el) {
    if (el instanceof HTMLElement && getComputedStyle(el).position === 'sticky') return el
    el = end === 'first' ? el.firstElementChild : el.lastElementChild
  }
  return null
}

/**
 * Pads the dialog's scrolling by the rows that stick to its top and bottom (`HEAD`, `FOOT`), as the theme pads the
 * page by its sticky bars: a control reached with Tab is scrolled clear of them. Without it, a control half under a
 * row counts as in view and stays there.
 */
function padStickyRows(dlg: HTMLDialogElement) {
  const body = dlg.firstElementChild
  if (!body) return
  // Dialogs that lay out their own `HEAD` and `FOOT` have no markers.
  const head = dlg.querySelector<HTMLElement>('[data-modal-head]') ?? stickyAt(body, 'first')
  const foot = dlg.querySelector<HTMLElement>('[data-modal-foot]') ?? stickyAt(body, 'last')
  dlg.style.scrollPaddingTop = `${head?.offsetHeight ?? 0}px`
  dlg.style.scrollPaddingBottom = `${foot?.offsetHeight ?? 0}px`
}

const SIZE = {
  normal: 'w-[min(560px,calc(100vw-32px))]',
  wide: 'w-[min(760px,calc(100vw-32px))]',
  full: 'h-[calc(100dvh-32px)] w-[min(1120px,calc(100vw-32px))]',
}

/**
 * A native `<dialog>` opened with `showModal()`: the page behind it is inert, the focus stays inside, Esc and a
 * click on the backdrop close it. `TITLE`, `META`, `HEAD` and `FOOT`, exported next to it, are the class strings for
 * its heading, the line under the heading, a heading row that stays in view and the button row. The element marked
 * `data-autofocus` takes the focus when the dialog opens; without one, the first control does.
 */
export function Modal({
  open,
  onClose,
  label,
  size = 'normal',
  top = false,
  anchor,
  title,
  closeLabel,
  titleSize,
  meta,
  actions,
  head,
  focusClose,
  footer,
  children,
}: Props) {
  const titleId = useId()
  const titled = title !== undefined
  const place = top ? 'mx-auto mt-[12vh] mb-auto' : 'm-auto'
  const backdrop = anchor
    ? 'backdrop:bg-[rgb(10_16_30/0.12)]'
    : 'backdrop:bg-[rgb(10_16_30/0.45)] backdrop:backdrop-blur-[2px]'
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dlg = ref.current
    if (!dlg) return
    if (open && !dlg.open) {
      dlg.showModal()
      // The platform's `autofocus`, which React does not render: its own `autoFocus` focuses before `showModal()`,
      // and showing the dialog then moves the focus to the first control.
      const wanted = dlg.querySelector<HTMLElement>('[data-autofocus]')
      if (wanted) wanted.focus()
      // With a head, the first control in the document is its close button, which should not take the focus.
      else if (titled) dlg.querySelector<HTMLElement>(`[data-modal-body] :is(${CONTROL}):not(:disabled)`)?.focus()
    }
    if (!open && dlg.open) dlg.close()
  }, [open, titled])

  // A dialog that changes size starts again at its top: a row that sticks in one size scrolls away in the other.
  useLayoutEffect(() => {
    ref.current?.scrollTo({ top: 0 })
  }, [size])

  const latestAnchor = useRef(anchor)
  // After every render: the element moves when the event it shows is edited, and the dialog changes height.
  useLayoutEffect(() => {
    latestAnchor.current = anchor
    if (!ref.current || !open) return
    placeBeside(ref.current, anchor?.() ?? null)
    padStickyRows(ref.current)
  })
  useEffect(() => {
    const dlg = ref.current
    if (!dlg || !open) return undefined
    const settle = () => {
      placeBeside(dlg, latestAnchor.current?.() ?? null)
      padStickyRows(dlg)
    }
    const resized = new ResizeObserver(settle)
    resized.observe(dlg)
    // The body too: a heading that wraps on a narrower window makes its row taller without resizing the dialog.
    if (dlg.firstElementChild) resized.observe(dlg.firstElementChild)
    window.addEventListener('resize', settle)
    // Capturing: the page and the panes inside it scroll under an open dialog.
    window.addEventListener('scroll', settle, true)
    return () => {
      resized.disconnect()
      window.removeEventListener('resize', settle)
      window.removeEventListener('scroll', settle, true)
    }
  }, [open])

  // Browsers without `closedby` (Safari) get the backdrop click by hand: a click whose target is the dialog
  // itself and that lands outside its box.
  function backdropClick(e: MouseEvent<HTMLDialogElement>) {
    const dlg = ref.current
    if (!dlg || 'closedBy' in HTMLDialogElement.prototype || e.target !== dlg) return
    const box = dlg.getBoundingClientRect()
    const inside = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom
    if (!inside) dlg.close()
  }

  return (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- the keyboard path is the native Esc; the click covers only the backdrop
    <dialog
      ref={ref}
      // React's types do not know the attribute yet
      {...{ closedby: 'any' }}
      aria-label={titled ? undefined : label}
      aria-labelledby={titled ? titleId : undefined}
      // m-auto / mx-auto: Tailwind's reset zeroes the margin that centers a modal dialog
      className={`lc-layer ${SIZE[size]} ${place} ${backdrop} max-h-[calc(100dvh-32px)] overflow-y-auto rounded-2xl border border-line bg-surface text-ink shadow-[0_24px_60px_rgb(10_16_30/0.25)]`}
      onClose={onClose}
      onClick={backdropClick}
    >
      <div className={`px-[22px] py-5 ${size === 'full' ? 'h-full' : ''}`}>
        {titled ? (
          <div data-modal-head className={HEAD}>
            <div className="flex items-start gap-2">
              <h2 id={titleId} className={titleSize === 'large' ? BIG_TITLE : `${TITLE} min-w-0 flex-1 break-words`}>
                {title}
              </h2>
              {actions}
              <button
                type="button"
                className={`${CLOSE} shrink-0`}
                aria-label={closeLabel}
                data-tip={closeLabel}
                data-autofocus={focusClose ? '' : undefined}
                onClick={() => ref.current?.close()}
              >
                <X size={18} />
              </button>
            </div>
            {meta === undefined ? null : <div className={META}>{meta}</div>}
            {head}
          </div>
        ) : null}
        <div data-modal-body className="contents">
          {children}
        </div>
        {footer === undefined ? null : (
          <div data-modal-foot className={`${FOOT} max-md:*:min-h-11 max-md:*:flex-1`}>
            {footer}
          </div>
        )}
      </div>
    </dialog>
  )
}
