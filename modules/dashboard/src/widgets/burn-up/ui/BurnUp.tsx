import { fmtHours, fmtNumber, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY } from '@lc/plan-domain'
import type { FinishRange, PaceBasis, PlanStats, WeekShare } from '@lc/plan-domain/insights'
import { Hint } from '@lc/ui'
import { useRef, type PointerEvent, type ReactNode } from 'react'

import { CHART_FOCUS, niceTicks, tickCount, useCardView, useSize, useStops, weekShareText } from '../../../shared/lib'
import { Card, ChartTip, LegendKey, TableUnder, type Tip, CARD_ID, PLOT_LARGE } from '../../../shared/ui'

const PAD = { above: 20, right: 16, bottom: 26, left: 40 }
const WEEK = 7 * DAY
const BAND = 'color-mix(in oklab, var(--focus) 18%, transparent)'

interface Props {
  /** `planStats(plan, now)`: the page computes it once for all its widgets */
  stats: PlanStats
  /** Wall-clock ms; null before the clock is known */
  now: number | null
  /** The day the rest runs out at the real pace (`paceForecast`), wall-clock ms: drawn as a dashed line */
  forecast?: number | null
  /** `finishRange` of the plan: a band from the day half of the simulated futures are done to nine in ten */
  range?: FinishRange | null
  /** Which pace the dashed line took (`paceForecast`): its legend says so unless it is each course's own */
  basis?: PaceBasis | undefined
  /** The share of its plan a week ahead gets done on the dashed line (`paceForecast`): its legend names it once it is the worked weeks' */
  week?: WeekShare | undefined
  /** The same totals as a table, shown under the chart where the card is large: on the page they are a card of their own */
  table?: ReactNode
}

const FORECAST_LABEL: Record<PaceBasis, () => string> = {
  course: m.dash_forecast_real,
  all: m.dash_burnup_forecast_all,
  plan: m.dash_burnup_forecast_plan,
}

/** The dashed line's legend: its pool, and the share of the week once it is the worked weeks' (SC-forecast-week-named) */
function forecastLabel(basis: PaceBasis, share: string | null): string {
  if (share === null || basis === 'plan') return FORECAST_LABEL[basis]()
  return basis === 'all' ? m.dash_burnup_forecast_all_week({ share }) : m.dash_burnup_forecast_week({ share })
}

/** Hours over time, added up: the plan as a line to the total, and what is done so far climbing toward it. */
export function BurnUp({
  stats,
  now,
  forecast = null,
  range = null,
  basis = 'course',
  week: forecastWeek,
  table,
}: Props) {
  const { large } = useCardView()
  const box = useRef<HTMLDivElement>(null)
  const { width, height } = useSize(box)
  const { weeks } = stats

  // Point i is the end of week i - 1; point 0 is the start of the plan.
  const planned = [0]
  const done = [0]
  let plannedSoFar = 0
  let doneSoFar = 0
  for (const week of weeks) {
    plannedSoFar += week.planned
    doneSoFar += week.done
    planned.push(plannedSoFar)
    done.push(doneSoFar)
  }
  const start = weeks[0]?.monday ?? 0
  const elapsed = now === null ? 0 : Math.max(0, Math.min(weeks.length, (now - start) / WEEK))
  // The done line stops at now, inside the week that is running: the future has nothing to show yet.
  const doneUntil = Math.min(weeks.length, Math.ceil(elapsed))
  const { stop: hover, setStop: setHover, keys } = useStops(weeks.length + 1, doneUntil)

  // The forecast may end after the plan: the time axis then runs on to it.
  const weekOf = (day: number) => (day + DAY - start) / WEEK
  const forecastAt = forecast === null || !weeks.length ? null : weekOf(forecast)
  const band = range === null || !weeks.length ? null : { likely: weekOf(range.likely), late: weekOf(range.late) }
  const span = Math.max(weeks.length, Math.ceil(Math.max(forecastAt ?? 0, band?.late ?? 0)))
  const plotW = Math.max(0, width - PAD.left - PAD.right)
  const plotH = Math.max(0, height - PAD.above - PAD.bottom)
  const ticks = niceTicks(stats.planned, tickCount(plotH))
  const peak = ticks.at(-1) ?? 1
  const x = (i: number) => PAD.left + (span ? (i / span) * plotW : 0)
  const y = (hours: number) => PAD.above + plotH - (hours / peak) * plotH
  const path = (values: number[], until = Infinity) =>
    values.map((v, i) => `${i ? 'L' : 'M'}${x(Math.min(i, until)).toFixed(1)},${y(v).toFixed(1)}`).join('')
  const every = Math.max(1, Math.ceil(span / Math.max(1, Math.floor(plotW / 64))))

  function pointerMove(e: PointerEvent<SVGSVGElement>) {
    if (!plotW || !weeks.length) return
    const px = e.clientX - e.currentTarget.getBoundingClientRect().x
    setHover(Math.max(0, Math.min(weeks.length, Math.round(((px - PAD.left) / plotW) * span))))
  }

  const plannedAt = hover === null ? undefined : planned[hover]
  const doneAt = hover === null ? undefined : done[hover]
  const doneNow = done[doneUntil]
  const tip: Tip | null =
    hover === null || plannedAt === undefined
      ? null
      : {
          x: x(hover),
          title: fmtShort(start + hover * WEEK),
          rows: [
            { color: 'var(--muted)', label: m.dash_planned(), value: fmtHours(plannedAt) },
            ...(hover <= doneUntil && doneAt !== undefined
              ? [{ color: 'var(--done)', label: m.dash_done(), value: fmtHours(doneAt) }]
              : []),
          ],
        }

  return (
    <Card
      id={CARD_ID.hours}
      name="hours"
      className="flex flex-col"
      title={m.dash_burnup()}
      hint={m.dash_burnup_hint()}
      help={<Hint title={m.help_burnup_title()} text={m.help_burnup()} />}
      aside={
        <span className="flex min-w-0 flex-wrap gap-x-3.5 gap-y-1">
          <LegendKey shape="line" color="var(--muted)" label={m.dash_planned()} />
          <LegendKey shape="line" color="var(--done)" label={m.dash_done()} />
          {forecastAt !== null && (
            <LegendKey shape="line" color="var(--focus)" label={forecastLabel(basis, weekShareText(forecastWeek))} />
          )}
          {band !== null && <LegendKey color={BAND} label={m.dash_burnup_range()} />}
        </span>
      }
    >
      {/* Beside a taller card the drawing takes the row's height; it is out of the flow, so it never holds the row open. */}
      <div ref={box} className={`relative ${large ? PLOT_LARGE : 'max-h-[560px] min-h-[260px] flex-1'}`}>
        {width > 0 && (
          <svg
            width={width}
            height={height}
            role="img"
            aria-label={m.dash_burnup()}
            className={`absolute inset-0 touch-pan-y ${CHART_FOCUS}`}
            {...keys}
            onPointerMove={pointerMove}
            onPointerLeave={() => setHover(null)}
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
            {weeks.map((week, i) =>
              i % every ? null : (
                <text
                  key={week.monday}
                  x={x(i)}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-muted text-[0.75rem]"
                >
                  {fmtShort(week.monday)}
                </text>
              ),
            )}
            {now !== null && elapsed > 0 && elapsed < weeks.length && (
              <g>
                <line x1={x(elapsed)} x2={x(elapsed)} y1={PAD.above} y2={PAD.above + plotH} stroke="var(--ink)" />
                <text x={x(elapsed) + 5} y={PAD.above + 10} className="fill-muted text-[0.75rem]">
                  {m.dash_today()}
                </text>
              </g>
            )}
            <path d={path(planned)} fill="none" stroke="var(--muted)" strokeWidth={2} strokeLinejoin="round" />
            {doneUntil > 0 && doneNow !== undefined && (
              <>
                <path
                  d={`${path(done.slice(0, doneUntil + 1), elapsed)}L${x(elapsed).toFixed(1)},${y(0)}L${x(0)},${y(0)}Z`}
                  fill="var(--done)"
                  opacity={0.12}
                />
                <path
                  d={path(done.slice(0, doneUntil + 1), elapsed)}
                  fill="none"
                  stroke="var(--done)"
                  strokeWidth={2}
                  strokeLinejoin="round"
                />
                <circle
                  cx={x(elapsed)}
                  cy={y(doneNow)}
                  r={4}
                  fill="var(--done)"
                  stroke="var(--surface)"
                  strokeWidth={2}
                />
              </>
            )}
            {band !== null && band.late > elapsed && stats.done < stats.planned && (
              <path
                d={`M${x(elapsed)},${y(stats.done)}L${x(Math.max(elapsed, band.likely))},${y(stats.planned)}L${x(band.late)},${y(stats.planned)}Z`}
                fill={BAND}
              />
            )}
            {forecastAt !== null && forecastAt > elapsed && stats.done < stats.planned && (
              <g>
                <line
                  x1={x(elapsed)}
                  y1={y(stats.done)}
                  x2={x(forecastAt)}
                  y2={y(stats.planned)}
                  stroke="var(--focus)"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                />
                {/* Over the plan's total, where no line ever runs. */}
                <text
                  data-forecast
                  x={x(forecastAt)}
                  y={y(stats.planned) - 8}
                  textAnchor="end"
                  className="fill-muted text-[0.75rem]"
                >
                  {fmtShort(forecast ?? 0)}
                </text>
              </g>
            )}
            {hover !== null && (
              <line x1={x(hover)} x2={x(hover)} y1={PAD.above} y2={PAD.above + plotH} stroke="var(--line)" />
            )}
          </svg>
        )}
        <ChartTip tip={tip} width={width} />
      </div>
      {large && table && <TableUnder title={m.dash_table()}>{table}</TableUnder>}
    </Card>
  )
}
