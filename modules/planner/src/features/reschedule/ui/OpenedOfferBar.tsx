import { m } from '@lc/i18n/messages'
import { X } from '@lc/ui'

interface Props {
  /** The days opened, as text: one day, or the first and the last */
  days: string
  count: number
  /** Opens the re-balance from the first of the days, with its preview; nothing is moved until Apply there */
  onRebalance: () => void
  onDismiss?: (() => void) | undefined
  className?: string | undefined
}

/** After days were opened for study, says that nothing moved and offers the re-balance that can use them (TA-opened-offer). */
export function OpenedOfferBar({ days, count, onRebalance, onDismiss, className = '' }: Props) {
  return (
    <div
      className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-[13.5px] ${className}`}
      data-opened-offer
    >
      <span role="status" className="min-w-0 flex-1 basis-full md:basis-0">
        {m.opened_offer({ days, count })}
      </span>
      <button type="button" className="font-semibold text-focus hover:underline max-md:hit-44" onClick={onRebalance}>
        {m.opened_offer_rebalance()}
      </button>
      {onDismiss && (
        <button
          type="button"
          className="grid place-items-center text-muted hover:text-ink max-md:hit-44"
          aria-label={m.close()}
          onClick={onDismiss}
        >
          <X size={16} aria-hidden />
        </button>
      )}
    </div>
  )
}
