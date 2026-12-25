import { fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, weekFigures, weekReview, type Plan } from '@lc/plan-domain'
import { streakShown, weekStreak } from '@lc/plan-domain/insights'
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

/**
 * The run as last week left it, named when last week is in it and it is two weeks or more (REW-week-line); a week that
 * ended the run adds nothing.
 */
function runClause(plan: Plan, monday: number, now: number): string | null {
  if (!streakShown(plan)) return null
  const streak = weekStreak(plan, now)
  const last = streak.weeks.find((week) => week.monday === monday)
  const run = streak.current - (streak.thisWeek?.state === 'met' ? 1 : 0)
  if (run < 2 || (last?.state !== 'met' && last?.state !== 'spare')) return null
  const weeks = m.dash_weeks({ count: run })
  return last.state === 'spare'
    ? m.week_result_spare({ weeks, bar: fmtHours(last.bar) })
    : m.week_result_streak({ weeks })
}

/**
 * Last week as a result: hours done of those planned, the module goals met and the run of weeks, with the review one
 * press away.
 */
export function WeekResult({ plan, monday, now, onReview, onSeen }: Props) {
  const { goals } = weekReview(plan, monday, now)
  const { done, planned } = weekFigures(plan, monday)
  const met = goals.filter((goal) => goal.done === goal.sessions).length
  const run = runClause(plan, monday, now)
  const text = [
    m.week_result({
      dates: `${fmtShort(monday)} – ${fmtShort(monday + 6 * DAY)}`,
      done: fmtHours(done),
      planned: fmtHours(planned),
    }),
    ...(goals.length ? [m.week_result_goals({ met, total: goals.length })] : []),
    ...(run ? [run] : []),
  ].join(' · ')
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.84375rem]">
      <Check size={15} aria-hidden className="flex-none text-done-ink" />
      <span className="min-w-0 flex-1 basis-[calc(100%-2rem)] md:basis-0">{text}</span>
      <button type="button" className="hit font-semibold text-focus hover:underline" onClick={onReview}>
        {m.week_result_review()}
      </button>
      <button
        type="button"
        className="grid place-items-center text-muted hover:text-ink max-md:hit-44"
        aria-label={m.week_result_seen()}
        data-tip={m.week_result_seen()}
        onClick={onSeen}
      >
        <X size={16} aria-hidden />
      </button>
    </div>
  )
}
