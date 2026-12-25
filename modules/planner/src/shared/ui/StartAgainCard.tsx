import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import type { StartAgainOffer } from '@lc/plan-domain/insights'
import { Button, X } from '@lc/ui'

interface Props {
  offer: StartAgainOffer
  /** Shows the new plan before anything is stored */
  onStart: () => void
  /** Opens the sessions not marked, to tick what was done; absent where that is not offered */
  onMark?: (() => void) | undefined
  /** Opens the compared options of Catch-up */
  onOther: () => void
  onDismiss: () => void
}

/**
 * One calm way back after a missed stretch (PL-again-calm): no count, no red, one primary press; the other ways
 * stay a plain button away.
 */
export function StartAgainCard({ offer, onStart, onMark, onOther, onDismiss }: Props) {
  return (
    <section
      aria-labelledby="start-again-title"
      data-start-again
      className="mb-3 rounded-xl border border-line bg-surface px-3.5 py-3 text-[0.84375rem]"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 id="start-again-title" className="text-[0.90625rem] font-semibold">
            {m.start_again_title()}
          </h2>
          <p className="mt-1 text-muted">
            {m.start_again_body({ date: offer.finish === null ? '' : fmtDay(offer.finish) })}
          </p>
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
        <Button primary className="max-md:hit-44" onClick={onStart}>
          {m.start_again_go()}
        </Button>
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
