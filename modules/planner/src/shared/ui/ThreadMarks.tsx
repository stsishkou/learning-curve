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
}

/**
 * The marks of a session spread over sittings: a dashed line in the calendar colour (`--c`, set by the caller) through
 * its sittings and a numbered circle on each.
 */
export function ThreadMarks({ line, spots, radius }: Props) {
  return (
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
