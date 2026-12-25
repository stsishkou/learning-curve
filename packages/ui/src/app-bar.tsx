import { useEffect, useRef, type ReactNode } from 'react'

import { PAGE_WIDTH } from './page-width'
import { stickyTop } from './sticky-top'

/** Width of the fade at the end of the sections row on a phone, px: a link is brought clear of it */
const FADE = 24

interface Props {
  /** Accessible name of the navigation, e.g. "Sections" */
  label: string
  /** The links to the sections of the app, the current one marked `aria-current="page"` */
  nav: ReactNode
  /** The buttons every page has, at the end of the bar */
  children?: ReactNode
}

/**
 * The bar across the top of every page: the sections of the app, then the buttons that work on any page. It stays
 * while the page scrolls, and its height and place do not depend on what it holds, so moving between the sections
 * does not move it. Its row is as wide as the pages and padded as they are (`PAGE_WIDTH`, `px-3 md:px-5`):
 * the first tab starts where a page's content starts.
 */
export function AppBar({ label, nav, children }: Props) {
  const row = useRef<HTMLElement>(null)
  // On a phone the sections scroll under the buttons: the current one is brought into the part that shows.
  useEffect(() => {
    const current = row.current?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!row.current || !current) return
    const hidden = current.offsetLeft + current.offsetWidth - row.current.clientWidth
    if (current.offsetLeft < row.current.scrollLeft) row.current.scrollLeft = current.offsetLeft
    // Clear of the fade where it fits; a link wider than what shows starts at the row's start.
    else if (hidden > row.current.scrollLeft) row.current.scrollLeft = Math.min(current.offsetLeft, hidden + FADE)
  })
  // The fade says there is more to scroll: a row whose sections fit shows its last one whole.
  useEffect(() => {
    const el = row.current
    if (!el) return undefined
    const mark = () => el.toggleAttribute('data-overflow', el.scrollWidth > el.clientWidth)
    const sizes = new ResizeObserver(mark)
    sizes.observe(el)
    for (const child of el.children) sizes.observe(child)
    return () => sizes.disconnect()
  }, [nav])
  return (
    <header
      ref={stickyTop}
      className="sticky top-0 z-20 border-b border-line-soft bg-bg/90 backdrop-blur-md print:hidden"
    >
      <div className={`${PAGE_WIDTH} flex h-13 items-center gap-2 px-3 md:px-5`}>
        {/* Scrolls sideways on a phone rather than push the page wider than the screen; from md up it keeps its sections whole and
            what comes next gives way. */}
        <nav
          ref={row}
          aria-label={label}
          className="relative -my-1 flex min-w-0 flex-1 [scrollbar-width:none] gap-1.5 overflow-x-auto py-1 max-md:gap-0.5 max-md:data-overflow:[mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)] md:flex-none md:overflow-visible"
        >
          {nav}
        </nav>
        {children && (
          <div className="ml-auto flex items-center gap-2 max-md:flex-none md:min-w-0 md:shrink">{children}</div>
        )}
      </div>
    </header>
  )
}
