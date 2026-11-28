import { m } from '@lc/i18n/messages'
import { parseLocal } from '@lc/plan-domain'
import { calendarColor } from '@lc/ui'
import { useEffect, useLayoutEffect, useReducer, useRef, useState, type RefObject } from 'react'

import { eventKey } from '../../../shared/lib'
import type { ThreadPoints } from '../model/thread'

/** A numbered marker on the thread, px from the top left of the grid */
interface Spot {
  x: number
  y: number
  index: number
}

/** The spots, and where the edge markers go: the top, the left and the right of the days the scroller shows now, px */
interface Drawing {
  spots: Spot[]
  top: number
  left: number
  right: number
}

const RADIUS = 9
const SPOT_IN = 4
/** From the top of the shown days to the middle of an edge marker, and from its side to the edge, px */
const EDGE_DOWN = 16
const EDGE_IN = 6
const EDGE =
  'absolute -translate-y-1/2 rounded-full border border-(--c) bg-surface px-1.5 py-px text-[11px] font-medium whitespace-nowrap text-ink shadow-card'

interface Props {
  /** The grid's scrolling box: the sittings' cards are found in it, and the edge markers keep to what it shows */
  scroller: RefObject<HTMLElement | null>
  /** The header of the hour column: the edge markers sit under its row, which stays at the top */
  header: RefObject<HTMLElement | null>
  points: ThreadPoints
  /** The group's calendar colour */
  color: string
  /** Width of the hour column, px: the left edge marker stays clear of it */
  gutter: number
}

/**
 * The thread of a session spread over sittings, over the grid's content: a dashed line through its sittings in the
 * shown days, a number on each, and a marker at the edge for the ones before and after them. It reads where the cards
 * are drawn, so it follows their lanes, a drag and the scroll.
 */
export function SittingThread({ scroller, header, points, color, gutter }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [drawing, setDrawing] = useState<Drawing | null>(null)
  // Bumped when the grid scrolls or changes size: the cards are elsewhere on the screen then.
  const [moves, redraw] = useReducer((n: number) => n + 1, 0)

  // `points` is new on every render of the grid, the only other time its cards move, as in a drag.
  useLayoutEffect(() => {
    const area = scroller.current
    const element = box.current
    if (!area || !element) return
    const origin = element.getBoundingClientRect()
    const spots = points.inside.flatMap((sitting, i): Spot[] => {
      const key = eventKey({ uid: sitting.uid, s: parseLocal(sitting.start) })
      const card = area.querySelector(`[data-key="${CSS.escape(key)}"]`)
      if (!card) return []
      const r = card.getBoundingClientRect()
      // On the inner side of the card's coloured edge: a card in the first column has the hour column just left of it.
      const x = r.left - origin.left + SPOT_IN
      return [{ x, y: r.top - origin.top + r.height / 2, index: points.before + i + 1 }]
    })
    const next: Drawing = {
      spots,
      top: area.scrollTop + (header.current?.offsetHeight ?? 0),
      left: area.scrollLeft + gutter,
      right: area.scrollLeft + area.clientWidth,
    }
    setDrawing((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
  }, [scroller, header, points, gutter, moves])

  useEffect(() => {
    const area = scroller.current
    const element = box.current
    if (!area || !element) return undefined
    const resized = new ResizeObserver(redraw)
    resized.observe(area)
    resized.observe(element)
    area.addEventListener('scroll', redraw, { passive: true })
    return () => {
      resized.disconnect()
      area.removeEventListener('scroll', redraw)
    }
  }, [scroller])

  const spots = drawing?.spots ?? []
  const first = spots.at(0)
  const last = spots.at(-1)
  // At the top corners of what is shown, not level with the sittings: there a marker could cover a sitting's number.
  const earlier =
    drawing && first && points.before > 0 ? { x: drawing.left + EDGE_IN, y: drawing.top + EDGE_DOWN } : null
  const later = drawing && last && points.after > 0 ? { x: drawing.right - EDGE_IN, y: drawing.top + EDGE_DOWN } : null
  const line = [...(earlier ? [earlier] : []), ...spots, ...(later ? [later] : [])]
  return (
    <div
      ref={box}
      aria-hidden
      data-sitting-thread
      className="pointer-events-none absolute inset-0 z-3 motion-safe:animate-[lc-fade-in_150ms_ease-out]"
      style={calendarColor(color)}
    >
      <svg className="absolute inset-0 size-full overflow-visible">
        <polyline
          points={line.map((p) => `${p.x},${p.y}`).join(' ')}
          fill="none"
          strokeWidth={2}
          strokeDasharray="5 4"
          strokeLinecap="round"
          className="stroke-(--c)"
        />
        {spots.map((s) => (
          <g key={s.index}>
            <circle cx={s.x} cy={s.y} r={RADIUS} strokeWidth={2} className="fill-surface stroke-(--c)" />
            <text
              x={s.x}
              y={s.y}
              textAnchor="middle"
              dominantBaseline="central"
              className="fill-ink text-[10px] font-semibold tabular-nums"
            >
              {s.index}
            </text>
          </g>
        ))}
      </svg>
      {earlier && (
        <span className={EDGE} style={{ left: earlier.x, top: earlier.y }}>
          {m.sitting_earlier({ count: points.before })}
        </span>
      )}
      {later && (
        <span className={`${EDGE} -translate-x-full`} style={{ left: later.x, top: later.y }}>
          {m.sitting_later({ count: points.after })}
        </span>
      )}
    </div>
  )
}
