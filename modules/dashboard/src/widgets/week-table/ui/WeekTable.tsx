import { fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, weekBudget, type Plan } from '@lc/plan-domain'
import type { PlanStats, WeekStats } from '@lc/plan-domain/insights'

import { useQuiet, type SessionSpan } from '../../../shared/lib'
import { DATA_TABLE, FoldedCard, SessionsLink } from '../../../shared/ui'

interface Props {
  plan: Plan
  /** `planStats(plan, now)`: the page computes it once for all its widgets */
  stats: PlanStats
  /** Wall-clock ms; null before the clock is known */
  now: number | null
  /** Shows the sessions of a week */
  onSessions?: ((span: SessionSpan) => void) | undefined
}

/** Each week with its hours and the running totals up to it. */
function tableRows(weeks: WeekStats[]) {
  let planned = 0
  let done = 0
  return weeks.map((week) => {
    planned += week.planned
    done += week.done
    return { week, totals: [week.planned, week.done, planned, done] }
  })
}

/** Every week's hours with the totals up to it: the burn-up in numbers. */
export function WeekTotals({ plan, stats, now, onSessions }: Props) {
  const quiet = useQuiet()
  const rows = tableRows(stats.weeks)
  return (
    <div className="overflow-x-auto">
      <table className={`${DATA_TABLE} min-w-[520px]`}>
        <thead>
          <tr className="border-b border-line text-left text-muted">
            <th scope="col" className="py-1.5 pr-3 font-medium">
              {m.dash_week()}
            </th>
            {[m.dash_planned(), m.dash_capacity(), m.dash_done(), m.dash_total_planned(), m.dash_total_done()].map(
              (label) => (
                <th key={label} scope="col" className="py-1.5 pl-3 text-right font-medium">
                  {label}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ week, totals: [planned = 0, done = 0, ...running] }) => {
            const current = now !== null && now >= week.monday && now < week.monday + 7 * DAY
            const title = `${fmtShort(week.monday)} – ${fmtShort(week.monday + 6 * DAY)}`
            const ahead = now !== null && now < week.monday
            return (
              <tr
                key={week.monday}
                aria-current={current ? 'date' : undefined}
                className={`border-b border-line-soft last:border-b-0 ${current ? 'bg-surface-2 font-semibold' : ''}`}
              >
                <th
                  scope="row"
                  className={`py-1.5 pr-3 text-left whitespace-nowrap ${current ? 'font-semibold' : 'font-normal'}`}
                >
                  <SessionsLink
                    label={m.dash_list_title({ dates: title })}
                    onOpen={
                      onSessions && week.planned > 0
                        ? () => onSessions({ title, from: week.monday, to: week.monday + 7 * DAY })
                        : undefined
                    }
                  >
                    {title}
                  </SessionsLink>
                  {current && (
                    <span className="ml-2 rounded-full border border-ink px-1.5 py-px text-[0.75rem] font-medium text-ink">
                      {m.dash_today()}
                    </span>
                  )}
                </th>
                {/* More than the weekly budget is the number to notice in this column. */}
                <td
                  className={`py-1.5 pl-3 text-right ${!quiet && planned > weekBudget(plan, week.monday) ? 'text-today-ink' : ''}`}
                >
                  {fmtHours(planned)}
                </td>
                <td className="py-1.5 pl-3 text-right">{fmtHours(weekBudget(plan, week.monday))}</td>
                <td className="py-1.5 pl-3 text-right">
                  {/* A week that has not come has nothing done yet, which is not a zero to read. */}
                  {ahead && !done ? <span className="text-muted">—</span> : fmtHours(done)}
                  {!ahead && planned > 0 && (
                    <span aria-hidden className="mt-0.5 ml-auto block h-1 w-14 overflow-hidden rounded-full bg-line">
                      <span
                        className="block h-full rounded-full bg-done"
                        style={{ width: `${Math.min(1, done / planned) * 100}%` }}
                      />
                    </span>
                  )}
                </td>
                {running.map((hours, i) => (
                  // oxlint-disable-next-line react/no-array-index-key -- two fixed columns
                  <td key={i} className={`py-1.5 pl-3 text-right ${ahead && i === 1 ? 'text-muted' : ''}`}>
                    {fmtHours(hours)}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function WeekTable(props: Props) {
  return (
    <FoldedCard name="table" title={m.dash_table()}>
      <div className="mt-3">
        <WeekTotals {...props} />
      </div>
    </FoldedCard>
  )
}
