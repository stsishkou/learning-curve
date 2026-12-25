import { m } from '@lc/i18n/messages'

interface Props {
  /** No room for the word: it is said only to a screen reader */
  compact?: boolean | undefined
  className?: string | undefined
}

/**
 * A session ended on the study day still under way, not ticked yet: «ждёт отметки» in grey where the word for missed
 * would stand. It is not red: the person may be finishing it or about to tick it, and red is kept for a day that ended.
 */
export function WaitingMark({ compact = false, className = '' }: Props) {
  return (
    <span className={`text-muted-ink ${compact ? 'sr-only' : 'text-[max(0.75rem,0.85em)]'} ${className}`} data-waiting>
      {m.waiting_mark()}
    </span>
  )
}
