import { fmtHours, fmtNumber, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, weekFigures, weekOutcomes, type Plan, type WeekOutcome } from '@lc/plan-domain'
import { Button } from '@lc/ui'
import { useMemo, useRef } from 'react'

import { CHART_FOCUS, niceTicks, tickCount, useCardView, useSize, useStops } from '../../../shared/lib'
import {
  Card,
  ChartTip,
  LegendKey,
  type Tip,
  DATA_TABLE,
  TableUnder,
  BAND_FILL,
  CARD_ID,
  PLOT_LARGE,
} from '../../../shared/ui'

const PAD = { above: 16, right: 16, bottom: 26, left: 40 }
/** The widest a bar and a week's band get, px */
const WIDEST = { page: { bar: 12, band: 96 }, large: { bar: 32, band: 200 } }
/** Surface-colored gap between the bars of one week, px */
const GAP = 2

// The plan is the context the other two are read against, so it stays gray. Done and the time it took are the
// burn-up's colors, with dark steps of their own that keep both inside the dark surface's lightness band.
const PLANNED = 'color-mix(in srgb, var(--muted) 40%, var(--surface))'
const DONE = 'light-dark(#1f9d6b, #2aa874)'
const SPENT = 'light-dark(#2f5bea, #6f8ef2)'

const SERIES = [
  { key: 'planned', color: PLANNED, label: () => m.dash_planned() },
  { key: 'done', color: DONE, label: () => m.dash_done() },
  { key: 'spent', color: SPENT, label: () => m.review_spent() },
] as const

const span = (monday: number) => `${fmtShort(monday)} – ${fmtShort(monday + 6 * DAY)}`

interface Props {
  plan: Plan
  /** Minsk wall-clock ms; null before the clock is known */
  now: number | null
  /** Present when the host can open a week's review: called with its Monday */
  onReview?: ((monday: number) => void) | undefined
}

/** Each week so far: the hours it planned, the ones done and the time they took, with its misses and review note. */
export function WeekOutcomes({ plan, now, onReview }: Props) {
  const weeks = useMemo(() => (now === null ? [] : weekOutcomes(plan, now)), [plan, now])
  // The chart mounts with its box, so the box is there when its width is first measured.
  return now !== null && weeks.length > 0 && <Outcomes plan={plan} weeks={weeks} now={now} onReview={onReview} />
}

/** A week's dates; where its review can be opened, they open it. */
function Week({ monday, onReview }: { monday: number; onReview: Props['onReview'] }) {
  if (!onReview) return span(monday)
  return (
    <button
      type="button"
      className="hit text-left text-focus hover:underline"
      aria-label={m.dash_review_week({ week: span(monday) })}
      onClick={() => onReview(monday)}
    >
      {span(monday)}
    </button>
  )
}

function Outcomes({
  plan,
  weeks,
  now,
  onReview,
}: {
  plan: Plan
  weeks: WeekOutcome[]
  now: number
  onReview: Props['onReview']
}) {
  const box = useRef<HTMLDivElement>(null)
  const { width, height } = useSize(box)
  const { large } = useCardView()
  // The weeks end with the running one.
  const { stop: hover, setStop: setHover, keys } = useStops(weeks.length, weeks.length - 1)

  const widest = large ? WIDEST.large : WIDEST.page
  const plotW = Math.max(0, width - PAD.left - PAD.right)
  const plotH = Math.max(0, height - PAD.above - PAD.bottom)
  const ticks = niceTicks(Math.max(1, ...weeks.map((w) => Math.max(w.planned, w.spent))), tickCount(plotH))
  const peak = ticks.at(-1) ?? 1
  // A plan of a few weeks keeps its bars together at the start of the axis instead of spreading them over it.
  const band = Math.min(plotW / weeks.length, widest.band)
  const bar = Math.max(2, Math.min(widest.bar, (band - 8 - 2 * GAP) / 3))
  const group = 3 * bar + 2 * GAP
  const y = (hours: number) => PAD.above + plotH - (hours / peak) * plotH
  const center = (i: number) => PAD.left + band * (i + 0.5)
  const every = Math.max(1, Math.ceil(weeks.length / Math.max(1, Math.floor(plotW / 64))))
  const last = weeks.findLast((week) => week.monday + 7 * DAY <= now)
  const notes = weeks.filter((w) => w.note?.trim()).toReversed()

  const hovered = hover === null ? null : weeks[hover]
  const tip: Tip | null =
    hover === null || !hovered
      ? null
      : {
          x: center(hover),
          title: span(hovered.monday),
          rows: [
            ...SERIES.map((s) => ({ color: s.color, label: s.label(), value: fmtHours(hovered[s.key]) })),
            ...(hovered.missed ? [{ label: m.dash_missed(), value: String(hovered.missed) }] : []),
            ...(hovered.skipped ? [{ label: m.dash_skipped(), value: String(hovered.skipped) }] : []),
          ],
        }

  return (
    <Card
      id={CARD_ID.weeks}
      name="weeks"
      title={m.dash_outcomes()}
      hint={m.dash_outcomes_hint()}
      aside={
        <span className="flex min-w-0 flex-wrap gap-x-3.5 gap-y-1">
          {SERIES.map((s) => (
            <LegendKey key={s.key} color={s.color} label={s.label()} />
          ))}
        </span>
      }
    >
      <div ref={box} className={`relative ${large ? PLOT_LARGE : 'h-[220px]'}`}>
        {width > 0 && (
          <svg
            width={width}
            height={height}
            role="img"
            aria-label={m.dash_outcomes()}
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
              const current = now < week.monday + 7 * DAY
              return (
                <g key={week.monday}>
                  {hover === i && (
                    <rect x={PAD.left + band * i} y={PAD.above} width={band} height={plotH} fill={BAND_FILL} />
                  )}
                  {SERIES.map((s, k) => {
                    const hours = week[s.key]
                    if (!hours) return null
                    const bottom = y(0)
                    const rise = Math.max(1, bottom - y(hours))
                    const left = center(i) - group / 2 + k * (bar + GAP)
                    const r = Math.min(4, rise, bar / 2)
                    return (
                      <path
                        key={s.key}
                        style={{ fill: s.color }}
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
                  {/* The whole band is the hit target, not only the thin bars. */}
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
          </svg>
        )}
        <ChartTip tip={tip} width={width} />
      </div>

      {onReview && last && (
        <Button className="mt-3 text-[0.8125rem]" onClick={() => onReview(last.monday)}>
          {m.dash_review_last()}
        </Button>
      )}

      {notes.length > 0 && (
        <>
          <h4 className="mt-4 text-[0.75rem] font-semibold tracking-wide text-muted uppercase">
            {m.dash_outcomes_notes()}
          </h4>
          <ul className="mt-1.5 grid grid-cols-[minmax(0,1fr)] gap-2 text-[0.84375rem]">
            {notes.map((week) => (
              <li key={week.monday} className="min-w-0">
                <span className="font-semibold tabular-nums">
                  <Week monday={week.monday} onReview={onReview} />
                </span>
                <Misses week={week} />
                <p className="break-words whitespace-pre-line">{week.note}</p>
              </li>
            ))}
          </ul>
        </>
      )}

      <TableUnder title={m.dash_outcomes_table()}>
        <div className="overflow-x-auto">
          <table className={`${DATA_TABLE} min-w-[640px]`}>
            <thead>
              <tr className="border-b border-line text-left text-muted">
                <th scope="col" className="py-1.5 pr-3 font-medium">
                  {m.dash_week()}
                </th>
                {[
                  m.dash_planned(),
                  m.dash_capacity(),
                  m.dash_done(),
                  m.review_spent(),
                  m.dash_missed(),
                  m.dash_skipped(),
                ].map((label) => (
                  <th key={label} scope="col" className="py-1.5 pl-3 text-right font-medium">
                    {label}
                  </th>
                ))}
                <th scope="col" className="py-1.5 pl-3 font-medium">
                  {m.dash_note()}
                </th>
              </tr>
            </thead>
            <tbody>
              {weeks.map((week) => (
                <tr key={week.monday} className="border-b border-line-soft align-top last:border-b-0">
                  <th scope="row" className="py-1.5 pr-3 text-left font-normal whitespace-nowrap">
                    <Week monday={week.monday} onReview={onReview} />
                  </th>
                  <td className="py-1.5 pl-3 text-right">{fmtHours(week.planned)}</td>
                  <td className="py-1.5 pl-3 text-right">{fmtHours(weekFigures(plan, week.monday).capacity)}</td>
                  <td className="py-1.5 pl-3 text-right">{fmtHours(week.done)}</td>
                  <td className="py-1.5 pl-3 text-right">{fmtHours(week.spent)}</td>
                  <td className="py-1.5 pl-3 text-right">{week.missed}</td>
                  <td className="py-1.5 pl-3 text-right">{week.skipped}</td>
                  <td className="py-1.5 pl-3 whitespace-pre-line">{week.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableUnder>
    </Card>
  )
}

function Misses({ week }: { week: WeekOutcome }) {
  if (!week.missed) return null
  return (
    <span className="text-muted tabular-nums">
      {' · '}
      {m.dash_course_missed({ count: week.missed })}
      {week.skipped > 0 && `, ${m.review_skipped({ count: week.skipped })}`}
    </span>
  )
}
