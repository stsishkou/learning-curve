import { fmtCapacityWhy, fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  countsToBudget,
  countsTwice,
  durationHours,
  groupByLabel,
  type Occurrence,
  parseLocal,
  type Plan,
  type PlanChange,
  weekBudget,
  weekFigures,
  ymd,
} from '@lc/plan-domain'
import { calendarColor, Dot, Tag } from '@lc/ui'
import type { ReactNode } from 'react'

import { WeekCapacityEditor, capacityText } from '../../../shared/ui'

interface Props {
  /** Gives the weekly budget and the calendars' names and colors */
  plan: Plan
  /** The occurrences of the week on screen; the ones outside the budget (gym, the buffer, a routine that does not count) are skipped */
  weekItems: Occurrence[]
  /** The Monday of that week: its days off lower the budget. Without it the budget is the whole one */
  week?: number | undefined
  /** Shown right under the week's hours, before their share by calendar */
  lead?: ReactNode
  /** The week's routines, under the hours by calendar and label */
  routines?: ReactNode
  /** Shown between the numbers and the closing note */
  children?: ReactNode
  /** Present where the plan can be changed: a week over the budget offers to reschedule it */
  onReschedule?: (() => void) | undefined
  /** Present where the plan can be changed: lowers the week and stores the changes in order, rejecting with the reason */
  onCapacity?: ((changes: PlanChange[]) => Promise<void>) | undefined
  /** The moment the week is read from, for what a lowered week moves */
  now?: number | null | undefined
}

/** Study hours in the visible week against the weekly budget, by calendar and, once calendars have labels, by label. */
export function BudgetPanel({
  plan,
  weekItems,
  week,
  lead,
  routines,
  children,
  onReschedule,
  onCapacity,
  now = null,
}: Props) {
  const perCalendar: Record<string, number> = {}
  let total = 0
  for (const o of weekItems) {
    if (!countsToBudget(o)) continue
    perCalendar[o.calendar] = (perCalendar[o.calendar] ?? 0) + durationHours(o)
    total += durationHours(o)
  }
  const whole = plan.meta.weeklyBudgetHours
  const budget = week === undefined ? whole : weekBudget(plan, week)
  const lowered = week === undefined ? undefined : plan.meta.weekCapacity?.[ymd(week)]
  const why = week === undefined ? '' : fmtCapacityWhy(weekFigures(plan, week).reasons)
  const rows = plan.calendars.flatMap((calendar) => {
    const hours = perCalendar[calendar.id]
    return hours ? [{ calendar, hours }] : []
  })
  const groups = groupByLabel(rows, (row) => row.calendar)
  const labelled = groups.some((group) => group.label !== null)

  return (
    <div>
      <div className="tabular-nums">
        <div className="font-display text-[1.875rem] leading-none font-bold tracking-[-0.02em]">
          {fmtHours(total)}
          <small className="ml-1 font-sans text-[0.875rem] leading-normal font-medium text-muted">
            {m.budget_of({ budget: fmtHours(budget) })}
          </small>
        </div>
        <div
          className={`mt-2.5 mb-1 flex h-2 overflow-hidden rounded bg-line-soft ${total > budget ? 'outline-2 outline-offset-1 outline-today' : ''}`}
          role="img"
          aria-label={m.budget_progress({ total, budget })}
        >
          {/* The bar says how full the week is; the courses' share is the list under it. In the courses' colours a
              full week of a red course read as an alarm, so only the hours past the budget take the warning colour. */}
          {total > 0 && (
            <i
              className="block h-full bg-muted"
              style={{ width: `${(Math.min(total, budget) / Math.max(budget, total)) * 100}%` }}
            />
          )}
          {total > budget && (
            <i
              data-red="late"
              className="block h-full bg-today"
              style={{ width: `${((total - budget) / total) * 100}%` }}
            />
          )}
        </div>
        {budget < whole && (
          <p className="mt-2 text-[0.8125rem] text-muted" data-budget-lowered>
            {lowered
              ? m.budget_lowered_by_you({ capacity: capacityText(lowered) })
              : m.budget_lowered({ whole: fmtHours(whole), why })}
          </p>
        )}
        {total > budget && (
          <p data-red="late" className="mt-2 flex flex-wrap items-baseline gap-x-3 text-[0.8125rem] text-today-ink">
            <span>{m.budget_over({ hours: fmtHours(total - budget), capacity: fmtHours(budget) })}</span>
            {onReschedule && (
              <button type="button" className="hit font-semibold text-focus hover:underline" onClick={onReschedule}>
                {m.reschedule()}
              </button>
            )}
          </p>
        )}
      </div>
      {week !== undefined && (onCapacity !== undefined || lowered !== undefined) && (
        <details className="mt-3 text-[0.8125rem]" open={lowered !== undefined} data-capacity-details>
          <summary className="hit cursor-pointer font-semibold text-focus hover:underline">
            {m.week_cap_lower()}
          </summary>
          <div className="mt-2">
            <WeekCapacityEditor plan={plan} week={week} now={now} onApply={onCapacity} />
          </div>
        </details>
      )}
      {lead}
      <ul className="mt-3.5 grid gap-1.5 text-[0.8125rem]">
        {rows.length ? (
          rows.map(({ calendar: c, hours }) => (
            <li key={c.id} className="flex justify-between gap-2">
              <span className="flex min-w-0 items-center gap-[7px]" style={calendarColor(c.color)}>
                <Dot className="size-[9px]" />
                {c.name}
              </span>
              <em className="whitespace-nowrap text-muted not-italic tabular-nums">{fmtHours(hours)}</em>
            </li>
          ))
        ) : (
          <li>{m.no_study_events()}</li>
        )}
      </ul>
      {labelled && (
        <div className="mt-3.5 border-t border-line-soft pt-3 text-[0.8125rem]">
          <h4 className="mb-1.5 text-[0.75rem] font-semibold text-muted">{m.dash_group_label()}</h4>
          <ul className="grid gap-1.5">
            {groups.map((group) => (
              <li key={group.label ?? ''} className="flex justify-between gap-2">
                <span className="flex min-w-0 items-center gap-[7px]">
                  <Tag size={12} aria-hidden className="flex-none text-muted" />
                  <span className="truncate">{group.label ?? m.label_none()}</span>
                </span>
                <em className="whitespace-nowrap text-muted not-italic tabular-nums">
                  {fmtHours(group.items.reduce((sum, row) => sum + row.hours, 0))}
                </em>
              </li>
            ))}
          </ul>
          {countsTwice(groups) && <p className="mt-1.5 text-[0.75rem] text-muted">{m.dash_counts_twice()}</p>}
        </div>
      )}
      {routines}
      {children && <div className="mt-4 border-t border-line-soft pt-3.5">{children}</div>}
      <div className="mt-4 border-t border-line-soft pt-3.5 text-[0.78125rem] text-muted">
        {m.budget_note({ timezone: plan.meta.timezone, date: fmtDay(parseLocal(plan.meta.generated)) })}
      </div>
    </div>
  )
}
