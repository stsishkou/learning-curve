import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { hm } from '@lc/plan-domain'
import type { ConflictOffer } from '@lc/plan-domain/insights'
import { Button } from '@lc/ui'
import { useState } from 'react'

interface Props {
  offers: readonly ConflictOffer[]
  /** Moves the session of an offer to the place shown: `at` is the place's number in `offer.slots` */
  onAccept: (offer: ConflictOffer, at: number) => void
  onKeep: (key: string) => void
  /** Opens Reschedule for the session's course, for a week that has no place left */
  onReschedule?: ((calendar: string) => void) | undefined
}

const when = (s: number) => `${fmtDay(s)} ${hm(s)}`

/**
 * What the person's other calendars did to the plan, one calm question per session (CF-offer): the meeting, the session
 * and the nearest place, with Accept, another place and Keep. Nothing moves until Accept.
 */
export function ConflictBar({ offers, onAccept, onKeep, onReschedule }: Props) {
  const [shown, setShown] = useState<Readonly<Record<string, number>>>({})
  return (
    <section
      data-conflicts
      aria-label={m.conflict_label()}
      className="mb-3 grid gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[0.84375rem]"
    >
      {offers.map((offer) => {
        const at = (shown[offer.key] ?? 0) % Math.max(1, offer.slots.length)
        const slot = offer.slots[at]
        const meeting = offer.outside.title || m.conflict_untitled()
        return (
          <div
            key={offer.key}
            data-conflict={offer.session.uid}
            className="flex flex-wrap items-center gap-x-3 gap-y-2"
          >
            <p className="min-w-0 flex-1">
              {slot
                ? m.conflict_move({ meeting, session: offer.session.title, when: when(slot.s) })
                : m.conflict_full({ meeting, session: offer.session.title })}
            </p>
            {slot ? (
              <Button primary type="button" className="max-md:hit-44" onClick={() => onAccept(offer, at)}>
                {m.conflict_accept()}
              </Button>
            ) : (
              onReschedule && (
                <Button
                  primary
                  type="button"
                  className="max-md:hit-44"
                  onClick={() => onReschedule(offer.session.calendar)}
                >
                  {m.conflict_reschedule()}
                </Button>
              )
            )}
            {offer.slots.length > 1 && (
              <Button
                type="button"
                className="max-md:hit-44"
                onClick={() => setShown({ ...shown, [offer.key]: at + 1 })}
              >
                {m.conflict_other()}
              </Button>
            )}
            <Button type="button" className="max-md:hit-44" onClick={() => onKeep(offer.key)}>
              {m.conflict_keep()}
            </Button>
          </div>
        )
      })}
    </section>
  )
}
