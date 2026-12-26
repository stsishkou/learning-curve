import type { ReactNode } from 'react'

import { useCardView, type CardName } from '../lib'
import { ExpandCard } from './ExpandCard'

interface Props {
  title: string
  /** The card's place on the page, for a link that scrolls to it */
  id?: string | undefined
  /** Present on a card that opens large: its name in the address */
  name?: CardName | undefined
  /** One line under the title that says how to read the chart */
  hint?: string | undefined
  /** A `Hint` mark shown after the title while the help mode is on */
  help?: ReactNode
  /** Shown opposite the title, such as a legend */
  aside?: ReactNode
  className?: string
  children: ReactNode
}

export function Card({ id, name, title, hint, help, aside, className = '', children }: Props) {
  const { large } = useCardView()
  if (large) {
    // The dialog draws the frame and the title; the card's `id` stays with the one on the page.
    return (
      <div className={`min-w-0 ${className}`}>
        <div className="mb-3 flex flex-wrap items-start gap-x-4 gap-y-2">
          <p className="flex min-w-[min(100%,260px)] flex-1 items-center gap-2 text-[0.8125rem] text-muted">
            {hint}
            {help}
          </p>
          {aside}
        </div>
        {children}
      </div>
    )
  }
  return (
    <section
      id={id}
      className={`min-w-0 scroll-mt-20 rounded-2xl border border-line bg-surface p-4 target:border-focus md:p-5 ${className}`}
    >
      <div className="mb-3 flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-start gap-x-4 gap-y-2">
          <div className="min-w-[min(100%,260px)] flex-1">
            {/* A card stands under its section's heading on the page. */}
            <h3 className="flex items-center gap-2 text-[0.9375rem]/[1.3] font-semibold">
              {title}
              {help}
            </h3>
            {hint && <p className="mt-0.5 text-[0.78125rem] text-muted">{hint}</p>}
          </div>
          {aside}
        </div>
        <ExpandCard name={name} title={title} />
      </div>
      {children}
    </section>
  )
}
