import type { ReactNode } from 'react'

interface Props {
  /** The share of the block still to run, 0…1: the thick arc, which shortens */
  left: number
  /** The share of the session done, 0…1: the thin arc inside, which grows */
  session: number
  /** Work is drawn in the course's colour, a rest in the colour of what is done */
  tone: 'work' | 'rest'
  /** Sizes the ring; it is a square */
  className?: string | undefined
  /** Shown in the middle: the digits */
  children?: ReactNode
}

const OUTER = 46
const INNER = 39.5
const part = (value: number, radius: number) => {
  const length = 2 * Math.PI * radius
  return `${Math.max(0, Math.min(1, value)) * length} ${length}`
}

/**
 * A ring that runs out with the block, around the digits, with the session as a thin arc inside it. Set the course's
 * colour on a parent with `calendarColor()`. The arcs are a picture only: the page says the time in words.
 */
export function CountdownRing({ left, session, tone, className = '', children }: Props) {
  return (
    <div className={`relative grid aspect-square place-items-center ${className}`}>
      <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 size-full -rotate-90">
        <circle cx="50" cy="50" r={OUTER} fill="none" strokeWidth="5" className="stroke-line-soft" />
        {/* A round cap would draw a dot at zero. */}
        {left > 0 && (
          <circle
            data-arc="block"
            cx="50"
            cy="50"
            r={OUTER}
            fill="none"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={part(left, OUTER)}
            className={tone === 'rest' ? 'stroke-done' : 'stroke-cal'}
          />
        )}
        <circle cx="50" cy="50" r={INNER} fill="none" strokeWidth="1.5" className="stroke-line-soft" />
        {session > 0 && (
          <circle
            data-arc="session"
            cx="50"
            cy="50"
            r={INNER}
            fill="none"
            strokeWidth="1.5"
            strokeDasharray={part(session, INNER)}
            className="stroke-muted"
          />
        )}
      </svg>
      <div className="relative min-w-0">{children}</div>
    </div>
  )
}
