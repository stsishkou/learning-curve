import { fmtCapacity, fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { addDays, countdown, mondayOf, parseLocal, weekFigures, ymd, type Plan } from '@lc/plan-domain'
import { courseTarget, gapTo, paceForecast, weekOutlook } from '@lc/plan-domain/insights'
import { useMemo } from 'react'

import { useQuiet } from '../../../shared/lib'

interface Props {
  plan: Plan
  /** Wall-clock ms; null before the clock is known */
  now: number | null
}

/**
 * What the page is for, in one plain statement before any chart: whether this week can still be met, the hours of the
 * week, and where the course ends by the forecast the cards below show, with the day it has to end by when it does not
 * make it (PRG-answer). Nothing here is the plan-wide distance; its tile has that.
 */
export function Answer({ plan, now }: Props) {
  const quiet = useQuiet()
  const facts = useMemo(() => {
    if (now === null) return null
    const calendar = countdown(plan, now)?.calendar
    const finish = paceForecast(plan, now, calendar).finish
    const target = calendar === undefined ? null : courseTarget(plan, calendar)
    const late = target !== null && finish !== null && gapTo(target, ymd(finish)) < 0
    return {
      week: weekOutlook(plan, now),
      figures: weekFigures(plan, mondayOf(now)),
      finish,
      course: plan.calendars.find((c) => c.id === calendar)?.name ?? null,
      // A deadline's own day is already too late (`gapTo`), so the day named is the one before it.
      last: late ? parseLocal(`${addDays(target.day, target.kind === 'deadline' ? -1 : 0)}T00:00`) : null,
    }
  }, [plan, now])
  if (facts === null) return null
  const { week, figures, finish, course, last } = facts
  const title =
    week.plan === 0
      ? m.dash_answer_empty()
      : quiet
        ? m.dash_answer_quiet({ done: fmtHours(figures.done), planned: fmtHours(figures.planned) })
        : week.onTrack
          ? m.dash_answer_on_track()
          : m.dash_answer_short({ done: fmtHours(figures.done) })
  return (
    <div
      data-answer
      className="grid gap-1 rounded-2xl border border-line bg-surface px-4 py-4 md:px-5"
      role="group"
      aria-label={m.dash_answer()}
    >
      <p className="font-display text-[1.375rem]/[1.25] font-semibold md:text-[1.625rem]/[1.2]">{title}</p>
      {week.plan > 0 && !quiet && (
        <p className="text-[0.875rem] text-muted">
          {m.dash_answer_week({
            done: fmtHours(figures.done),
            planned: fmtHours(figures.planned),
            capacity: fmtCapacity(figures.capacity, figures.reasons),
          })}
        </p>
      )}
      {finish !== null && (
        <p className="text-[0.875rem] text-muted">
          {course === null
            ? m.dash_answer_finish({ date: fmtDay(finish) })
            : last !== null && !quiet
              ? m.dash_answer_finish_late({ name: course, date: fmtDay(finish), last: fmtDay(last) })
              : m.dash_answer_finish_course({ name: course, date: fmtDay(finish) })}
        </p>
      )}
    </div>
  )
}
