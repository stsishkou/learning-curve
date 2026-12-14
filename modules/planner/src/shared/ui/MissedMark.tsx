import { m } from '@lc/i18n/messages'

interface Props {
  /** No room for the word: the ring alone, and the word only for a screen reader */
  compact?: boolean | undefined
  className?: string | undefined
}

/**
 * A session nobody ticked done or skipped after its end: a red hollow ring and «не отмечено». It is the one loud past
 * state, so it is the one drawn in red; done and skipped stay quiet.
 */
export function MissedMark({ compact = false, className = '' }: Props) {
  return (
    <span className={`inline-flex items-center gap-1 align-baseline text-today-ink ${className}`} data-missed>
      <i aria-hidden className="inline-block size-[0.75em] flex-none rounded-full border-[1.5px] border-current" />
      <span className={compact ? 'sr-only' : 'text-[0.85em] font-medium'}>{m.missed()}</span>
    </span>
  )
}
