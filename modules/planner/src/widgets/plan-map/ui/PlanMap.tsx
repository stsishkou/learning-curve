import { fmtHours, fmtMonthShort, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  countsToBudget,
  DAY,
  durationHours,
  isDone,
  mondayOf,
  occurrences,
  parseLocal,
  planStart,
  startOfDay,
  ymd,
  type Plan,
  weekBudget,
} from '@lc/plan-domain'
import { calendarColor } from '@lc/ui'
import { useEffect, useMemo, useRef } from 'react'

import { awayStyle, useAwayDays } from '../../../shared/ui'

interface Props {
  plan: Plan
  /** Ids of the calendars filtered out */
  hidden: ReadonlySet<string>
  /** Minsk wall-clock ms; null before the clock is known, as on the server */
  now: number | null
  /** Monday of the week on screen */
  weekStart: number
  /** Called with the Monday of the week that was clicked */
  onPickWeek: (monday: number) => void
}

interface DayCell {
  hours: number
  /** Color of the calendar with most hours that day */
  color: string | null
  /** Every session of the day is marked done */
  done: boolean
}

const BAR_HEIGHT = 28

/**
 * The whole plan as a strip of weeks: a bar of study hours over each week (red above the budget) and a cell per
 * day in the color of its main course. A click goes to that week.
 */
export function PlanMap({ plan, hidden, now, weekStart, onPickWeek }: Props) {
  const today = now === null ? null : startOfDay(now)
  const budget = plan.meta.weeklyBudgetHours
  const weeks = useMemo(() => {
    const first = mondayOf(planStart(plan))
    const last = mondayOf(parseLocal(plan.meta.planEnd))
    const colors = new Map(plan.calendars.map((c) => [c.id, c.color]))
    const days = new Map<number, { byCalendar: Map<string, number>; sessions: number; done: number }>()
    for (const o of occurrences(plan, first, last + 7 * DAY, hidden)) {
      if (!countsToBudget(o)) continue
      const day = days.get(startOfDay(o.s)) ?? { byCalendar: new Map<string, number>(), sessions: 0, done: 0 }
      day.byCalendar.set(o.calendar, (day.byCalendar.get(o.calendar) ?? 0) + durationHours(o))
      day.sessions += 1
      if (isDone(o)) day.done += 1
      days.set(startOfDay(o.s), day)
    }
    return Array.from({ length: Math.max(1, (last - first) / (7 * DAY) + 1) }, (_week, w) => {
      const monday = first + w * 7 * DAY
      const cells = Array.from({ length: 7 }, (_day, d): DayCell => {
        const day = days.get(monday + d * DAY)
        if (!day) return { hours: 0, color: null, done: false }
        const [main] = [...day.byCalendar].toSorted((a, b) => b[1] - a[1])
        const hours = [...day.byCalendar.values()].reduce((sum, h) => sum + h, 0)
        return { hours, color: (main && colors.get(main[0])) ?? null, done: day.done === day.sessions }
      })
      return { monday, cells, hours: cells.reduce((sum, c) => sum + c.hours, 0), budget: weekBudget(plan, monday) }
    })
  }, [plan, hidden])
  const peak = Math.max(budget, ...weeks.map((w) => w.hours))
  const away = useAwayDays(plan, ymd(weeks[0]?.monday ?? 0), ymd((weeks.at(-1)?.monday ?? 0) + 6 * DAY))
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = strip.current
    const week = box?.querySelector<HTMLElement>('[aria-current="true"]')
    if (box && week) box.scrollLeft = week.offsetLeft - (box.clientWidth - week.offsetWidth) / 2
  }, [weekStart, weeks.length])

  return (
    <div>
      {/* A week keeps room for its days: a longer plan scrolls instead of squeezing them to nothing. */}
      <div
        ref={strip}
        className="relative flex [scrollbar-width:thin] gap-[3px] overflow-x-auto pb-1"
        style={awayStyle(plan)}
        role="group"
        aria-label={m.plan_map()}
      >
        {weeks.map((week, i) => {
          const before = weeks[i - 1]
          const monthChanges = !before || new Date(week.monday).getUTCMonth() !== new Date(before.monday).getUTCMonth()
          return (
            <button
              key={week.monday}
              type="button"
              className={`group flex min-w-3 flex-1 flex-col gap-[3px] rounded-md p-[2px] hover:bg-surface-2 ${
                week.monday === weekStart ? 'bg-surface-2 outline-2 outline-ink' : ''
              }`}
              aria-current={week.monday === weekStart ? 'true' : undefined}
              aria-label={m.plan_map_week({ date: fmtShort(week.monday), hours: fmtHours(week.hours) })}
              data-tip={m.plan_map_week({ date: fmtShort(week.monday), hours: fmtHours(week.hours) })}
              onClick={() => onPickWeek(week.monday)}
            >
              <span className="flex items-end" style={{ height: BAR_HEIGHT }}>
                <i
                  data-red={week.hours > week.budget ? 'late' : undefined}
                  className={`block w-full rounded-sm ${week.hours > week.budget ? 'bg-today' : 'bg-muted/50 group-hover:bg-muted'}`}
                  style={{ height: Math.max(week.hours ? 2 : 0, (week.hours / peak) * BAR_HEIGHT) }}
                />
              </span>
              {week.cells.map((cell, d) => {
                const day = week.monday + d * DAY
                return (
                  <i
                    // oxlint-disable-next-line react/no-array-index-key -- seven fixed weekdays
                    key={d}
                    data-away={away.blocks(ymd(day)) ? '' : undefined}
                    className={`relative block aspect-square w-full rounded-[3px] ${
                      cell.color
                        ? 'bg-cal'
                        : away.blocks(ymd(day))
                          ? 'bg-[color-mix(in_srgb,var(--away)_40%,var(--line-soft))]'
                          : 'bg-line-soft'
                    } ${day === today ? 'outline-2 outline-offset-1 outline-ink' : ''}`}
                    style={
                      cell.color
                        ? {
                            ...calendarColor(cell.color),
                            opacity: cell.done ? 0.35 : Math.min(1, 0.45 + cell.hours * 0.2),
                          }
                        : undefined
                    }
                  />
                )
              })}
              {/* The month is drawn from an attribute: as text inside the button it would have to repeat in its label. */}
              <span
                aria-hidden
                className="h-3 text-left text-[0.75rem]/[1] text-muted before:content-[attr(data-month)]"
                data-month={monthChanges ? fmtMonthShort(week.monday) : ''}
              />
            </button>
          )
        })}
      </div>
      <p className="mt-3 border-t border-line-soft pt-3.5 text-[0.78125rem] text-muted">
        {m.plan_map_hint({ budget: fmtHours(budget) })}
      </p>
    </div>
  )
}
