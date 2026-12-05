/** Where an event of a chain is drawn, px from the top left of the drawing */
export interface ThreadBox {
  left: number
  right: number
  top: number
  bottom: number
}

/** An event of the chain and its number in it */
export interface ThreadStop {
  box: ThreadBox
  index: number
}

interface Props {
  /** The events of the chain that are drawn, in order */
  stops: readonly ThreadStop[]
  /** Of a stop's numbered circle, px */
  radius: number
  /** How far inside its left edge an event is entered, px */
  inset: number
  /** A whole line: the parts of a topic. Dashed without it: the sittings of one session */
  solid?: boolean | undefined
  /** Thin links to what comes before and after the chain: each from one event to the next */
  leads?: readonly (readonly [ThreadBox, ThreadBox])[] | undefined
  /** A point the chain comes from before its first stop, and one it goes on to after its last: the edge markers */
  from?: { x: number; y: number } | null | undefined
  to?: { x: number; y: number } | null | undefined
}

const middle = (box: ThreadBox) => (box.top + box.bottom) / 2
const at = (p: { x: number; y: number }): ThreadBox => ({ left: p.x, right: p.x, top: p.y, bottom: p.y })
/** The least a curve bends out of an event before it turns to the next, px */
const BEND = 14
const EXIT = 3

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
 * one's entry. The sittings of a session are joined by dashed links, the parts of a topic by whole ones, with a thin
 * link to the course's session before and after it.
 */
export function ThreadMarks({ stops, radius, inset, solid = false, leads = [], from, to }: Props) {
  const boxes = [...(from ? [at(from)] : []), ...stops.map((s) => s.box), ...(to ? [at(to)] : [])]
  const links = boxes.flatMap((box, i) => {
    const next = boxes[i + 1]
    return next ? [{ a: box, b: next }] : []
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
      {links.map(({ a, b }) => {
        const exit = exitOf(a, b, inset)
        return (
          <g key={linkPath(a, b, inset)}>
            <path
              data-thread-link
              d={linkPath(a, b, inset)}
              fill="none"
              strokeWidth={2}
              {...(solid ? {} : { strokeDasharray: '5 4' })}
              strokeLinecap="round"
              className="stroke-(--c)"
            />
            {exit.side !== 'in' && a.right > a.left && (
              <circle data-thread-exit cx={exit.x} cy={exit.y} r={EXIT} className="fill-(--c)" />
            )}
          </g>
        )
      })}
      {stops.map((s) => (
        <g key={s.index}>
          <circle
            cx={s.box.left + inset}
            cy={middle(s.box)}
            r={radius}
            strokeWidth={2}
            className="fill-surface stroke-(--c)"
          />
          <text
            x={s.box.left + inset}
            y={middle(s.box)}
            textAnchor="middle"
            dominantBaseline="central"
            className={`fill-ink font-semibold tabular-nums ${radius < 9 ? 'text-[9px]' : 'text-[10px]'}`}
          >
            {s.index}
          </text>
        </g>
      ))}
    </svg>
  )
}
