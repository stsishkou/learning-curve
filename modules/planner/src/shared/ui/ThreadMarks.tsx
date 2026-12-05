/** A numbered stop on a thread, px from the top left of the drawing */
export interface ThreadSpot {
  x: number
  y: number
  index: number
}

interface Props {
  /** Where the dashed line goes, in order: the spots, and any points past them */
  line: readonly { x: number; y: number }[]
  spots: readonly ThreadSpot[]
  /** Of a spot's circle, px */
  radius: number
  /** A whole line: the parts of a topic. Dashed without it: the sittings of one session */
  solid?: boolean | undefined
  /** Thin lines to what comes before and after the chain, each from a spot outwards */
  leads?: readonly (readonly { x: number; y: number }[])[] | undefined
}

/**
 * The marks of a chain: a line in the calendar colour (`--c`, set by the caller) through its events and a numbered
 * circle on each. The sittings of a session are joined by a dashed line, the parts of a topic by a whole one, with a
 * hairline to the course's session before and after it.
 */
export function ThreadMarks({ line, spots, radius, solid = false, leads = [] }: Props) {
  return (
    <svg className="absolute inset-0 size-full overflow-visible">
      {leads.map((lead) => (
        <polyline
          key={lead.map((p) => `${p.x},${p.y}`).join(' ')}
          data-thread-lead
          points={lead.map((p) => `${p.x},${p.y}`).join(' ')}
          fill="none"
          strokeWidth={1}
          strokeLinecap="round"
          className="stroke-(--c) opacity-70"
        />
      ))}
      <polyline
        points={line.map((p) => `${p.x},${p.y}`).join(' ')}
        fill="none"
        strokeWidth={2}
        {...(solid ? {} : { strokeDasharray: '5 4' })}
        strokeLinecap="round"
        className="stroke-(--c)"
      />
      {spots.map((s) => (
        <g key={s.index}>
          <circle cx={s.x} cy={s.y} r={radius} strokeWidth={2} className="fill-surface stroke-(--c)" />
          <text
            x={s.x}
            y={s.y}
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
