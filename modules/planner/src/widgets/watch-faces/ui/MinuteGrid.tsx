interface Props {
  /** Minutes of the session's earlier sittings: they come first */
  before?: number | undefined
  /** Minutes on the stopwatch */
  run: number
  /** Minutes planned for this sitting */
  planned: number
  /** The minute of this sitting after which the next break falls */
  breakAt?: number | undefined
  className?: string | undefined
}

/** Squares past the plan that are drawn: a longer overrun is told in words, not in rows */
const OVER_CAP = 60

const TONE = {
  before: 'bg-[color-mix(in_srgb,var(--c)_55%,var(--surface))]',
  done: 'bg-cal',
  now: 'bg-cal/45',
  left: 'shadow-[inset_0_0_0_1px_var(--line)]',
  over: 'bg-today',
}

/**
 * The session as squares, one a minute: the earlier sittings, the minutes worked, the one under way, the ones left,
 * and in red the minutes over the plan. It changes once a minute, so nothing moves while one works. Set the course's
 * colour on a parent with `calendarColor()`. It is a picture only (`aria-hidden`): the page says the time in words.
 */
export function MinuteGrid({ before = 0, run, planned, breakAt, className = '' }: Props) {
  const earlier = Math.round(before)
  const plan = Math.max(1, Math.round(planned))
  const over = Math.min(OVER_CAP, Math.max(0, Math.ceil(run - plan)))
  const marked = breakAt === undefined || breakAt >= plan ? -1 : earlier + Math.ceil(breakAt) - 1
  const tone = (i: number): keyof typeof TONE => {
    if (i < earlier) return 'before'
    const minute = i - earlier
    if (minute >= plan) return 'over'
    return minute + 1 <= run ? 'done' : minute < run ? 'now' : 'left'
  }
  const total = earlier + plan + over
  return (
    <div
      aria-hidden
      className={`grid justify-center gap-[3px] ${className}`}
      // Rows of twenty read as thirds of an hour; a long session takes rows of thirty to stay short.
      style={{ gridTemplateColumns: `repeat(${earlier + plan > 60 ? 30 : 20}, minmax(0, var(--cell, 8px)))` }}
    >
      {Array.from({ length: total }, (_, i) => (
        <i
          key={i}
          data-minute={tone(i)}
          data-break={i === marked || undefined}
          className={`block aspect-square rounded-[1px] ${TONE[tone(i)]} ${i === marked ? 'outline-2 outline-offset-1 outline-done' : ''}`}
        />
      ))}
    </div>
  )
}
