import { fmtDay, fmtDuration } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { hm, parseLocal, type ModuleOverrun } from '@lc/plan-domain'
import type { ReviewOffer } from '@lc/plan-domain/insights'
import { Check, X } from '@lc/ui'

const HOUR = 3_600_000

interface Props {
  /** The finished module and the review sessions worked out for it */
  offer: ReviewOffer
  /** The module's numbers; absent when it has none to show */
  numbers?: ModuleOverrun | undefined
  /** How many more finished modules wait behind this one */
  more: number
  /** Adds the reviews to the plan */
  onPlan: () => void
  /** Declines them: the module is not offered again */
  onDismiss: () => void
}

/** What a finished module took: its sessions, and its logged hours against the plan once every session has a time. */
function headOf(title: string, numbers: ModuleOverrun | undefined) {
  if (!numbers) return m.module_result_bare({ title })
  const planned = fmtDuration(numbers.planned * HOUR)
  return m.module_result({
    title,
    sessions: m.module_result_sessions({ count: numbers.sessions }),
    time:
      numbers.logged === numbers.sessions
        ? m.module_result_spent({ spent: fmtDuration(numbers.spent * HOUR), planned })
        : m.module_result_planned({ planned }),
  })
}

/**
 * A module just finished, led by its numbers. The reviews stay its action, one step to undo, on the days and at the
 * hours shown; closing it declines them for this module.
 */
export function ModuleResult({ offer, numbers, more, onPlan, onDismiss }: Props) {
  const head = headOf(offer.title, numbers)
  const dates = m.module_result_reviews({
    dates:
      offer.reviews.map((r) => `${fmtDay(parseLocal(r.start))} ${hm(parseLocal(r.start))}`).join(' · ') +
      (more > 0 ? ` · ${m.reviews_more({ count: more })}` : ''),
  })
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px]">
      <Check size={15} aria-hidden className="flex-none text-done-ink" />
      {/* One line from a tablet up, so the calendar under it keeps its room; the tooltip has the whole of it. */}
      <span className="min-w-0 flex-1 basis-[calc(100%-2rem)] md:basis-0 md:truncate" data-tip={`${head} · ${dates}`}>
        {head} · <span className="text-muted tabular-nums">{dates}</span>
      </span>
      <button type="button" className="font-semibold text-focus hover:underline max-md:hit-44" onClick={onPlan}>
        {m.reviews_plan()}
      </button>
      <button
        type="button"
        className="grid place-items-center text-muted hover:text-ink max-md:hit-44"
        aria-label={m.reviews_decline()}
        data-tip={m.reviews_decline()}
        onClick={onDismiss}
      >
        <X size={16} aria-hidden />
      </button>
    </div>
  )
}
