import { useEffect, useId, useLayoutEffect, useRef, type MouseEvent, type ReactNode } from 'react'

import { X } from './icons'

const TITLE = 'mb-1 text-[1.125rem]/[1.3] font-semibold'
const META = 'flex flex-wrap items-center gap-2 text-[0.84375rem] text-muted'
// The button row stays in view at the bottom of a dialog that scrolls. It reaches over the padding of the dialog's
// body (22px across, 20px below), so it has to be the body's last element. While something is scrolled under it
// (`data-over`), a line and a shadow mark its edge: a faded edge let half a row and a list's frame show through right
// above the buttons. A dialog that does not scroll looks as it would without it.
const OVER = 'border-transparent bg-surface data-over:border-line'
const FOOT = `sticky bottom-0 z-10 -mx-[22px] mt-1.5 -mb-5 flex flex-wrap justify-end gap-2 border-t ${OVER} px-[22px] pt-3 pb-5 data-over:shadow-[0_-10px_14px_-12px_rgb(10_16_30/0.28)]`
// Its mirror at the top, for a heading row that stays in view: the body's first element, reaching over the padding
// above (20px), its lower edge marked the same way.
const HEAD = `sticky top-0 z-10 -mx-[22px] -mt-5 border-b ${OVER} px-[22px] pt-5 pb-3 data-over:shadow-[0_10px_14px_-12px_rgb(10_16_30/0.28)]`
// On a phone the title and the × keep the first line, and the actions take a line of their own under them.
const ACTIONS = 'flex items-start gap-2 empty:hidden max-md:order-last max-md:basis-full max-md:flex-wrap'
// On a phone every button and link is a 44 px target, a group or a line of text takes a row of its own, and the
// buttons and links share the rest.
const FOOT_PHONE =
  'max-md:*:flex-1 max-md:[&>:not(button,a)]:basis-full max-md:[&_:is(button,a)]:min-h-11 max-md:[&_a]:flex max-md:[&_a]:items-center max-md:[&_a]:justify-center'

const CLOSE =
  'grid size-8 max-md:size-11 place-items-center rounded-lg text-muted transition-colors duration-150 hover:bg-surface-2 hover:text-ink'
const BIG_TITLE = 'mb-1 min-w-0 flex-1 break-words text-[1.375rem]/[1.3] font-semibold'
// Lifts the × by half of what it is taller than the title's first line (23.4 px, large 28.6 px), so it sits on it.
const CLOSE_ON_LINE = { normal: '-mt-1 max-md:-mt-2.5', large: '-mt-0.5 max-md:-mt-2' }
const CONTROL = 'button, [href], input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])'

interface Props {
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
  /** The parent owns it: the dialog follows this value and never closes on its own account */
  open: boolean
  /** Called when the person closes the dialog with Esc or a click on the backdrop: set `open` to false here */
  onClose: () => void
  /**
   * `wide` for dialogs that hold a list or a comparison, `full` for a document at a reading width, as tall as the
   * window, `window` for a chart: the whole window, edge to edge on a phone
   */
  size?: 'normal' | 'wide' | 'full' | 'window'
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

/**
 * Pads the dialog body's scrolling by the rows that stick to its top and bottom (the head and the footer), as the theme
 * pads the page by its sticky bars: a control reached with Tab is scrolled clear of them. Without it, a control half
 * under a row counts as in view and stays there. It also marks each row that has something scrolled under it.
 */
function padStickyRows(dlg: HTMLDialogElement) {
  const body = dlg.querySelector<HTMLElement>('[data-modal-scroll]')
  const head = dlg.querySelector<HTMLElement>('[data-modal-head]')
  const foot = dlg.querySelector<HTMLElement>('[data-modal-foot]')
  if (!body) return
  body.style.scrollPaddingTop = `${head?.offsetHeight ?? 0}px`
  body.style.scrollPaddingBottom = `${foot?.offsetHeight ?? 0}px`
  head?.toggleAttribute('data-over', body.scrollTop > 0)
  foot?.toggleAttribute('data-over', body.scrollTop + body.clientHeight < body.scrollHeight - 1)
}

const SIZE = {
  normal: 'w-[min(560px,calc(100vw-32px))]',
  wide: 'w-[min(760px,calc(100vw-32px))]',
  full: 'h-[calc(100dvh-32px)] w-[min(1120px,calc(100vw-32px))]',
  window:
    'h-dvh max-h-none w-screen max-w-none max-md:rounded-none max-md:border-0 max-md:pt-[env(safe-area-inset-top,0px)] max-md:pb-[env(safe-area-inset-bottom,0px)] md:h-[calc(100dvh-32px)] md:w-[calc(100vw-32px-env(safe-area-inset-left,0px)-env(safe-area-inset-right,0px))]',
}

/**
 * A native `<dialog>` opened with `showModal()`: the page behind it is inert, the focus stays inside, Esc and a
 * click on the backdrop close it. It draws the frame: a head that stays in view (the `title` as `h2`, `meta`,
 * `actions`, a × that closes the dialog, then `head`), the body, and the `footer` button row that stays in view at
 * the bottom. When the dialog opens, the element marked `data-autofocus` takes the focus; without one, the first
 * control of the body does, never the × (unless `focusClose`).
 */
export function Modal({
  open,
  onClose,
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
  const place = top ? 'mx-auto mt-[12vh] mb-auto' : 'm-auto'
  const backdrop = anchor
    ? 'backdrop:bg-[rgb(10_16_30/0.12)]'
    : 'backdrop:bg-[rgb(10_16_30/0.45)] backdrop:backdrop-blur-[2px]'
  const ref = useRef<HTMLDialogElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const dlg = ref.current
    if (!dlg) return
    if (open && !dlg.open) {
      dlg.showModal()
      // The platform's `autofocus`, which React does not render: its own `autoFocus` focuses before `showModal()`,
      // and showing the dialog then moves the focus to the first control.
      const wanted = dlg.querySelector<HTMLElement>('[data-autofocus]')
      if (wanted) wanted.focus()
      // The first control in the document is the close button, which should not take the focus.
      else dlg.querySelector<HTMLElement>(`[data-modal-body] :is(${CONTROL}):not(:disabled)`)?.focus()
    }
    if (!open && dlg.open) dlg.close()
  }, [open])

  // A dialog that changes size starts again at its top: a row that sticks in one size scrolls away in the other.
  useLayoutEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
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
    // The content too: a heading that wraps on a narrower window makes its row taller without resizing the dialog.
    if (content.current) resized.observe(content.current)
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
      aria-labelledby={titleId}
      // m-auto / mx-auto: Tailwind's reset zeroes the margin that centers a modal dialog
      // max-h: the browser's own is shorter than the body's, and the button row would hang below the frame
      className={`lc-layer ${SIZE[size]} ${place} ${backdrop} ${size === 'window' ? '' : 'max-h-[calc(100dvh-32px)]'} overflow-visible rounded-2xl border border-line bg-surface text-ink shadow-[0_24px_60px_rgb(10_16_30/0.25)]`}
      onClose={onClose}
      onClick={backdropClick}
    >
      {/*
        The body scrolls, not the dialog: a calendar or a list opened from a field inside is drawn whole. The padding
        is inside the scroller, never on it: a sticky row stops at its scroller's padding, and the rows must meet the
        frame's edges to hide what scrolls under them.
      */}
      <div
        ref={scroller}
        data-modal-scroll
        className={`overflow-y-auto rounded-[inherit] ${size === 'window' ? 'h-full' : 'max-h-[calc(100dvh-34px)]'} ${size === 'full' ? 'h-full' : ''}`}
      >
        <div ref={content} className={`px-[22px] py-5 ${size === 'full' ? 'flex h-full flex-col' : ''}`}>
          <div data-modal-head className={HEAD}>
            <div className="flex items-start gap-2 max-md:flex-wrap">
              <h2 id={titleId} className={titleSize === 'large' ? BIG_TITLE : `${TITLE} min-w-0 flex-1 break-words`}>
                {title}
              </h2>
              {actions === undefined ? null : <div className={ACTIONS}>{actions}</div>}
              <button
                type="button"
                className={`${CLOSE} ${CLOSE_ON_LINE[titleSize ?? 'normal']} shrink-0`}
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
          <div data-modal-body className="contents">
            {children}
          </div>
          {footer === undefined ? null : (
            <div data-modal-foot className={`${FOOT} ${FOOT_PHONE}`}>
              {footer}
            </div>
          )}
        </div>
      </div>
    </dialog>
  )
}
