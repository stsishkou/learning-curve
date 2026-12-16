import { m } from '@lc/i18n/messages'
import { DAY, startOfDay, stepSize, toMinsk, type HistoryRoad, type HistoryView } from '@lc/plan-domain'
import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react'

import { describeStep } from '../model/describe-step'
import { digestText, foldText, stepKind, type StepKind } from '../model/digest'
import { stepTime } from '../model/weeks'
import { HistoryStepRow, keptName, keyedLines, lineTime, signOf } from './HistoryStepRow'

/** A dot's colour by what its step did, from the look's tokens */
const COLOR: Record<StepKind, string> = {
  moved: 'var(--focus)',
  longer: 'var(--focus)',
  added: 'var(--ink)',
  course: 'var(--ink)',
  review: 'var(--ink)',
  removed: 'var(--today)',
  replanned: 'var(--today)',
  done: 'var(--muted)',
  setting: 'var(--muted)',
  other: 'var(--muted)',
}

/** A day's column: wider while the line fits its box, never narrower than a column of dots needs */
const DAY_MIN = 28
const DAY_MAX = 52
/** Between the dots of one day, until a day holds more than `ROWS`: then its dots close up to the same height */
const PITCH = 14
const ROWS = 8
/** Room for the point before the first change, and for "now" after the last day */
const LEFT = 40
const RIGHT = 44
/** Room over the highest dot for its flag and "now" */
const TOP = 26
/** Between the dots of a road, and between roads whose dots would cross */
const ROAD_STEP = 12
const LANE = 14
/** A road draws this many dots at most; its title counts them all */
const ROAD_DOTS = 8

interface Props {
  history: HistoryView
  /** Minsk wall-clock ms: the line runs to today; null before the clock is known */
  now: number | null
  /** The point the strip is about, when it is not the current one */
  picked: number | null
  /** The road opened under the line */
  openRoad: string | null
  /** Picks a point and never moves the plan; the current point takes the pick off */
  onPick: (to: number) => void
  /** Enter on the scrubber: the strip's answer takes the focus */
  onAsk: () => void
  onRoad: (id: string) => void
  onName: (index: number, name: string) => Promise<void>
}

const roadDay = (road: HistoryRoad) => startOfDay(toMinsk(Date.parse(road.at)))

/**
 * The steps as dots on a line of days, from the first change to today: a column a day, oldest at the bottom, a flag on
 * a kept point, hollow for an undone step, larger for a step that holds others, and a dashed fork for each road not
 * taken at the day it was written over. The range under it picks a point, and the point's row is drawn below.
 */
export function HistoryLine({ history, now, picked, openRoad, onPick, onAsk, onRoad, onName }: Props) {
  const { steps, cursor, loops, roads } = history
  const box = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState(0)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return undefined
    const measure = () => setRoom(el.clientWidth)
    measure()
    const resized = new ResizeObserver(measure)
    resized.observe(el)
    return () => resized.disconnect()
  }, [])
  const shown = picked ?? cursor

  const stepDays = steps.map((step) => startOfDay(stepTime(step)))
  const forkDays = roads.flatMap((road) => {
    const day = roadDay(road)
    return Number.isFinite(day) ? [{ road, day }] : []
  })
  const known = [...stepDays, ...forkDays.map(({ day }) => day)].filter(Number.isFinite)
  const today = now === null ? null : startOfDay(now)
  const first = Math.min(...known)
  const last = Math.max(...known, today ?? first)
  const days = Math.round((last - first) / DAY) + 1
  const dayW = Math.max(DAY_MIN, Math.min(DAY_MAX, Math.floor((room - LEFT - RIGHT) / days)))
  const xOf = (day: number) => LEFT + Math.round((day - first) / DAY) * dayW + dayW / 2

  const perDay = new Map<number, number>()
  for (const day of stepDays) perDay.set(day, (perDay.get(day) ?? 0) + 1)
  const tallest = Math.min(Math.max(1, ...perDay.values()), ROWS)
  const base = TOP + 12 + (tallest - 1) * PITCH
  const stacked = new Map<number, number>()
  const points = steps.map((step, i) => {
    const day = stepDays[i] ?? first
    const n = perDay.get(day) ?? 1
    const k = stacked.get(day) ?? 0
    stacked.set(day, k + 1)
    const pitch = n <= ROWS ? PITCH : ((ROWS - 1) * PITCH) / (n - 1)
    return { step, to: i + 1, x: xOf(day), y: base - 12 - k * pitch, r: stepSize(step) > 1 ? 7 : 5 }
  })
  const start = { x: LEFT - 16, y: base }

  // Roads whose dots would cross take the next lane down.
  const ends: number[] = []
  const forks = forkDays
    .toSorted((a, b) => a.day - b.day)
    .map(({ road, day }) => {
      const x = xOf(day)
      const dots = Math.min(road.steps.length, ROAD_DOTS)
      const end = x + 14 + (dots - 1) * ROAD_STEP
      let lane = ends.findIndex((taken) => taken + 8 < x)
      if (lane < 0) lane = ends.push(end) - 1
      else ends[lane] = end
      return { road, x, dots, y: base + 14 + lane * LANE }
    })
  const band = forks.length ? 22 + (ends.length - 1) * LANE : 6
  const height = base + band + 30
  const width = LEFT + days * dayW + RIGHT

  const stateOf = (to: number) => (to === cursor ? 'now' : to > cursor ? 'undone' : undefined)

  /** A point in words: the dot's title and what the scrubber says */
  function said(to: number): string {
    const step = steps[to - 1]
    const here = to === cursor ? m.history_here() : undefined
    if (!step) return [m.history_start(), here].filter((part) => part !== undefined).join(' · ')
    const state = stateOf(to)
    const kept = keptName(step)
    return [
      `${signOf(step, state)} ${describeStep(step)}`,
      kept === undefined ? undefined : `⚑ ${kept}`,
      stepSize(step) > 1 ? foldText(step) : undefined,
      lineTime(step),
      state === 'undone' ? m.history_undone() : here,
    ]
      .filter((part) => part !== undefined)
      .join(' · ')
  }

  // The picked point stays in view as the scrubber moves it, and the line opens on it. Only then: a render for another
  // reason, such as the clock, must not take back a scroll the person made.
  const followed = useRef('')
  useLayoutEffect(() => {
    const el = box.current
    const point = shown === 0 ? start : points[shown - 1]
    const key = `${shown} ${dayW}`
    if (!el || !point || followed.current === key) return
    followed.current = key
    if (point.x < el.scrollLeft + 32 || point.x > el.scrollLeft + el.clientWidth - 48) {
      el.scrollLeft = point.x - el.clientWidth / 2
    }
  })

  function choose(e: MouseEvent<SVGSVGElement>) {
    if (!(e.target instanceof Element)) return
    const fork = e.target.closest<SVGElement>('[data-fork]')?.dataset['fork']
    if (fork !== undefined) {
      onRoad(fork)
      return
    }
    const point = e.target.closest<SVGElement>('[data-point]')?.dataset['point']
    if (point !== undefined) onPick(Number(point))
  }

  const row = steps[shown - 1]
  const current = shown === 0 ? start : points[shown - 1]
  const here = cursor === 0 ? start : points[cursor - 1]

  return (
    <div className="grid gap-2" data-history-line>
      <div
        ref={box}
        className="overflow-x-auto overscroll-x-contain rounded-xl border border-line"
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region without controls must be reachable from the keyboard
        tabIndex={0}
        data-line
      >
        {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- the keyboard picks with the range under the line */}
        <svg width={width} height={height} className="block" role="img" aria-label={m.history_line()} onClick={choose}>
          {Array.from({ length: days }, (_, d) => {
            const day = first + d * DAY
            const date = new Date(day)
            const x = LEFT + d * dayW
            const isToday = day === today
            return (
              <g key={day}>
                {date.getUTCDay() === 1 && <line x1={x} x2={x} y1={TOP - 14} y2={base} stroke="var(--line)" />}
                <text
                  x={x + dayW / 2}
                  y={base + band + 12}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontWeight={isToday ? 600 : 400}
                  fill={isToday ? 'var(--today)' : 'var(--muted)'}
                >
                  {date.getUTCDate()}
                </text>
                {(d === 0 || date.getUTCDate() === 1) && (
                  <text x={x + 4} y={base + band + 25} fontSize={10.5} fill="var(--muted)">
                    {m.date_month_short({ month: date.getUTCMonth() + 1 })}
                  </text>
                )}
              </g>
            )
          })}
          <line x1={start.x - 6} x2={width - RIGHT + 8} y1={base} y2={base} stroke="var(--muted)" strokeWidth={1.5} />
          {forks.map(({ road, x, dots, y }) => {
            const end = x + 14 + (dots - 1) * ROAD_STEP
            const open = road.id === openRoad
            return (
              <g key={road.id} data-fork={road.id} className="cursor-pointer">
                <title>{`${m.history_roads()} · ${lineTime(road)} · ${m.history_fold({ count: road.steps.length, digest: digestText(road.steps) })}`}</title>
                <rect x={x - 4} y={base} width={end - x + 12} height={y - base + 8} fill="transparent" />
                <path
                  d={`M${x} ${base} Q${x} ${y} ${x + 10} ${y} L${end} ${y}`}
                  fill="none"
                  stroke={open ? 'var(--ink)' : 'var(--muted)'}
                  strokeDasharray="3 3"
                  strokeWidth={open ? 2 : 1.5}
                />
                {keyedLines(road.steps.slice(0, dots)).map(({ key }, k) => (
                  <circle
                    key={key}
                    cx={x + 14 + k * ROAD_STEP}
                    cy={y}
                    r={4}
                    fill="var(--surface)"
                    stroke={open ? 'var(--ink)' : 'var(--muted)'}
                    strokeDasharray="2 2"
                  />
                ))}
              </g>
            )
          })}
          {here && (
            <circle
              cx={here.x}
              cy={here.y}
              r={(cursor === 0 ? 5 : (points[cursor - 1]?.r ?? 5)) + 4}
              fill="var(--focus)"
              fillOpacity={0.18}
              pointerEvents="none"
            />
          )}
          <g data-point={0} className="cursor-pointer">
            <title>{said(0)}</title>
            <rect x={start.x - 9} y={start.y - 9} width={18} height={18} fill="transparent" />
            <rect
              x={start.x - 4.5}
              y={start.y - 4.5}
              width={9}
              height={9}
              rx={2}
              fill={cursor === 0 ? 'var(--focus)' : 'var(--surface)'}
              stroke={cursor === 0 ? 'var(--focus)' : 'var(--muted)'}
              strokeWidth={1.5}
            />
          </g>
          {points.map(({ step, to, x, y, r }) => {
            const color = COLOR[stepKind(step)]
            return (
              <g key={to} data-point={to} className="cursor-pointer">
                <title>{said(to)}</title>
                <circle cx={x} cy={y} r={r + 3} fill="transparent" />
                <circle
                  cx={x}
                  cy={y}
                  r={r}
                  fill={to > cursor ? 'var(--surface)' : color}
                  stroke={color}
                  strokeWidth={1.5}
                />
                {keptName(step) !== undefined && (
                  <text x={x - 20} y={y + 4} fontSize={11} fill="var(--focus)" aria-hidden>
                    ⚑
                  </text>
                )}
              </g>
            )
          })}
          {picked !== null && current && (
            <circle
              cx={current.x}
              cy={current.y}
              r={shown === 0 ? 10 : (points[shown - 1]?.r ?? 5) + 5}
              fill="none"
              stroke="var(--focus)"
              strokeWidth={2}
              pointerEvents="none"
            />
          )}
          {here && (
            <text
              x={here.x + 11}
              y={here.y + 4}
              fontSize={11}
              fontWeight={600}
              fill="var(--focus)"
              stroke="var(--surface)"
              strokeWidth={3}
              paintOrder="stroke"
              pointerEvents="none"
            >
              {m.history_here()}
            </text>
          )}
        </svg>
      </div>
      <input
        type="range"
        className="w-full"
        min={0}
        max={steps.length}
        step={1}
        value={shown}
        aria-label={m.history_line_scrub()}
        aria-valuetext={said(shown)}
        onChange={(e) => onPick(Number(e.currentTarget.value))}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          onAsk()
        }}
      />
      {row ? (
        <ol className="grid grid-cols-[minmax(0,1fr)]">
          <HistoryStepRow
            key={shown}
            step={row}
            index={shown - 1}
            state={stateOf(shown)}
            picked={picked !== null}
            time={lineTime(row)}
            detour={loops.some(([firstOf]) => firstOf === shown - 1)}
            bracketed={false}
            tidying={false}
            onName={(name) => onName(shown - 1, name)}
          />
        </ol>
      ) : (
        <p
          className={`grid grid-cols-[22px_minmax(0,1fr)_auto] items-baseline gap-x-2.5 rounded-xl border px-3 py-1.5 text-[13.5px] ${
            cursor === 0
              ? 'border-focus bg-[color-mix(in_srgb,var(--focus)_10%,var(--surface))]'
              : 'border-dashed border-focus'
          }`}
        >
          <span aria-hidden className={`text-center ${cursor === 0 ? 'text-focus' : 'text-muted'}`}>
            {cursor === 0 ? '●' : '○'}
          </span>
          <span>{m.history_start()}</span>
          <span className="text-[12.5px] text-muted">{cursor === 0 ? m.history_here() : ''}</span>
        </p>
      )}
    </div>
  )
}
