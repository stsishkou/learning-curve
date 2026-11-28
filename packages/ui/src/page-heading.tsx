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
export const PAGE_TITLE = 'text-[22px]/[1.2] font-semibold tracking-[-0.01em]'

/**
 * The top of a page: what plan this is, one line about it and the page's own controls, in one row that wraps on a
 * narrow screen. Put it first in the page container, under the app's bar.
 */
export function PageHeading({ title, summary, children, actions }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 print:hidden">
      {title}
      {summary && <p className="text-[14px] text-muted">{summary}</p>}
      {children}
      {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
    </div>
  )
}
