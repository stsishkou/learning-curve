// Where the parts of a diagram go, apart from how they are drawn.
import type { SequenceDiagram, TopologyDiagram } from '../content/diagrams/types.ts'

const HEAD = 72
const ROW = 58
const FOOT = 28

export interface SequenceLayout {
  actors: readonly { id: string; x: number }[]
  /** One per message, top to bottom; `x1 === x2` is a message an actor sends itself */
  rows: readonly { y: number; x1: number; x2: number }[]
  /** Where the lifelines start */
  top: number
  height: number
}

export function sequenceLayout(diagram: SequenceDiagram, width: number): SequenceLayout {
  const step = width / Math.max(diagram.actors.length, 1)
  const actors = diagram.actors.map((actor, index) => ({ id: actor.id, x: step * index + step / 2 }))
  const x = (id: string) => actors.find((actor) => actor.id === id)?.x ?? 0
  const rows = diagram.messages.map((message, index) => ({
    y: HEAD + ROW * index + ROW / 2,
    x1: x(message.from),
    x2: x(message.to),
  }))
  return { actors, rows, top: HEAD - 20, height: HEAD + ROW * diagram.messages.length + FOOT }
}

const LANE_HEAD = 44
const NODE_H = 56
const GAP = 46
const NODE_MAX = 220

export interface TopologyLayout {
  lanes: readonly { id: string; x: number; w: number }[]
  nodes: readonly { id: string; x: number; y: number; w: number; h: number }[]
  height: number
}

export function topologyLayout(diagram: TopologyDiagram, width: number): TopologyLayout {
  const column = width / Math.max(diagram.lanes.length, 1)
  const lanes = diagram.lanes.map((lane, index) => ({ id: lane.id, x: column * index, w: column }))
  const w = Math.min(NODE_MAX, column - 28)
  const taken = new Map<string, number>()
  const nodes = diagram.nodes.map((node) => {
    const lane = lanes.find((entry) => entry.id === node.lane)
    const row = taken.get(node.lane) ?? 0
    taken.set(node.lane, row + 1)
    return {
      id: node.id,
      x: (lane?.x ?? 0) + (column - w) / 2,
      y: LANE_HEAD + row * (NODE_H + GAP),
      w,
      h: NODE_H,
    }
  })
  const deepest = Math.max(1, ...taken.values())
  return { lanes, nodes, height: LANE_HEAD + deepest * (NODE_H + GAP) }
}

// Measured loosely: the widest a character of the label's face is drawn, so a label judged to fit does fit.
const CODE_CHAR = 8
const PROSE_CHAR = 7.4

/**
 * Where each edge's label goes: `null` on the arrow itself, or a number that a badge on the arrow and a line under
 * the drawing share. The gap between two lanes is narrow, so once one label would run under a box, all are numbered.
 */
export function edgeMarks(diagram: TopologyDiagram, layout: TopologyLayout): readonly (number | null)[] {
  const box = (id: string) => layout.nodes.find((node) => node.id === id)
  const lane = (id: string) =>
    layout.lanes.find((entry) => entry.id === diagram.nodes.find((node) => node.id === id)?.lane)
  const fits = diagram.edges.every((edge) => {
    if (edge.label === undefined) return true
    const from = box(edge.from)
    const to = box(edge.to)
    const home = lane(edge.from)
    if (!from || !to || !home) return true
    const code = typeof edge.label !== 'string'
    const text = typeof edge.label === 'string' ? edge.label : edge.label.text
    const width = text.length * (code ? CODE_CHAR : PROSE_CHAR)
    const room =
      from.x === to.x
        ? home.x + home.w - (from.x + from.w / 2) - 14
        : Math.max(from.x, to.x) - Math.min(from.x + from.w, to.x + to.w) - 12
    return width <= room
  })
  if (fits) return diagram.edges.map(() => null)
  let count = 0
  return diagram.edges.map((edge) => {
    if (edge.label === undefined) return null
    count += 1
    return count
  })
}
