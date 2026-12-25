import { m } from '@lc/i18n/messages'
import type { PlanEvent } from '@lc/plan-domain'
import { Button } from '@lc/ui'

interface Props {
  /** Time away kept in a course's calendar */
  events: readonly PlanEvent[]
  /** What «Личное» is called now */
  personal: string
  busy: boolean
  /** Why the move failed, when it did */
  error: string | null
  /** Moves every one of them to «Личное» */
  onMove: () => void
  /** Leaves them where they are; they are not offered again */
  onKeep: () => void
}

/**
 * Offers to move time away found in a course's calendar to «Личное», where it is never study and never goes with the
 * course. Nothing moves until the person says so.
 */
export function AwayElsewhereBar({ events, personal, busy, error, onMove, onKeep }: Props) {
  return (
    <div
      data-away-elsewhere
      className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-[0.84375rem]"
      role="status"
    >
      <span className="min-w-0 flex-1">
        {m.away_elsewhere_bar({ count: events.length })}
        <span className="block truncate text-muted">{events.map((e) => e.title).join(', ')}</span>
        {error && <span className="block text-today-ink">{m.save_failed({ reason: error })}</span>}
      </span>
      <Button type="button" onClick={onKeep}>
        {m.away_elsewhere_keep()}
      </Button>
      <Button primary type="button" disabled={busy} onClick={onMove}>
        {m.away_elsewhere_move({ name: personal })}
      </Button>
    </div>
  )
}
