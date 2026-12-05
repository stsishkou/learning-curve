import { calendarColor } from '@lc/ui'
import { useLayoutEffect, useRef, useState, type RefObject } from 'react'

import { ThreadMarks, type ThreadSpot } from '../../../shared/ui'

/** A chip of the chain, by its `data-key`, and its number in the whole chain */
export interface ThreadPart {
  key: string
  index: number
}

/** The chip's left padding and half its dot, px: the number sits on the dot */
const DOT_X = 7.5
const RADIUS = 7

interface Props {
  /** The month's grid, the drawing's box: the sittings' chips are found in it */
  grid: RefObject<HTMLElement | null>
  /** In start order; a sitting without a chip, behind "+N more" or outside the grid, is left out */
  parts: ThreadPart[]
  /** The session's calendar colour */
  color: string
  /** The parts of a topic, joined by a whole line; the sittings of a session are joined by a dashed one */
  solid?: boolean | undefined
}

/** The thread of a chain over the month: a line through the chips of its events, a number on each. */
export function MonthThread({ grid, parts, color, solid }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [spots, setSpots] = useState<ThreadSpot[]>([])

  useLayoutEffect(() => {
    const area = grid.current
    const element = box.current
    if (!area || !element) return
    const origin = element.getBoundingClientRect()
    const next = parts.flatMap(({ key, index }): ThreadSpot[] => {
      const chip = area.querySelector(`[data-key="${CSS.escape(key)}"]`)
      if (!chip) return []
      const r = chip.getBoundingClientRect()
      return [{ x: r.left - origin.left + DOT_X, y: r.top - origin.top + r.height / 2, index }]
    })
    setSpots((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
  }, [grid, parts])

  return (
    <div
      ref={box}
      aria-hidden
      data-month-thread
      className="pointer-events-none absolute inset-0 motion-safe:animate-[lc-fade-in_150ms_ease-out]"
      style={calendarColor(color)}
    >
      <ThreadMarks line={spots} spots={spots} radius={RADIUS} solid={solid} />
    </div>
  )
}
