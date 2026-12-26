import type { ReactNode } from 'react'

/** A number or a date that opens the sessions behind it; plain text where nothing can show them. */
export function SessionsLink({
  label,
  onOpen,
  children,
}: {
  /** The accessible name: the text itself, and of what */
  label: string
  onOpen: (() => void) | undefined
  children: ReactNode
}) {
  if (!onOpen) return children
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={label}
      className="hit text-left text-focus hover:underline"
      onClick={onOpen}
    >
      {children}
    </button>
  )
}
