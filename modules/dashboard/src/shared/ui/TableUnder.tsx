import type { ReactNode } from 'react'

import { DISCLOSURE } from './data-table'

/** What a chart draws, as text under it: folded behind its line on the page. */
export function TableUnder({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="mt-3 text-[0.8125rem]">
      <summary className={DISCLOSURE}>{title}</summary>
      <div className="mt-2">{children}</div>
    </details>
  )
}
