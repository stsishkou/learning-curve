import { m } from '@lc/i18n/messages'
import type { Plan } from '@lc/plan-domain'
import type { WayBack } from '@lc/plan-domain/insights'
import { Button, X } from '@lc/ui'

import { outlookWords } from './outlook-words'

interface Props {
  plan: Plan
  /** Minsk wall-clock ms */
  now: number
  offer: WayBack
  /** Shows the new plan before anything is stored */
  onStart: () => void
  /** Opens the sessions not marked, to tick what was done; absent where that is not offered */
  onMark?: (() => void) | undefined
  /** Opens the compared options of Catch-up */
  onOther: () => void
  onDismiss: () => void
  className?: string
}

/**
 * The one answer to sessions left unmarked (PL-back-calm): what the recommended way moves and what it does to the
 * deadline, no red, one primary press; the other ways stay a plain button away.
 */
export function WayBackCard({ plan, now, offer, onStart, onMark, onOther, onDismiss, className = 'mb-3' }: Props) {
  const { way, stretch, missed } = offer
  return (
    <section
      aria-labelledby="way-back-title"
      data-way-back={way?.id ?? ''}
      className={`rounded-xl border border-line bg-surface px-3.5 py-3 text-[0.84375rem] ${className}`}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 id="way-back-title" className="text-[0.90625rem] font-semibold">
            {stretch ? m.start_again_title() : m.overdue({ count: missed })}
          </h2>
          {way && (
            <p className="mt-1 text-muted">
              {stretch && `${m.way_back_fine()} `}
              {way.id === 'squeeze' ? m.way_back_squeeze() : m.way_back_push()}{' '}
              <span className="text-ink">{outlookWords(plan, way.outlook, now)}</span> {m.way_back_unstored()}
            </p>
          )}
        </div>
        <button
          type="button"
          className="grid place-items-center text-muted hover:text-ink max-md:hit-44"
          aria-label={m.close()}
          onClick={onDismiss}
        >
          <X size={16} aria-hidden />
        </button>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
        {way && (
          <Button primary className="max-md:hit-44" onClick={onStart}>
            {m.start_again_go()}
          </Button>
        )}
        {onMark && (
          <button type="button" className="font-semibold text-focus hover:underline max-md:hit-44" onClick={onMark}>
            {m.start_again_mark()}
          </button>
        )}
        <button type="button" className="font-semibold text-focus hover:underline max-md:hit-44" onClick={onOther}>
          {m.start_again_other()}
        </button>
      </div>
    </section>
  )
}
