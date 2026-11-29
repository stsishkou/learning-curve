/** The strip's grid: wide enough that a minute of an hour is more than a column */
export const COLUMNS = 84
export const ROWS = 6

/** What a cell of the strip shows */
export const EMPTY = 0
/** Sand of the session's earlier sittings */
export const BEFORE = 1
export const SAND = 2
/** The lit top of the sloping front */
export const SAND_TOP = 3

/**
 * The strip after `share` (0…1) of the session, `before` of it in earlier sittings: sand lies along the strip from
 * the left and its front slopes, half a column a row, so it reads as poured rather than as a bar.
 */
export function drawStrip(share: number, before: number, out: Uint8Array) {
  const front = Math.max(0, Math.min(1, share)) * COLUMNS
  const earlier = Math.max(0, Math.min(1, before)) * COLUMNS
  for (let x = 0; x < COLUMNS; x++) {
    const height = share >= 1 ? ROWS : Math.max(0, Math.min(ROWS, Math.round((front - x) * 2)))
    for (let y = 0; y < ROWS; y++) {
      const filled = ROWS - y <= height
      const top = filled && height < ROWS && ROWS - y === height
      out[y * COLUMNS + x] = !filled ? EMPTY : top ? SAND_TOP : x + 1 <= earlier ? BEFORE : SAND
    }
  }
}
