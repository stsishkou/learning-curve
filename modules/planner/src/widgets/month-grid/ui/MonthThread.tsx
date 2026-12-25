import { calendarColor } from '@lc/ui'
import { useLayoutEffect, useRef, useState, type RefObject } from 'react'

import { ThreadMarks, type ThreadStop } from '../../../shared/ui'

/** A chip of the chain, by its `data-key`, with the chain's label and tie for it */
export interface ThreadPart {
  key: string
  label: string
  tied: boolean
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
}

/** The thread of a chain over the month: each chip entered at its dot, numbered, and left by its right end. */
export function MonthThread({ grid, parts, color }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [stops, setStops] = useState<ThreadStop[]>([])

  useLayoutEffect(() => {
    const area = grid.current
    const element = box.current
    if (!area || !element) return
    const origin = element.getBoundingClientRect()
    const next = parts.flatMap(({ key, label, tied }): ThreadStop[] => {
      const chip = area.querySelector(`[data-key="${CSS.escape(key)}"]`)
      if (!chip) return []
      const r = chip.getBoundingClientRect()
      const placed = {
        left: r.left - origin.left,
        right: r.right - origin.left,
        top: r.top - origin.top,
        bottom: r.bottom - origin.top,
      }
      return [{ box: placed, label, tied }]
    })
    setStops((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
  }, [grid, parts])

  return (
    <div
      ref={box}
      aria-hidden
      data-month-thread
      className="pointer-events-none absolute inset-0 motion-safe:animate-[lc-fade-in_150ms_ease-out]"
      style={calendarColor(color)}
    >
      <ThreadMarks stops={stops} radius={RADIUS} inset={DOT_X} />
    </div>
  )
}
