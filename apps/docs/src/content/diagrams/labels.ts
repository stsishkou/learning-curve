import type { CodeLabel, Diagram, Label } from './types.ts'

export const isCodeLabel = (label: Label): label is CodeLabel => typeof label !== 'string'
export const labelText = (label: Label): string => (isCodeLabel(label) ? label.text : label)

/** Every label of the diagram that names code: actors or nodes first, then messages or edges. */
export function codeLabels(diagram: Diagram): readonly CodeLabel[] {
  const labels: readonly (Label | undefined)[] =
    diagram.kind === 'sequence'
      ? [...diagram.actors.map((actor) => actor.label), ...diagram.messages.map((message) => message.label)]
      : [...diagram.nodes.map((node) => node.label), ...diagram.edges.map((edge) => edge.label)]
  return labels.flatMap((label) => (label !== undefined && isCodeLabel(label) ? [label] : []))
}

/** What a message, a node or an edge points at that the diagram does not have. */
export function danglingRefs(diagram: Diagram): readonly string[] {
  if (diagram.kind === 'sequence') {
    const actors = new Set(diagram.actors.map((actor) => actor.id))
    return diagram.messages.flatMap((message, index) =>
      [message.from, message.to]
        .filter((id) => !actors.has(id))
        .map((id) => `message ${index + 1}: unknown actor "${id}"`),
    )
  }
  const lanes = new Set(diagram.lanes.map((lane) => lane.id))
  const nodes = new Set(diagram.nodes.map((node) => node.id))
  return [
    ...diagram.nodes
      .filter((node) => !lanes.has(node.lane))
      .map((node) => `node "${node.id}": unknown lane "${node.lane}"`),
    ...diagram.edges.flatMap((edge, index) =>
      [edge.from, edge.to].filter((id) => !nodes.has(id)).map((id) => `edge ${index + 1}: unknown node "${id}"`),
    ),
  ]
}

/** The code labels of a diagram that a chapter's commit does not back. `read` answers a file's text there, or null. */
export function labelProblems(
  chapter: string,
  name: string,
  diagram: Diagram,
  read: (file: string) => string | null,
  pin: string,
): readonly string[] {
  return codeLabels(diagram).flatMap((label) => {
    const text = read(label.file)
    if (text === null) return [`${chapter}: diagram ${name}: ${label.file} does not exist at ${pin}`]
    return text.includes(label.text)
      ? []
      : [`${chapter}: diagram ${name}: "${label.text}" is not in ${label.file} at ${pin}`]
  })
}
