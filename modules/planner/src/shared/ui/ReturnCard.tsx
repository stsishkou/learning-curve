import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { lastDayOf, parseLocal, type Plan } from '@lc/plan-domain'
import { easeWeeks, planOutlook, type ReturnOffer } from '@lc/plan-domain/insights'
import { previewUpdate } from '@lc/plan-domain/protocol'
import { Button, FIELD, INPUT, X } from '@lc/ui'
import { useMemo, useState } from 'react'

import { outlookWords } from './outlook-words'

const SHARES = [0.25, 0.5, 0.75, 1] as const

interface Props {
  plan: Plan
  /** Minsk wall-clock ms */
  now: number
  offer: ReturnOffer
  /** The weeks with the share chosen for each; those left usual are left out */
  onSet: (weeks: { monday: number; share: number }[]) => void
  onDismiss: () => void
}

/**
 * One calm offer to someone back from sick leave (CAP-return-offer): the first weeks at a lowered share the person
 * sees and may change, or their usual hours. Nothing is stored by it; Set shows the plan first.
 */
export function ReturnCard({ plan, now, offer, onSet, onDismiss }: Props) {
  const [shares, setShares] = useState(() => offer.weeks.map((week) => week.share))
  const chosen = offer.weeks.flatMap(({ monday }, i) => {
    const share = shares[i] ?? 1
    return share < 1 ? [{ monday, share }] : []
  })
  const weeks = JSON.stringify(chosen)
  // The clock ticks each minute and a new end is a day apart: the answer is worked out for the shares, not the minute.
  const cost = useMemo(() => {
    if (!chosen.length) return ''
    const eased = easeWeeks(
      plan,
      chosen.map(({ monday, share }) => ({ monday, capacity: { share } })),
      now,
    )
    return outlookWords(plan, planOutlook(previewUpdate(plan, eased.changes, now).after, now), now)
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- `weeks` stands for `chosen`, a new list each render
  }, [plan, weeks])
  return (
    <section
      aria-labelledby="return-title"
      data-return
      className="mb-3 rounded-xl border border-line bg-surface px-3.5 py-3 text-[0.84375rem]"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 id="return-title" className="text-[0.90625rem] font-semibold">
            {m.return_title()}
          </h2>
          <p className="mt-1 text-muted">
            {m.return_body({ date: fmtDay(parseLocal(`${lastDayOf(offer.entry)}T00:00`)) })}
          </p>
        </div>
        <button
          type="button"
          className="hit grid place-items-center text-muted hover:text-ink"
          aria-label={m.close()}
          onClick={onDismiss}
        >
          <X size={16} aria-hidden />
        </button>
      </div>
      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-2">
        {offer.weeks.map(({ monday }, i) => (
          <label key={monday} className={`${FIELD} min-w-0`}>
            {m.return_week({ day: fmtDay(monday) })}
            <select
              className={`${INPUT} max-md:min-h-11`}
              value={shares[i]}
              onChange={(e) => setShares((was) => was.map((share, k) => (k === i ? Number(e.target.value) : share)))}
            >
              {SHARES.map((share) => (
                <option key={share} value={share}>
                  {share === 1 ? m.return_usual() : m.week_cap_share({ percent: Math.round(share * 100) })}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {cost && (
        <p className="mt-2 text-ink" data-return-cost>
          {cost}
        </p>
      )}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button primary className="hit" disabled={chosen.length === 0} onClick={() => onSet(chosen)}>
          {m.return_set()}
        </Button>
        <button type="button" className="hit font-semibold text-focus hover:underline" onClick={onDismiss}>
          {m.return_keep()}
        </button>
      </div>
    </section>
  )
}
