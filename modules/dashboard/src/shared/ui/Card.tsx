import type { ReactNode } from 'react'

interface Props {
  title: string
  /** The card's place on the page, for a link that scrolls to it */
  id?: string | undefined
  /** One line under the title that says how to read the chart */
  hint?: string | undefined
  /** A `Hint` mark shown after the title while the help mode is on */
  help?: ReactNode
  /** Shown opposite the title, such as a legend */
  aside?: ReactNode
  className?: string
  children: ReactNode
}

export function Card({ id, title, hint, help, aside, className = '', children }: Props) {
  return (
    <section
      id={id}
      className={`min-w-0 scroll-mt-20 rounded-2xl border border-line bg-surface p-4 target:border-focus md:p-5 ${className}`}
    >
      <div className="mb-3 flex flex-wrap items-start gap-x-4 gap-y-2">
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
      {children}
    </section>
  )
}
