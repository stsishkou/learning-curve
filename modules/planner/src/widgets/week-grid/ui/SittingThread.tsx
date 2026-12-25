import { m } from '@lc/i18n/messages'
import { parseLocal, type PlanEvent } from '@lc/plan-domain'
import { calendarColor } from '@lc/ui'
import { useEffect, useLayoutEffect, useReducer, useRef, useState, type RefObject } from 'react'

import { eventKey, type ChainMark } from '../../../shared/lib'
import { ThreadMarks, type ThreadBox, type ThreadStop } from '../../../shared/ui'
import type { ThreadPoints } from '../model/thread'

/** The spots, and where the edge markers go: the top, the left and the right of the days the scroller shows now, px */
interface Drawing {
  stops: ThreadStop[]
  /** The cards of the session before the chain and after it, when they are drawn: a thin link goes to each */
  before: ThreadBox | null
  after: ThreadBox | null
  top: number
  left: number
  right: number
}

const RADIUS = 7
// A card's entry is on its coloured edge: further in it covers the first letter of a narrow card's title, further out
// the hour column.
const SPOT_IN = 1
/** From the top of the shown days to the middle of an edge marker, and from its side to the edge, px */
const EDGE_DOWN = 16
const EDGE_IN = 6
const EDGE =
  'absolute -translate-y-1/2 rounded-full border border-(--c) bg-surface px-1.5 py-px text-[0.75rem] font-medium whitespace-nowrap text-ink shadow-card'

interface Props {
  /** The grid's scrolling box: the sittings' cards are found in it, and the edge markers keep to what it shows */
  scroller: RefObject<HTMLElement | null>
  /** The day names and the all-day row, which stay at the top: the edge markers sit under them */
  header: RefObject<HTMLElement | null>
  points: ThreadPoints
  /** The group's calendar colour */
  color: string
  /** Width of the hour column, px: the left edge marker stays clear of it */
  gutter: number
  /** The chain's label and tie of each event, by uid */
  marks: ReadonlyMap<string, ChainMark>
  /** The course's session before the chain and after it: a hairline goes to each that is on screen */
  around?: { before: PlanEvent | null; after: PlanEvent | null } | undefined
}

/**
 * The thread of a chain, over the grid's content: a line through its events in the shown days (the sittings of a
 * session, or the parts of a topic), a number on each, and a marker at the edge for the ones before and after them. It reads where the cards
 * are drawn, so it follows their lanes, a drag and the scroll.
 */
export function SittingThread({ scroller, header, points, color, gutter, marks, around }: Props) {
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
    const boxOf = (event: PlanEvent | null | undefined): ThreadBox | null => {
      if (!event) return null
      const key = eventKey({ uid: event.uid, s: parseLocal(event.start) })
      const r = area.querySelector(`[data-key="${CSS.escape(key)}"]`)?.getBoundingClientRect()
      if (!r) return null
      return {
        left: r.left - origin.left,
        right: r.right - origin.left,
        top: r.top - origin.top,
        bottom: r.bottom - origin.top,
      }
    }
    const stops = points.inside.flatMap((sitting): ThreadStop[] => {
      const placed = boxOf(sitting)
      const mark = marks.get(sitting.uid)
      return placed && mark ? [{ box: placed, ...mark }] : []
    })
    const next: Drawing = {
      stops,
      // A thin link starts at the chain's own end: with parts off screen on that side, the edge marker is the end.
      before: points.before === 0 ? boxOf(around?.before) : null,
      after: points.after === 0 ? boxOf(around?.after) : null,
      top: area.scrollTop + (header.current?.offsetHeight ?? 0),
      left: area.scrollLeft + gutter,
      right: area.scrollLeft + area.clientWidth,
    }
    setDrawing((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
  }, [scroller, header, points, gutter, moves, around, marks])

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

  const stops = drawing?.stops ?? []
  const first = stops.at(0)
  const last = stops.at(-1)
  // At the top corners of what is shown, not level with the sittings: there a marker could cover a sitting's number.
  const earlier =
    drawing && first && points.before > 0 ? { x: drawing.left + EDGE_IN, y: drawing.top + EDGE_DOWN } : null
  const later =
    drawing && last && points.after > 0
      ? {
          x: drawing.right - EDGE_IN,
          y: drawing.top + EDGE_DOWN,
          tied: points.next !== null && marks.get(points.next.uid)?.tied === true,
        }
      : null
  const leads: [ThreadBox, ThreadBox][] = [
    ...(drawing?.before && first ? [[drawing.before, first.box] satisfies [ThreadBox, ThreadBox]] : []),
    ...(drawing?.after && last ? [[last.box, drawing.after] satisfies [ThreadBox, ThreadBox]] : []),
  ]
  return (
    <div
      ref={box}
      aria-hidden
      data-sitting-thread
      className="pointer-events-none absolute inset-0 z-3 motion-safe:animate-[lc-fade-in_150ms_ease-out]"
      style={calendarColor(color)}
    >
      <ThreadMarks stops={stops} radius={RADIUS} inset={SPOT_IN} leads={leads} from={earlier} to={later} />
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
