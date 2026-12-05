// A diagram as data: what a chapter shows before the reader reads. `Diagram` (the component) draws it, and
// `check-syllabus.ts` reads every label that names code against the file it cites.

/** Prose, or a name from the code: `text` must occur in `file` at the commit of every chapter that shows the diagram. */
export type Label = string | CodeLabel

export interface CodeLabel {
  text: string
  /** A path from the repository root */
  file: string
}

export interface SequenceDiagram {
  kind: 'sequence'
  title: string
  actors: readonly { id: string; label: Label }[]
  /** Top to bottom. `reply` draws a dashed arrow back. */
  messages: readonly {
    from: string
    to: string
    label: Label
    note?: string | undefined
    reply?: boolean | undefined
  }[]
}

export interface TopologyDiagram {
  kind: 'topology'
  title: string
  /** Left to right */
  lanes: readonly { id: string; label: string }[]
  nodes: readonly { id: string; lane: string; label: Label; detail?: string | undefined }[]
  /** `runtime`: over the network, drawn dashed, as on the architecture map */
  edges: readonly { from: string; to: string; label?: Label | undefined; runtime?: boolean | undefined }[]
}

export type Diagram = SequenceDiagram | TopologyDiagram
