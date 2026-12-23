import { m } from '@lc/i18n/messages'
import { CircleAlert } from '@lc/ui'

interface Props {
  /** No room for the word: the ring alone, and the word only for a screen reader */
  compact?: boolean | undefined
  className?: string | undefined
}

/**
 * A session nobody ticked done or skipped after its end: a red ring with «!» in it and «не отмечено». It is the one
 * loud past state, so it is the one drawn in red; done and skipped stay quiet. The «!» is there because a colour alone
 * can be near a course's: a skipped chip's hollow dot in a red course would otherwise look the same.
 */
export function MissedMark({ compact = false, className = '' }: Props) {
  return (
    <span
      className={`inline-flex items-center gap-1 align-baseline text-today-ink ${className}`}
      data-missed
      data-red="missed"
    >
      <CircleAlert aria-hidden strokeWidth={2.5} className="size-[1em] flex-none" />
      <span className={compact ? 'sr-only' : 'text-[max(0.75rem,0.85em)] font-medium'}>{m.missed()}</span>
    </span>
  )
}
