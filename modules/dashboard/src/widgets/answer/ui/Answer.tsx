import { fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { countdown, mondayOf, ymd, type Plan } from '@lc/plan-domain'
import { forecastGap, paceForecast, scheduleStatus, weekBar } from '@lc/plan-domain/insights'
import { useMemo } from 'react'

import { gapText, useQuiet } from '../../../shared/lib'

interface Props {
  plan: Plan
  /** Wall-clock ms; null before the clock is known */
  now: number | null
}

// Less than a quarter hour either way is the plan kept (the same line the Сделано к плану tile draws).
const EVEN = 0.25

/**
 * What the page is for, in one plain statement before any chart: whether this week is on track, the hours of the week
 * and where the course ends at this pace (PRG-answer).
 */
export function Answer({ plan, now }: Props) {
  const quiet = useQuiet()
  const facts = useMemo(() => {
    if (now === null) return null
    const week = weekBar(plan, mondayOf(now))
    const hours = scheduleStatus(plan, now).hours
    const target = countdown(plan, now)
    const forecast = paceForecast(plan, now, target?.calendar)
    const finish = forecast.finish
    const course = target ? scheduleStatus(plan, now, target.calendar) : null
    const gap = course === null || finish === null ? null : forecastGap(course, ymd(finish))
    return { week, hours, finish, gap, target: course?.target ?? null }
  }, [plan, now])
  if (facts === null) return null
  const { week, hours, finish, gap, target } = facts
  const title =
    week.plan === 0
      ? m.dash_answer_empty()
      : quiet
        ? m.dash_answer_quiet({ done: fmtHours(week.done), planned: fmtHours(week.plan) })
        : hours >= -EVEN
          ? m.dash_answer_on_track()
          : m.dash_answer_behind({ hours: fmtHours(-hours) })
  return (
    <div
      data-answer
      className="grid gap-1 rounded-2xl border border-line bg-surface px-4 py-4 md:px-5"
      role="group"
      aria-label={m.dash_answer()}
    >
      <p className="font-display text-[22px]/[1.25] font-semibold md:text-[26px]/[1.2]">{title}</p>
      {week.plan > 0 && !quiet && (
        <p className="text-[14px] text-muted">
          {m.dash_answer_week({ done: fmtHours(week.done), planned: fmtHours(week.plan) })}
        </p>
      )}
      {finish !== null && (
        <p className="text-[14px] text-muted">
          {m.dash_answer_finish({ date: fmtDay(finish) })}
          {gap !== null && !quiet && ` · ${gapText(gap, target)}`}
        </p>
      )}
    </div>
  )
}
