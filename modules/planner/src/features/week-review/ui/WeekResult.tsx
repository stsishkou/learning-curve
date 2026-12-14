import { fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, weekReview, type Plan } from '@lc/plan-domain'
import { Check, X } from '@lc/ui'

interface Props {
  plan: Plan
  /** Monday of the week that ended, Minsk wall-clock ms */
  monday: number
  /** Minsk wall-clock ms */
  now: number
  /** Opens the week review: an option, not a duty */
  onReview: () => void
  /** Marks the week seen */
  onSeen: () => void
}

/** Last week as a result: hours done of those planned and the module goals met, with the review one press away. */
export function WeekResult({ plan, monday, now, onReview, onSeen }: Props) {
  const { done, planned, goals } = weekReview(plan, monday, now)
  const met = goals.filter((goal) => goal.done === goal.sessions).length
  const text = [
    m.week_result({
      dates: `${fmtShort(monday)} – ${fmtShort(monday + 6 * DAY)}`,
      done: fmtHours(done),
      planned: fmtHours(planned),
    }),
    ...(goals.length ? [m.week_result_goals({ met, total: goals.length })] : []),
  ].join(' · ')
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px]">
      <Check size={15} aria-hidden className="flex-none text-done-ink" />
      <span className="min-w-0 flex-1 basis-[calc(100%-2rem)] md:basis-0">{text}</span>
      <button type="button" className="font-semibold text-focus hover:underline" onClick={onReview}>
        {m.week_result_review()}
      </button>
      <button
        type="button"
        className="grid place-items-center text-muted hover:text-ink"
        aria-label={m.week_result_seen()}
        data-tip={m.week_result_seen()}
        onClick={onSeen}
      >
        <X size={16} aria-hidden />
      </button>
    </div>
  )
}
