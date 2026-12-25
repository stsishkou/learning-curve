import { m } from '@lc/i18n/messages'
import { Button } from '@lc/ui'

interface Props {
  /** The name of the sick leave that ended yesterday */
  name: string
  busy: boolean
  /** Why the day could not be added, when storing it failed */
  error: string | null
  /** Adds today to the sick leave */
  onStill: () => void
  /** The person is well: the question goes away */
  onBack: () => void
}

/**
 * Asks, the day after a sick leave ended, whether it goes on: one press adds today to it and moves today's sessions
 * past it. A spell marked for two days often takes four, and nobody opens a dialog to say so.
 */
export function SickBar({ name, busy, error, onStill, onBack }: Props) {
  return (
    <div
      data-sick
      className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-[0.84375rem]"
    >
      {/* Only the words are read when they change: a region round the buttons would read them too. */}
      <span className="min-w-0 flex-1" role="status">
        {m.sick_bar({ name })}
        {error && <span className="block text-today-ink">{m.save_failed({ reason: error })}</span>}
      </span>
      <Button type="button" onClick={onBack}>
        {m.sick_bar_back()}
      </Button>
      {/* A question among others on the attention row, so as loud as its other answer. */}
      <Button type="button" disabled={busy} onClick={onStill}>
        {m.sick_bar_still()}
      </Button>
    </div>
  )
}
