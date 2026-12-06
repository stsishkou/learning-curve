import { m } from '@lc/i18n/messages'
import { Button } from '@lc/ui'

interface Props {
  /** How many sessions the change moves */
  count: number
  busy: boolean
  /** Why the change could not be stored, when storing it failed */
  error: string | null
  onApply: () => void
  onDiscard: () => void
}

/**
 * Stands over the calendar while a change is shown there before it is stored: it says nothing is stored yet, and
 * stores the change or drops it.
 */
export function ProposalBar({ count, busy, error, onApply, onDiscard }: Props) {
  return (
    <div
      data-proposal
      className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-focus bg-[color-mix(in_srgb,var(--focus)_8%,var(--surface))] px-3.5 py-2 text-[13.5px]"
      role="status"
    >
      <span className="min-w-0 flex-1">
        {m.proposal_bar({ count })}
        {error && <span className="block text-today-ink">{m.proposal_failed({ reason: error })}</span>}
      </span>
      <Button type="button" onClick={onDiscard}>
        {m.timeline_discard()}
      </Button>
      <Button primary type="button" disabled={busy} onClick={onApply}>
        {m.reschedule_apply()}
      </Button>
    </div>
  )
}
