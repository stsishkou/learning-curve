import type { ReactNode } from 'react'

import { useCardView, type CardName } from '../lib'
import { DISCLOSURE } from './data-table'
import { ExpandCard } from './ExpandCard'

interface Props {
  name: CardName
  title: string
  /** After the title on the folded line */
  note?: ReactNode
  children: ReactNode
}

/** A card that is one table: a line on the page until opened there, the table at once where it is opened large. */
export function FoldedCard({ name, title, note, children }: Props) {
  const { large } = useCardView()
  if (large) return children
  return (
    <div className="relative min-w-0">
      <details className="rounded-2xl border border-line bg-surface px-4 py-3 md:px-5">
        <summary className={`${DISCLOSURE} mr-10 text-[0.875rem]`}>
          {title} {note}
        </summary>
        {children}
      </details>
      {/* Beside the line, not in it: a button inside a summary is lost to a screen reader. */}
      <div className="absolute top-4 right-4 md:right-5">
        <ExpandCard name={name} title={title} />
      </div>
    </div>
  )
}
