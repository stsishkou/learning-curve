import { m } from '@lc/i18n/messages'
import { X } from '@lc/ui'

import type { PullOffer } from '../model/pull-offer'

interface Props {
  offer: PullOffer
  /** The name of the offer's course */
  course: string
  /** Opens the re-balance of the course from today, with its preview; nothing is moved until Apply there */
  onRebalance: () => void
  onDismiss: () => void
}

/** After a session was taken ahead, offers to re-balance the rest of its course; never does it by itself (PL-pull-offer). */
export function PullOfferBar({ offer, course, onRebalance, onDismiss }: Props) {
  return (
    <div
      className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-[13.5px]"
      data-pull-offer
    >
      <span role="status" className="min-w-0 flex-1 basis-full md:basis-0">
        {m.pull_offer_title({ title: offer.title })}. {m.pull_offer({ course, count: offer.count })}
      </span>
      <button
        type="button"
        className="font-semibold text-focus hover:underline max-md:hit-44"
        aria-label={m.pull_offer_rebalance_course({ course })}
        onClick={onRebalance}
      >
        {m.pull_offer_rebalance()}
      </button>
      <button
        type="button"
        className="grid place-items-center text-muted hover:text-ink max-md:hit-44"
        aria-label={m.close()}
        onClick={onDismiss}
      >
        <X size={16} aria-hidden />
      </button>
    </div>
  )
}
