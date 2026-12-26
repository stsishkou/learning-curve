import type { ReactNode } from 'react'

import { useCardView } from '../lib'
import { DISCLOSURE } from './data-table'

/** What a chart draws, as text under it: folded behind its line on the page, open where the card is large. */
export function TableUnder({ title, children }: { title: string; children: ReactNode }) {
  const { large } = useCardView()
  if (large) {
    return (
      <section className="mt-5 text-[0.8125rem]">
        <h3 className="mb-1.5 text-[0.875rem] font-semibold">{title}</h3>
        {children}
      </section>
    )
  }
  return (
    <details className="mt-3 text-[0.8125rem]">
      <summary className={DISCLOSURE}>{title}</summary>
      <div className="mt-2">{children}</div>
    </details>
  )
}
