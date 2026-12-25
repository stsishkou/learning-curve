import { useRootFontScale } from '@lc/ui'

/** Where an event of a chain is drawn, px from the top left of the drawing */
export interface ThreadBox {
  left: number
  right: number
  top: number
  bottom: number
}

/** An event of the chain, the text of its circle, and whether the link into it joins two sittings of one session */
export interface ThreadStop {
  box: ThreadBox
  label: string
  tied: boolean
}

/** A point off the chain's drawn stops, at an edge marker; `tied` as for a stop */
interface ThreadEnd {
  x: number
  y: number
  tied?: boolean | undefined
}

interface Props {
  /** The events of the chain that are drawn, in order */
  stops: readonly ThreadStop[]
  /** Of a stop's numbered circle, px */
  radius: number
  /** How far inside its left edge an event is entered, px */
  inset: number
  /** Thin links to what comes before and after the chain: each from one event to the next */
  leads?: readonly (readonly [ThreadBox, ThreadBox])[] | undefined
  /** A point the chain comes from before its first stop, and one it goes on to after its last: the edge markers */
  from?: ThreadEnd | null | undefined
  to?: ThreadEnd | null | undefined
}

const middle = (box: ThreadBox) => (box.top + box.bottom) / 2
const at = (p: { x: number; y: number }): ThreadBox => ({ left: p.x, right: p.x, top: p.y, bottom: p.y })
/** The least a curve bends out of an event before it turns to the next, px */
const BEND = 14
const EXIT = 3
/** Width of a label's character past the two a circle holds, px at the usual root font size: the label is in rem */
const GLYPH = 9.5
// A link between two events stacked in one column runs down their entries, on a week card's 4 px coloured edge and
// the 2 px ring of a card in the thread, both the link's own colour: a band of the surface under it keeps it seen.
const CASING = 6

/** Where a link leaves `a` for `b`: its right edge when `b` is further right, its bottom edge otherwise. */
function exitOf(a: ThreadBox, b: ThreadBox, inset: number): { x: number; y: number; side: 'right' | 'bottom' | 'in' } {
  if (b.left >= a.right) return { x: a.right, y: middle(a), side: 'right' }
  // Stacked in one column: the link runs down the left edge, from one entry to the next.
  if (Math.abs(b.left - a.left) < 1 && b.top >= a.bottom - 1) return { x: a.left + inset, y: middle(a), side: 'in' }
  return { x: (a.left + a.right) / 2, y: a.bottom, side: 'bottom' }
}

/**
 * The link from one event to the next: it leaves the first by its right or bottom edge and enters the next at the
 * middle of its left edge, so it never runs over the text of either.
 */
function linkPath(a: ThreadBox, b: ThreadBox, inset: number): string {
  const from = exitOf(a, b, inset)
  const to = { x: b.left + inset, y: middle(b) }
  if (from.side === 'in') return `M${from.x},${from.y} L${to.x},${to.y}`
  if (from.side === 'right') {
    const bend = Math.max(BEND, (to.x - from.x) / 2)
    return `M${from.x},${from.y} C${from.x + bend},${from.y} ${to.x - bend},${to.y} ${to.x},${to.y}`
  }
  const drop = Math.max(BEND, (to.y - from.y) / 2)
  return `M${from.x},${from.y} C${from.x},${from.y + drop} ${to.x - 2 * BEND},${to.y} ${to.x},${to.y}`
}

/**
 * The marks of a chain in the calendar colour (`--c`, set by the caller): each event is entered at a numbered circle
 * on its left edge and left by a dot on its right or bottom edge, and a curve joins one event's exit to the next
 * one's entry. Two sittings of one session are joined by a dashed link, anything else by a whole one, with a thin
 * link to the course's session before and after a topic.
 */
export function ThreadMarks({ stops, radius, inset, leads = [], from, to }: Props) {
  const rem = useRootFontScale()
  const points = [
    ...(from ? [{ box: at(from), tied: false }] : []),
    ...stops,
    ...(to ? [{ box: at(to), tied: to.tied ?? false }] : []),
  ]
  const links = points.flatMap(({ box }, i) => {
    const next = points[i + 1]
    return next ? [{ a: box, b: next.box, tied: next.tied }] : []
  })
  return (
    <svg className="absolute inset-0 size-full overflow-visible">
      {leads.map(([a, b]) => (
        <path
          key={linkPath(a, b, inset)}
          data-thread-lead
          d={linkPath(a, b, inset)}
          fill="none"
          strokeWidth={1}
          strokeLinecap="round"
          className="stroke-(--c) opacity-70"
        />
      ))}
      {links.map(({ a, b, tied }) => {
        const exit = exitOf(a, b, inset)
        return (
          <g key={linkPath(a, b, inset)}>
            {exit.side === 'in' && (
              <path
                data-thread-casing
                d={linkPath(a, b, inset)}
                fill="none"
                strokeWidth={CASING}
                className="stroke-surface"
              />
            )}
            <path
              data-thread-link
              d={linkPath(a, b, inset)}
              fill="none"
              strokeWidth={2}
              {...(tied ? { strokeDasharray: '5 4' } : {})}
              strokeLinecap="round"
              className="stroke-(--c)"
            />
            {exit.side !== 'in' && a.right > a.left && (
              <circle data-thread-exit cx={exit.x} cy={exit.y} r={EXIT} className="fill-(--c)" />
            )}
          </g>
        )
      })}
      {stops.map((s) => {
        // A circle holds two characters, `10` or `2a`; a longer label stretches it into a pill.
        const width = 2 * radius + Math.max(0, s.label.length - 2) * GLYPH * rem
        return (
          <g key={s.label}>
            <rect
              x={s.box.left + inset - width / 2}
              y={middle(s.box) - radius}
              width={width}
              height={2 * radius}
              rx={radius}
              strokeWidth={2}
              className="fill-surface stroke-(--c)"
            />
            <text
              x={s.box.left + inset}
              y={middle(s.box)}
              textAnchor="middle"
              dominantBaseline="central"
              className="fill-ink text-[0.75rem] font-semibold tabular-nums"
            >
              {s.label}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
