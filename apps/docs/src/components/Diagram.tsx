import { type ReactNode, useId } from 'react'

import { diagramByName } from '../content/diagrams'
import { isCodeLabel, labelText } from '../content/diagrams/labels'
import type { Label, SequenceDiagram, TopologyDiagram } from '../content/diagrams/types'
import { edgeMarks, sequenceLayout, topologyLayout } from './diagram-layout'

const WIDTH = 960
const ACTOR_H = 40

// The place of a message or an edge in its list is what tells it from another between the same two ends.
const steps = <T,>(items: readonly T[]): readonly { item: T; step: number }[] =>
  items.map((item, index) => ({ item, step: index + 1 }))

// SVG text takes no `translate` attribute, so a name from the code carries the class translators honour instead.
/** A label as SVG text: a name from the code in the mono face and never translated, prose as it is. */
function LabelText({
  label,
  x,
  y,
  anchor = 'middle',
  className = '',
}: {
  label: Label
  x: number
  y: number
  anchor?: 'middle' | 'start'
  className?: string
}) {
  const code = isCodeLabel(label)
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      className={`${code ? 'notranslate font-mono text-[13px]' : 'text-[14px]'} ${className}`}
    >
      {labelText(label)}
    </text>
  )
}

function Arrowhead({ id }: { id: string }) {
  return (
    <defs>
      <marker
        id={id}
        viewBox="0 0 10 10"
        refX="9"
        refY="5"
        markerWidth="7"
        markerHeight="7"
        orient="auto-start-reverse"
      >
        <path d="M0 0 10 5 0 10z" className="fill-muted" />
      </marker>
    </defs>
  )
}

function Sequence({ diagram, titleId }: { diagram: SequenceDiagram; titleId: string }) {
  const arrow = useId()
  const layout = sequenceLayout(diagram, WIDTH)
  const box = Math.min(WIDTH / Math.max(diagram.actors.length, 1) - 24, 220)
  return (
    <svg viewBox={`0 0 ${WIDTH} ${layout.height}`} className="h-auto w-full" role="img" aria-labelledby={titleId}>
      <Arrowhead id={arrow} />
      {diagram.actors.map((actor, index) => {
        const x = layout.actors[index]?.x ?? 0
        return (
          <g key={actor.id}>
            <line
              x1={x}
              y1={layout.top}
              x2={x}
              y2={layout.height - 10}
              className="stroke-line [stroke-dasharray:3_5]"
              strokeWidth={1.5}
            />
            <rect
              x={x - box / 2}
              y={10}
              width={box}
              height={ACTOR_H}
              rx={10}
              className="fill-surface stroke-line"
              strokeWidth={1.5}
            />
            <LabelText label={actor.label} x={x} y={10 + ACTOR_H / 2 + 5} className="fill-ink font-semibold" />
          </g>
        )
      })}
      {steps(diagram.messages).map(({ item: message, step }) => {
        const row = layout.rows[step - 1]
        if (!row) return null
        const own = row.x1 === row.x2
        const middle = own ? row.x1 + 54 : (row.x1 + row.x2) / 2
        // Stops short of the lifeline, so the arrowhead does not sit on it.
        const end = row.x2 + (row.x2 > row.x1 ? -3 : 3)
        return (
          <g key={step}>
            <path
              d={own ? `M${row.x1} ${row.y - 8} h44 v16 h-${44 - 3}` : `M${row.x1} ${row.y} L${end} ${row.y}`}
              className={`fill-none ${message.reply ? 'stroke-focus [stroke-dasharray:6_5]' : 'stroke-muted'}`}
              strokeWidth={1.75}
              markerEnd={`url(#${arrow})`}
            />
            <LabelText
              label={message.label}
              x={middle}
              y={own ? row.y + 4 : row.y - 9}
              anchor={own ? 'start' : 'middle'}
              className="fill-ink"
            />
            {message.note && (
              <text
                x={middle}
                y={own ? row.y + 21 : row.y + 17}
                textAnchor={own ? 'start' : 'middle'}
                className="fill-muted text-[12px]"
              >
                {message.note}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

function Topology({ diagram, titleId }: { diagram: TopologyDiagram; titleId: string }) {
  const arrow = useId()
  const layout = topologyLayout(diagram, WIDTH)
  const marks = edgeMarks(diagram, layout)
  const box = (id: string) => layout.nodes.find((node) => node.id === id)
  return (
    <svg viewBox={`0 0 ${WIDTH} ${layout.height}`} className="h-auto w-full" role="img" aria-labelledby={titleId}>
      <Arrowhead id={arrow} />
      {diagram.lanes.map((lane, index) => {
        const column = layout.lanes[index]
        if (!column) return null
        return (
          <g key={lane.id}>
            {index > 0 && (
              <line
                x1={column.x}
                y1={8}
                x2={column.x}
                y2={layout.height - 8}
                className="stroke-line-soft"
                strokeWidth={1.5}
              />
            )}
            <text
              x={column.x + column.w / 2}
              y={24}
              textAnchor="middle"
              className="fill-muted text-[12px] font-semibold tracking-wide uppercase"
            >
              {lane.label}
            </text>
          </g>
        )
      })}
      {steps(diagram.edges).map(({ item: edge, step }) => {
        const from = box(edge.from)
        const to = box(edge.to)
        if (!from || !to) return null
        const across = from.x !== to.x
        const forward = to.x > from.x
        const [x1, y1, x2, y2] = across
          ? [
              forward ? from.x + from.w : from.x,
              from.y + from.h / 2,
              forward ? to.x - 3 : to.x + to.w + 3,
              to.y + to.h / 2,
            ]
          : [from.x + from.w / 2, from.y + from.h, to.x + to.w / 2, to.y - 3]
        const bend = (x1 + x2) / 2
        const mark = marks[step - 1] ?? null
        const middle = (y1 + y2) / 2
        // An arrow that skips a lane passes behind the boxes of that lane, so its number sits where it leaves.
        const far = across && Math.abs(to.x - from.x) > WIDTH / diagram.lanes.length + 1
        const [markX, markY] = far ? [x1 + (forward ? 14 : -14), y1] : [across ? bend : x1, middle]
        return (
          <g key={step}>
            <path
              d={across ? `M${x1} ${y1} C${bend} ${y1} ${bend} ${y2} ${x2} ${y2}` : `M${x1} ${y1} L${x2} ${y2}`}
              className={`fill-none ${edge.runtime ? 'stroke-focus [stroke-dasharray:6_5]' : 'stroke-muted'}`}
              strokeWidth={1.75}
              markerEnd={`url(#${arrow})`}
            />
            {mark !== null && (
              <g>
                <circle cx={markX} cy={markY} r={11} className="fill-surface stroke-muted" strokeWidth={1.5} />
                <text x={markX} y={markY + 4.5} textAnchor="middle" className="fill-ink text-[12px] font-semibold">
                  {mark}
                </text>
              </g>
            )}
            {edge.label !== undefined && mark === null && (
              <LabelText
                label={edge.label}
                x={across ? bend : x1 + 10}
                y={across ? middle - 7 : middle + 4}
                anchor={across ? 'middle' : 'start'}
                className="fill-ink stroke-surface [stroke-width:5px] [paint-order:stroke]"
              />
            )}
          </g>
        )
      })}
      {diagram.nodes.map((node, index) => {
        const place = layout.nodes[index]
        if (!place) return null
        const centre = place.x + place.w / 2
        return (
          <g key={node.id}>
            <rect
              x={place.x}
              y={place.y}
              width={place.w}
              height={place.h}
              rx={12}
              className="fill-surface stroke-line"
              strokeWidth={1.5}
            />
            <LabelText
              label={node.label}
              x={centre}
              y={place.y + (node.detail ? 24 : place.h / 2 + 5)}
              className="fill-ink font-semibold"
            />
            {node.detail && (
              <text x={centre} y={place.y + 42} textAnchor="middle" className="fill-muted text-[11px]">
                {node.detail}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

/** What the numbers on a topology's arrows stand for, when its labels did not fit on the arrows. */
function EdgeLegend({ diagram }: { diagram: TopologyDiagram }) {
  const marks = edgeMarks(diagram, topologyLayout(diagram, WIDTH))
  if (marks.every((mark) => mark === null)) return null
  return (
    <ol aria-hidden className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
      {steps(diagram.edges).map(({ item: edge, step }) => {
        const mark = marks[step - 1] ?? null
        if (mark === null || edge.label === undefined) return null
        return (
          <li key={step} className="flex items-baseline gap-1.5">
            <span className="font-semibold text-ink tabular-nums">{mark}</span>
            <span className={isCodeLabel(edge.label) ? 'notranslate font-mono text-[13px] text-ink' : ''}>
              {labelText(edge.label)}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** The same content in words, in the order it is drawn, for a reader who does not see the picture. */
function InWords({ diagram }: { diagram: SequenceDiagram | TopologyDiagram }) {
  if (diagram.kind === 'sequence') {
    const name = (id: string) => labelText(diagram.actors.find((actor) => actor.id === id)?.label ?? id)
    return (
      <ol className="sr-only">
        {steps(diagram.messages).map(({ item: message, step }) => (
          <li key={step}>
            {name(message.from)} → {name(message.to)}: {labelText(message.label)}
            {message.note ? ` (${message.note})` : ''}
          </li>
        ))}
      </ol>
    )
  }
  const name = (id: string) => labelText(diagram.nodes.find((node) => node.id === id)?.label ?? id)
  return (
    <ul className="sr-only">
      {diagram.nodes.map((node) => (
        <li key={node.id}>
          {diagram.lanes.find((lane) => lane.id === node.lane)?.label}: {labelText(node.label)}
          {node.detail ? ` (${node.detail})` : ''}
        </li>
      ))}
      {steps(diagram.edges).map(({ item: edge, step }) => (
        <li key={step}>
          {name(edge.from)} → {name(edge.to)}
          {edge.label === undefined ? '' : `: ${labelText(edge.label)}`}
        </li>
      ))}
    </ul>
  )
}

/**
 * A diagram of the guide by its name in `content/diagrams`: messages over time, or what runs where. Its children are
 * the caption. Dashed arrows are replies, or calls made over the network.
 */
export function Diagram({ name, children }: { name: string; children?: ReactNode }) {
  const titleId = useId()
  const diagram = diagramByName(name)
  if (!diagram) throw new Error(`No diagram "${name}" in content/diagrams`)
  return (
    <figure className="lc-card not-prose flex flex-col gap-3 p-4">
      <span id={titleId} className="font-semibold">
        {diagram.title}
      </span>
      <div className="overflow-x-auto">
        <div className="min-w-[36rem]">
          {diagram.kind === 'sequence' ? (
            <Sequence diagram={diagram} titleId={titleId} />
          ) : (
            <Topology diagram={diagram} titleId={titleId} />
          )}
        </div>
      </div>
      {diagram.kind === 'topology' && <EdgeLegend diagram={diagram} />}
      <InWords diagram={diagram} />
      {children && <figcaption className="text-sm text-muted">{children}</figcaption>}
    </figure>
  )
}
