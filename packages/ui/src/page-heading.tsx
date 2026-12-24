import type { ReactNode } from 'react'

interface Props {
  /** The plan's name, as the heading the page uses for it */
  title: ReactNode
  /** One line about the plan under the name's weight, beside it */
  summary?: ReactNode | undefined
  /** Controls that belong to the heading and sit right after the summary */
  children?: ReactNode | undefined
  /** The page's own controls, at the right end of the row */
  actions?: ReactNode | undefined
}

/** The classes of the plan's name, as a heading of any level. */
export const PAGE_TITLE = 'text-[1.375rem]/[1.2] font-semibold tracking-[-0.01em]'

/**
 * The top of a page: what plan this is, one line about it and the page's own controls, in one row that wraps on a
 * narrow screen. Put it first in the page container, under the app's bar.
 */
export function PageHeading({ title, summary, children, actions }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 print:hidden">
      {title}
      {summary && <p className="text-[0.875rem] text-muted">{summary}</p>}
      {children}
      {/* Beside the name, controls up to 38px tall overhang the row instead of growing it: a taller row would centre
          the name lower and push the page down, so the heading would jump between pages. On a phone they wrap under
          the summary, where an overhang would crowd it. */}
      {actions && <div className="ml-auto flex flex-wrap items-center justify-end gap-2 md:-my-1.5">{actions}</div>}
    </div>
  )
}
