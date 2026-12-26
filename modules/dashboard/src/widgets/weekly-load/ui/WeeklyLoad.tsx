import { fmtCapacity, fmtHours, fmtNumber, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, weekBudget, weekFigures, type Plan, type PlanCalendar } from '@lc/plan-domain'
import type { PlanStats } from '@lc/plan-domain/insights'
import { calendarColor, Dot, Hint } from '@lc/ui'
import { useRef } from 'react'

import { CHART_FOCUS, niceTicks, useQuiet, tickCount, useCardView, useSize, useStops } from '../../../shared/lib'
import {
  Card,
  ChartTip,
  DATA_TABLE,
  HOVER_FILL,
  LegendKey,
  TableUnder,
  type Tip,
  BAND_FILL,
  PLOT_LARGE,
} from '../../../shared/ui'

const PAD = { above: 16, right: 16, bottom: 26, left: 40 }
const MAX_BAR = { page: 24, large: 44 }
/** Surface-colored gap between the segments of one bar, px */
const GAP = 2

interface Props {
  plan: Plan
  /** `planStats(plan, now)`: the page computes it once for all its widgets */
  stats: PlanStats
  /** Wall-clock ms; null before the clock is known */
  now: number | null
  /** Splits the bars by label instead of by calendar */
  byLabel?: boolean | undefined
  /** Present when the host can open Reschedule: called with the Monday of a week ahead that is over the budget */
  onReschedule?: ((monday: number) => void) | undefined
}

/** How many weeks over the budget are named under the chart on the page; the rest are counted */
const NAMED = 6

const span = (monday: number) => `${fmtShort(monday)} – ${fmtShort(monday + 6 * DAY)}`

/** One part of a bar: a calendar, or every calendar whose first label is the same */
interface Series {
  key: string
  name: string
  color: string
  ids: string[]
}

/**
 * By label, a calendar counts under its first label only: a stacked bar that counted it twice would rise over the
 * hours the week really has. A label takes the color of its first calendar.
 */
function seriesOf(calendars: PlanCalendar[], byLabel: boolean): Series[] {
  if (!byLabel) return calendars.map((c) => ({ key: c.id, name: c.name, color: c.color, ids: [c.id] }))
  const series: Series[] = []
  for (const c of calendars) {
    const [label = null] = c.labels ?? []
    const key = label === null ? '' : `label:${label.toLocaleLowerCase()}`
    const known = series.find((one) => one.key === key)
    if (known) known.ids.push(c.id)
    else series.push({ key, name: label ?? m.label_none(), color: c.color, ids: [c.id] })
  }
  return series
}

const hoursOf = (byCalendar: Record<string, number>, ids: string[]) =>
  ids.reduce((sum, id) => sum + (byCalendar[id] ?? 0), 0)

/** Planned hours of every week, split by calendar or by label, against the weekly budget. */
export function WeeklyLoad({ plan, stats, now, byLabel = false, onReschedule }: Props) {
  const quiet = useQuiet()
  const box = useRef<HTMLDivElement>(null)
  const { width, height } = useSize(box)
  const { large } = useCardView()
  const { weeks } = stats
  const running = weeks.findIndex((week) => now !== null && now >= week.monday && now < week.monday + 7 * DAY)
  const { stop: hover, setStop: setHover, keys } = useStops(weeks.length, Math.max(0, running))
  const budget = plan.meta.weeklyBudgetHours
  // A calendar keeps its own color whatever the others are: the legend lists only the ones that have hours.
  const calendars = seriesOf(
    plan.calendars.filter((c) => weeks.some((w) => w.byCalendar[c.id])),
    byLabel,
  )

  const plotW = Math.max(0, width - PAD.left - PAD.right)
  const plotH = Math.max(0, height - PAD.above - PAD.bottom)
  const ticks = niceTicks(Math.max(budget, ...weeks.map((w) => w.planned)), tickCount(plotH))
  const peak = ticks.at(-1) ?? 1
  const band = weeks.length ? plotW / weeks.length : 0
  const bar = Math.min(large ? MAX_BAR.large : MAX_BAR.page, Math.max(2, band - 6))
  const y = (hours: number) => PAD.above + plotH - (hours / peak) * plotH
  const center = (i: number) => PAD.left + band * (i + 0.5)
  const every = Math.max(1, Math.ceil(weeks.length / Math.max(1, Math.floor(plotW / 64))))

  const rooms = weeks.map((week) => weekBudget(plan, week.monday))
  const budgetLine = rooms
    .map((room, i) => `${i ? 'V' : `M${PAD.left},`}${y(room)}H${PAD.left + band * (i + 1)}`)
    .join('')

  const over = weeks.filter(
    (week) => week.planned > weekBudget(plan, week.monday) && (now === null || week.monday + 7 * DAY > now),
  )

  const named = large ? over.length : NAMED
  const overText = (week: { monday: number; planned: number }) => {
    const { capacity, reasons } = weekFigures(plan, week.monday)
    return `${span(week.monday)} · ${m.dash_over_week({ hours: fmtHours(week.planned), capacity: fmtCapacity(capacity, reasons) })}`
  }

  const hovered = hover === null ? null : weeks[hover]
  const tip: Tip | null =
    hover === null || !hovered
      ? null
      : {
          x: center(hover),
          title: `${fmtShort(hovered.monday)} – ${fmtShort(hovered.monday + 6 * DAY)}`,
          rows: [
            ...calendars.flatMap((c) => {
              const hours = hoursOf(hovered.byCalendar, c.ids)
              return hours ? [{ color: c.color, course: true, label: c.name, value: fmtHours(hours) }] : []
            }),
            { label: m.dash_planned(), value: fmtHours(hovered.planned) },
            { label: m.dash_done(), value: fmtHours(hovered.done) },
            {
              label: m.dash_budget_label(),
              value: fmtCapacity(weekBudget(plan, hovered.monday), weekFigures(plan, hovered.monday).reasons),
            },
          ],
        }

  return (
    <Card
      name="load"
      title={m.dash_weekly()}
      hint={`${m.dash_weekly_hint({ hours: fmtHours(budget) })}${byLabel ? ` ${m.dash_first_label()}` : ''}`}
      help={<Hint title={m.help_weekly_title()} text={m.help_weekly()} />}
      aside={
        <span className="flex min-w-0 flex-wrap gap-x-3.5 gap-y-1">
          {calendars.map((c) => (
            <LegendKey key={c.key} color={c.color} course label={c.name} />
          ))}
        </span>
      }
    >
      <div ref={box} className={`relative ${large ? PLOT_LARGE : 'h-[240px]'}`}>
        {width > 0 && (
          <svg
            width={width}
            height={height}
            role="img"
            aria-label={m.dash_weekly()}
            className={`block ${CHART_FOCUS}`}
            {...keys}
          >
            {ticks.map((tick) => (
              <g key={tick}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--line-soft)" />
                <text
                  x={PAD.left - 8}
                  y={y(tick) + 4}
                  textAnchor="end"
                  className="fill-muted text-[0.75rem] tabular-nums"
                >
                  {fmtNumber(tick, 2)}
                </text>
              </g>
            ))}
            {weeks.map((week, i) => {
              let from = 0
              const current = now !== null && now >= week.monday && now < week.monday + 7 * DAY
              const segments = calendars.flatMap((calendar) => {
                const hours = hoursOf(week.byCalendar, calendar.ids)
                return hours ? [{ calendar, hours }] : []
              })
              return (
                <g key={week.monday}>
                  {hover === i && (
                    <rect x={PAD.left + band * i} y={PAD.above} width={band} height={plotH} fill={BAND_FILL} />
                  )}
                  {segments.map(({ calendar: c, hours }, index) => {
                    const bottom = y(from)
                    from += hours
                    const last = index === segments.length - 1
                    const rise = Math.max(1, bottom - y(from) - (last ? 0 : GAP))
                    const left = center(i) - bar / 2
                    const r = last ? Math.min(4, rise, bar / 2) : 0
                    return (
                      <path
                        key={c.key}
                        className="fill-cal"
                        style={calendarColor(c.color)}
                        // Rounded at the data end only; the baseline side stays square.
                        d={`M${left},${bottom}V${bottom - rise + r}q0,${-r} ${r},${-r}h${bar - 2 * r}q${r},0 ${r},${r}V${bottom}Z`}
                      />
                    )
                  })}
                  {i % every === 0 && (
                    <text
                      x={center(i)}
                      y={height - 6}
                      textAnchor="middle"
                      className={`text-[0.75rem] ${current ? 'fill-ink font-semibold' : 'fill-muted'}`}
                    >
                      {fmtShort(week.monday)}
                    </text>
                  )}
                  {/* The whole band is the hit target, not only the thin bar. */}
                  <rect
                    x={PAD.left + band * i}
                    y={PAD.above}
                    width={band}
                    height={plotH}
                    fill="transparent"
                    onPointerEnter={() => setHover(i)}
                    onPointerLeave={() => setHover((shown) => (shown === i ? null : shown))}
                  />
                </g>
              )
            })}
            {/* A week with weekdays off holds less, so the line steps down over it (RB-budget). */}
            <path data-budget d={budgetLine} fill="none" stroke={quiet ? 'var(--muted)' : 'var(--today)'} />
            <text x={width - PAD.right} y={y(budget) - 5} textAnchor="end" className="fill-muted text-[0.75rem]">
              {m.dash_budget({ hours: fmtHours(budget) })}
            </text>
          </svg>
        )}
        <ChartTip tip={tip} width={width} />
      </div>
      {over.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[0.8125rem]">
          <span className={quiet ? 'text-muted' : 'text-today-ink'}>{m.dash_over_weeks()}</span>
          {over.slice(0, named).map((week) =>
            onReschedule ? (
              <button
                key={week.monday}
                type="button"
                className={`hit rounded-md border border-line px-2 py-0.5 tabular-nums transition-colors duration-100 hover:border-focus ${HOVER_FILL}`}
                aria-label={m.reschedule_week({ week: span(week.monday) })}
                data-tip={m.reschedule_week({ week: span(week.monday) })}
                onClick={() => onReschedule(week.monday)}
              >
                {overText(week)}
              </button>
            ) : (
              <span key={week.monday} className="tabular-nums">
                {overText(week)}
              </span>
            ),
          )}
          {over.length > named && <span className="text-muted">{m.and_more({ count: over.length - named })}</span>}
        </div>
      )}
      <TableUnder title={m.dash_weekly_table()}>
        <div className="overflow-x-auto">
          {/* A column per course: the table is as wide as they need, and scrolls where that is more than the card. */}
          <table className={DATA_TABLE}>
            <thead>
              <tr className="border-b border-line text-left align-bottom text-muted">
                <th scope="col" className="py-1.5 pr-3 font-medium">
                  {m.dash_week()}
                </th>
                {calendars.map((c) => (
                  <th
                    key={c.key}
                    scope="col"
                    className="min-w-[104px] py-1.5 pl-3 text-right font-medium"
                    style={calendarColor(c.color)}
                  >
                    <Dot className="mr-1.5 inline-block size-2" />
                    {c.name}
                  </th>
                ))}
                {[m.dash_planned(), m.dash_capacity(), m.dash_done()].map((label) => (
                  <th key={label} scope="col" className="py-1.5 pl-3 text-right font-medium">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeks.map((week, i) => {
                const room = rooms[i] ?? budget
                return (
                  <tr
                    key={week.monday}
                    aria-current={i === running ? 'date' : undefined}
                    className="border-b border-line-soft last:border-b-0 aria-[current]:bg-surface-2 aria-[current]:font-semibold"
                  >
                    <th
                      scope="row"
                      className={`py-1.5 pr-3 text-left whitespace-nowrap ${i === running ? 'font-semibold' : 'font-normal'}`}
                    >
                      {span(week.monday)}
                    </th>
                    {calendars.map((c) => {
                      const hours = hoursOf(week.byCalendar, c.ids)
                      return (
                        <td key={c.key} className="py-1.5 pl-3 text-right">
                          {hours ? fmtHours(hours) : <span className="text-muted">—</span>}
                        </td>
                      )
                    })}
                    <td className={`py-1.5 pl-3 text-right ${!quiet && week.planned > room ? 'text-today-ink' : ''}`}>
                      {fmtHours(week.planned)}
                    </td>
                    <td className="py-1.5 pl-3 text-right">{fmtHours(room)}</td>
                    <td className="py-1.5 pl-3 text-right">
                      {/* A week that has not come has nothing done yet, which is not a zero to read. */}
                      {now !== null && now < week.monday && !week.done ? (
                        <span className="text-muted">—</span>
                      ) : (
                        fmtHours(week.done)
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </TableUnder>
    </Card>
  )
}
