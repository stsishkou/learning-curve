import { m } from '@lc/i18n/messages'
import { ChevronDown } from '@lc/ui'
import { useState, type ReactNode } from 'react'

interface Props {
  /** What each notice says, in the order they are shown */
  titles: string[]
  /** The notices themselves */
  children: ReactNode
}

/**
 * Several things waiting for an answer take one line above the calendar until it is opened, so they never stand
 * between the calendar and its controls as a stack of bars. One alone is shown as it is.
 */
export function NoticeFold({ titles, children }: Props) {
  const [open, setOpen] = useState(false)
  if (titles.length < 2) return children
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        className="mb-3 flex w-full items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-left text-[13.5px] hover:bg-surface-2"
        onClick={() => setOpen(!open)}
      >
        <span className="flex-none font-semibold">{m.notices_waiting({ count: titles.length })}</span>
        <span className="min-w-0 flex-1 truncate text-muted">{titles.join(' · ')}</span>
        <ChevronDown size={16} aria-hidden className={`flex-none text-muted ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && children}
    </>
  )
}
