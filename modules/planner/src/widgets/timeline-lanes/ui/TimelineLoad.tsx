import { fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, mondayOf } from '@lc/plan-domain'
import type { WeekLoad } from '@lc/plan-domain/insights'

import { dayMs, type Scale } from '../lib/scale'
import { span } from './lane-parts'

interface Props {
  scale: Scale
  /** Every week with study hours, and what it had before the draft */
  weeks: WeekLoad[]
  /** Hours a week the plan allows */
  budget: number
  /** Hours the week of a Monday may hold: fewer than `budget` when some of its weekdays are off (RB-budget) */
  budgetOf: (monday: number) => number
  /** Width of a day on screen; 0 before it is measured */
  pxPerDay: number
}

// A week narrower than this has no room for its number: the bar and the tooltip say it.
const NUMBER_PX = 30
// A week over the budget keeps its number down to this width: its bar may be cut, and then only the number tells
// one such week from another.
const OVER_NUMBER_PX = 14
// The budget stands at two thirds of the row whatever the heaviest week: a bar far over it is cut at the top, where
// its number says the rest, so the weeks within the budget stay tall enough to compare.
const TOP = 1.5

const number = (hours: number) => fmtHours(hours).replace(/[^\d.,]+$/, '')

/** A row under the axis: the study hours of every week against the budget, and where a week stood before the draft. */
export function TimelineLoad({ scale, weeks, budget, budgetOf, pxPerDay }: Props) {
  const shown = weeks.flatMap((week) => {
    const from = dayMs(week.week)
    return from + 7 * DAY > scale.start && from < scale.end ? [{ ...week, from, room: budgetOf(from) }] : []
  })
  const mondays: number[] = []
  for (let t = mondayOf(scale.start); t < scale.end; t += 7 * DAY) mondays.push(t)
  const share = (hours: number) => `${Math.min(1, hours / (budget * TOP)) * 100}%`
  const weekPx = pxPerDay * 7
  return (
    <>
      <div className="sticky top-12 left-0 z-30 flex min-w-0 flex-col justify-center border-b border-line bg-surface px-3 md:px-4">
        <span className="truncate text-[0.75rem] font-medium">{m.timeline_load()}</span>
        <span className="truncate text-[0.75rem] text-muted tabular-nums">
          {m.dash_budget({ hours: fmtHours(budget) })}
        </span>
      </div>
      <div
        role="group"
        aria-label={m.timeline_load()}
        data-load
        className="sticky top-12 z-[25] h-12 overflow-hidden border-b border-line bg-surface"
      >
        {shown.map((week) => {
          const over = week.hours > week.room
          const cut = week.hours > budget * TOP
          const label = [
            m.timeline_load_week({
              date: fmtShort(week.from),
              hours: fmtHours(week.hours),
              budget: fmtHours(week.room),
            }),
            ...(week.was === null ? [] : [m.timeline_load_was({ hours: fmtHours(week.was) })]),
          ].join(' · ')
          return (
            <div
              key={week.week}
              role="img"
              aria-label={label}
              data-tip={label}
              data-week={week.week}
              data-over={over ? '' : undefined}
              data-cut={cut ? '' : undefined}
              className="absolute inset-y-0 overflow-hidden hover:bg-surface-2"
              style={span(scale, week.from, week.from + 7 * DAY)}
            >
              {weekPx >= (over ? OVER_NUMBER_PX : NUMBER_PX) && (
                <span
                  data-hours
                  data-red={over ? 'late' : undefined}
                  className={`absolute inset-x-0 top-0.5 text-center text-[0.75rem]/[14px] tabular-nums ${over ? 'font-semibold text-today-ink' : 'text-muted'}`}
                >
                  {number(week.hours)}
                </span>
              )}
              <span className="absolute inset-x-px top-4 bottom-0">
                <i
                  data-red={over ? 'late' : undefined}
                  className={`absolute inset-x-0 bottom-0 rounded-t-sm ${over ? 'bg-today' : 'bg-muted/50'}`}
                  style={{ height: share(week.hours) }}
                />
                {/* A gap near the top: the bar goes on above the row. */}
                {cut && <i className="absolute inset-x-0 top-1 h-0.5 bg-surface" />}
                {week.was !== null && (
                  <i
                    data-was
                    className="absolute inset-x-0 h-0.5 bg-focus"
                    style={{ bottom: `min(${share(week.was)}, 100% - 2px)` }}
                  />
                )}
              </span>
            </div>
          )
        })}
        <div className="pointer-events-none absolute inset-x-0 top-4 bottom-0">
          {mondays.map((monday) => (
            <i
              key={monday}
              data-budget={budgetOf(monday)}
              className="absolute border-t border-dashed border-muted"
              style={{ ...span(scale, monday, monday + 7 * DAY), bottom: share(budgetOf(monday)) }}
            />
          ))}
        </div>
      </div>
    </>
  )
}
