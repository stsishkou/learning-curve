/** A text after `markLines`, with the caret or selection to put back */
export interface MarkedLines {
  text: string
  start: number
  end: number
}

/**
 * `text` with `change` applied to every line the selection from `start` to `end` touches, or to the caret's line.
 * A caret ends up at the end of its line; a selection covers the changed lines whole.
 */
export function markLines(text: string, start: number, end: number, change: (line: string) => string): MarkedLines {
  // A selection that ends where a line starts, as a triple click leaves it, does not take that line.
  const last = end > start && text[end - 1] === '\n' ? end - 1 : end
  const from = text.lastIndexOf('\n', start - 1) + 1
  const lineEnd = text.indexOf('\n', last)
  const to = lineEnd === -1 ? text.length : lineEnd
  const changed = text.slice(from, to).split('\n').map(change).join('\n')
  const after = from + changed.length
  return { text: text.slice(0, from) + changed + text.slice(to), start: start === end ? after : from, end: after }
}
