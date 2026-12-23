import { fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, startOfDay, stepSize, toMinsk, type HistoryRoad, type HistoryView } from '@lc/plan-domain'
import { useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'

import { describeStep } from '../model/describe-step'
import { digestText, foldText, stepKind, type StepKind } from '../model/digest'
import { stepTime } from '../model/weeks'
import { HistoryStepRow, keptName, keyedLines, lineTime, signOf, StartRow } from './HistoryStepRow'

/** A dot's colour by what its step did, from the look's tokens */
const COLOR: Record<StepKind, string> = {
  moved: 'var(--focus)',
  resized: 'var(--focus)',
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
/** A plain dot's radius. Closer than its diameter, the dots of a day overlap and cannot be told apart. */
const DOT = 5
/** Room for the point before the first change, and for "now" after the last day */
const LEFT = 40
const RIGHT = 44
/** Room over the highest dot for its flag and "now", and more over a crowded day for its count, clear of a pick's ring */
const TOP = 26
const COUNT = 14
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
  /** Absent where the plan cannot be changed */
  onName?: ((index: number, name: string) => Promise<void>) | undefined
}

const roadDay = (road: HistoryRoad) => startOfDay(toMinsk(Date.parse(road.at)))

/**
 * The steps as dots on a line of days, from the first change to today: a column a day, oldest at the bottom, a flag on
 * a kept point, hollow for an undone step, larger for a step that holds others, and a dashed fork for each road not
 * taken at the day it was written over. The range under it picks a point, and the point's row is drawn below.
 */
export function HistoryLine({ history, now, picked, openRoad, onPick, onAsk, onRoad, onName }: Props) {
  const { steps, cursor, detours, roads } = history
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

  const today = now === null ? null : startOfDay(now)
  const forkDays = roads.flatMap((road) => {
    const day = roadDay(road)
    return Number.isFinite(day) ? [{ road, day }] : []
  })
  // A step whose instant does not read stands on today, or on the first day that reads before the clock is known, so
  // that no column or key is NaN.
  const read = steps.map((step) => startOfDay(stepTime(step)))
  const fallback = today ?? read.find(Number.isFinite) ?? forkDays[0]?.day ?? 0
  const stepDays = read.map((day) => (Number.isFinite(day) ? day : fallback))
  const known = [...stepDays, ...forkDays.map(({ day }) => day)]
  const first = Math.min(...known)
  const last = Math.max(...known, today ?? first)
  const days = Math.round((last - first) / DAY) + 1
  const dayW = Math.max(DAY_MIN, Math.min(DAY_MAX, Math.floor((room - LEFT - RIGHT) / days)))
  const xOf = (day: number) => LEFT + Math.round((day - first) / DAY) * dayW + dayW / 2

  const perDay = new Map<number, number>()
  const changesOn = new Map<number, number>()
  for (const [i, step] of steps.entries()) {
    const day = stepDays[i] ?? first
    perDay.set(day, (perDay.get(day) ?? 0) + 1)
    changesOn.set(day, (changesOn.get(day) ?? 0) + stepSize(step))
  }
  const pitchOf = (n: number) => (n <= ROWS ? PITCH : ((ROWS - 1) * PITCH) / (n - 1))
  const isCrowded = (n: number) => pitchOf(n) < 2 * DOT
  const tallest = Math.min(Math.max(1, ...perDay.values()), ROWS)
  const base = TOP + ([...perDay.values()].some(isCrowded) ? COUNT : 0) + 12 + (tallest - 1) * PITCH
  const stacked = new Map<number, number>()
  const points = steps.map((step, i) => {
    const day = stepDays[i] ?? first
    const k = stacked.get(day) ?? 0
    stacked.set(day, k + 1)
    const y = base - 12 - k * pitchOf(perDay.get(day) ?? 1)
    return { step, to: i + 1, day, x: xOf(day), y, r: stepSize(step) > 1 ? 7 : DOT }
  })
  // A day whose dots overlap is picked as a whole, at its last step, and says how many changes it holds; the range
  // under the line still reaches each of them.
  const crowded = [...perDay]
    .filter(([, n]) => isCrowded(n))
    .map(([day, n]) => ({
      day,
      n,
      changes: changesOn.get(day) ?? n,
      end: points.findLast((point) => point.day === day)?.to ?? 0,
    }))
  const crowdOf = new Map(
    crowded.map(({ day, changes }) => [day, m.history_line_crowded({ count: changes, day: fmtShort(day) })]),
  )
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

  /** A point in words: the dot's title and what the scrubber says, with how many changes its day holds when crowded */
  function said(to: number, crowd = true): string {
    const step = steps[to - 1]
    const point = points[to - 1]
    const here = to === cursor ? m.history_here() : undefined
    if (!step) return [m.history_start(), here].filter((part) => part !== undefined).join(' · ')
    const state = stateOf(to)
    const kept = keptName(step)
    return [
      `${signOf(step, state)} ${describeStep(step)}`,
      kept === undefined ? undefined : `⚑ ${kept}`,
      stepSize(step) > 1 ? foldText(step) : undefined,
      lineTime(step),
      crowd && point ? crowdOf.get(point.day) : undefined,
      state === 'undone' ? m.history_undone() : here,
    ]
      .filter((part) => part !== undefined)
      .join(' · ')
  }

  // The picked point stays in view as the scrubber moves it, and the line opens on it; a scroll the person made stays
  // until the point moves.
  const follow = (shown === 0 ? start : points[shown - 1])?.x
  useLayoutEffect(() => {
    const el = box.current
    if (!el || follow === undefined) return
    if (follow < el.scrollLeft + 32 || follow > el.scrollLeft + el.clientWidth - 48) {
      el.scrollLeft = follow - el.clientWidth / 2
    }
  }, [follow])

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
                  fontSize="0.75rem"
                  fontWeight={isToday ? 600 : 400}
                  fill={isToday ? 'var(--today)' : 'var(--muted)'}
                >
                  {date.getUTCDate()}
                </text>
                {(d === 0 || date.getUTCDate() === 1) && (
                  <text x={x + 4} y={base + band + 25} fontSize="0.75rem" fill="var(--muted)">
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
          {crowded.map(({ day, n, changes, end }) => {
            const x = xOf(day)
            const top = base - 12 - (n - 1) * pitchOf(n)
            const count = crowdOf.get(day)
            return (
              <g key={day} data-point={end} data-crowded={day} className="cursor-pointer">
                <title>{`${count} · ${said(end, false)}`}</title>
                <rect x={x - dayW / 2} y={top - 26} width={dayW} height={base - top + 26} fill="transparent" />
                <text x={x} y={top - 15} textAnchor="middle" fontSize="0.75rem" fontWeight={600} fill="var(--muted)">
                  {changes}
                </text>
              </g>
            )
          })}
          {points.map(({ step, to, day, x, y, r }) => {
            const color = COLOR[stepKind(step)]
            const alone = !crowdOf.has(day)
            return (
              <g
                key={to}
                data-point={alone ? to : undefined}
                className={alone ? 'cursor-pointer' : 'pointer-events-none'}
              >
                {alone && <title>{said(to)}</title>}
                {alone && <circle cx={x} cy={y} r={r + 3} fill="transparent" />}
                <circle
                  cx={x}
                  cy={y}
                  r={r}
                  fill={to > cursor ? 'var(--surface)' : color}
                  stroke={color}
                  strokeWidth={1.5}
                />
                {keptName(step) !== undefined && (
                  <text x={x - 20} y={y + 4} fontSize="0.75rem" fill="var(--focus)" aria-hidden>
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
              fontSize="0.75rem"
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
      <ul
        className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-1 text-[0.75rem] text-muted"
        aria-label={m.history_legend()}
      >
        <Legend mark={<circle cx={6} cy={6} r={4} fill="var(--muted)" />}>{m.history_legend_change()}</Legend>
        <Legend mark={<circle cx={6} cy={6} r={4} fill="var(--surface)" stroke="var(--muted)" strokeWidth={1.5} />}>
          {m.history_undone()}
        </Legend>
        <Legend mark={<circle cx={6} cy={6} r={5.5} fill="var(--muted)" />}>{m.history_legend_fold()}</Legend>
        <Legend
          mark={
            <text x={6} y={10} textAnchor="middle" fontSize="0.75rem" fill="var(--focus)">
              ⚑
            </text>
          }
        >
          {m.history_legend_kept()}
        </Legend>
        <Legend
          width={22}
          mark={
            <>
              <path d="M2 1 Q2 8 8 8 L14 8" fill="none" stroke="var(--muted)" strokeDasharray="2 2" strokeWidth={1.5} />
              <circle cx={18} cy={8} r={3} fill="var(--surface)" stroke="var(--muted)" strokeDasharray="2 2" />
            </>
          }
        >
          {m.history_legend_road()}
        </Legend>
      </ul>
      {row ? (
        <ol className="grid grid-cols-[minmax(0,1fr)]">
          <HistoryStepRow
            key={shown}
            step={row}
            index={shown - 1}
            state={stateOf(shown)}
            picked={picked !== null}
            time={lineTime(row)}
            detour={detours.some(([firstOf]) => firstOf === shown - 1)}
            bracketed={false}
            tidying={false}
            onName={onName && ((name) => onName(shown - 1, name))}
          />
        </ol>
      ) : (
        <StartRow cursor={cursor} picked={picked !== null} />
      )}
    </div>
  )
}

/** One mark of the line and what it means */
function Legend({ mark, width = 12, children }: { mark: ReactNode; width?: number; children: ReactNode }) {
  return (
    <li className="inline-flex items-center gap-1.5">
      <svg width={width} height={12} aria-hidden className="flex-none">
        {mark}
      </svg>
      {children}
    </li>
  )
}
