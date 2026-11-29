/** Half-widths of the top bulb's rows inside the glass, from the cap to the neck. The bottom bulb mirrors it. */
const BULB = [9, 11, 12, 13, 13, 13, 13, 13, 13, 13, 13, 12, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 1, 0, 0]
/** Empty rows above the sand of a full glass */
const HEADROOM = 5
/** Rows of each cap */
const CAP = 2
/**
 * How far the surface of the sand slopes, in rows per column from the middle: the top drains into a shallow dip and
 * the bottom piles into a low mound. A real angle of repose, 45° on this grid, is the slope of the bulbs themselves:
 * the sand then lined the walls as a V and the amount left could not be read.
 */
const SLOPE = 0.22

/** What a cell of a frame shows */
export const OUT = 0
export const AIR = 1
/** Air along the right wall, where the glass curves away from the light */
export const AIR_SHADE = 2
export const GLASS = 3
export const GLASS_SHADE = 4
/** A highlight on the glass over air */
export const GLINT = 5
/** The caps: a face, and its shaded edge */
export const FRAME = 6
export const FRAME_DARK = 7
export const SAND = 8
/** Sand with air above it: the lit surface of a pile */
export const SAND_TOP = 9
export const SAND_SHADE = 10
/** A highlight on the glass over sand */
export const SAND_GLINT = 11
export const STREAM = 12

export const isSand = (kind: number | undefined) => kind !== undefined && kind >= SAND

export interface Glass {
  width: number
  height: number
  /** Grains the glass holds: one passes the neck every `length / grains` ms */
  grains: number
  /** Top bulb: grains passed when the cell empties for good; -1 elsewhere */
  emptiedAt: Int16Array
  /** Bottom bulb: the grain that comes to rest in the cell; -1 elsewhere */
  filledAt: Int16Array
  /** Per grain, the cells it crosses from the neck to its place */
  paths: number[][]
  /** Glass, caps and air: the same in every frame */
  frame: Uint8Array
  /** 1 for the cells inside the glass */
  interior: Uint8Array
  /** 1 for the cells under a highlight of the glass */
  glint: Uint8Array
  /** The first and the last row inside the glass */
  top: number
  floor: number
  /** The one-cell row between the bulbs */
  neck: number
  center: number
}

/** The sand in motion: `phase` (0…3) steps the stream, `landing` (0…1) is how far the grain in flight has fallen */
export interface Motion {
  phase: number
  landing: number
}

/**
 * Orders the sand once and keeps when each cell empties or fills, so that a frame is a function of the grains
 * passed: the picture follows the clock, never the frame rate, and a tab that was hidden draws the right frame at
 * once.
 */
export function buildGlass(): Glass {
  const half = Math.max(...BULB)
  // From the middle out: the bulb, its glass wall, the overhang of the caps.
  const center = half + 2
  const width = 2 * center + 1
  const top = CAP
  const neck = top + BULB.length
  const bottom = neck + 1
  const height = bottom + BULB.length + CAP
  const floor = bottom + BULB.length - 1
  const halfWidth = (y: number): number =>
    y >= top && y < neck
      ? (BULB[y - top] ?? -1)
      : y === neck
        ? 0
        : y >= bottom && y <= floor
          ? (BULB[floor - y] ?? -1)
          : -1
  const inside = (x: number, y: number) => Math.abs(x - center) <= halfWidth(y)
  const at = (x: number, y: number) => y * width + x
  const column = (cell: number) => cell % width
  const row = (cell: number) => Math.floor(cell / width)
  const interior = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (inside(x, y)) interior[at(x, y)] = 1
  const within = (from: number, to: number) =>
    Array.from(interior.keys()).filter((cell) => interior[cell] === 1 && row(cell) >= from && row(cell) <= to)
  /** The cells in the order the sand takes them: by depth under a surface that slopes away from the middle */
  const ordered = (cells: number[], depth: (y: number) => number) => {
    const key = (cell: number) => depth(row(cell)) + Math.abs(column(cell) - center) * SLOPE
    return cells.toSorted((a, b) => key(a) - key(b) || a - b)
  }

  // The top empties from its surface down, the middle of a row first.
  const emptiedAt = new Int16Array(width * height).fill(-1)
  const upper = ordered(within(top + HEADROOM, neck - 1), (y) => y)
  const grains = upper.length
  for (const [i, cell] of upper.entries()) emptiedAt[cell] = i + 1

  // The bottom fills from its floor up, the middle of a row first. A grain falls down the middle to the pile, then
  // comes to rest in its place.
  const filledAt = new Int16Array(width * height).fill(-1)
  const lower = ordered(within(bottom, floor), (y) => floor - y).slice(0, grains)
  for (const [grain, cell] of lower.entries()) filledAt[cell] = grain
  const paths = lower.map((cell, grain) => {
    const fall: number[] = []
    for (let y = bottom; y < row(cell); y++) {
      const filled = filledAt[at(center, y)] ?? -1
      if (filled !== -1 && filled < grain) break
      fall.push(at(center, y))
    }
    return [...fall, cell]
  })

  const frame = new Uint8Array(width * height)
  const paint = (x: number, y: number, kind: number) => {
    if (x >= 0 && x < width && y >= 0 && y < height) frame[at(x, y)] = kind
  }
  // The light comes from the upper left: the right wall of the glass and the air along it are darker.
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (inside(x, y)) paint(x, y, x === center + halfWidth(y) && halfWidth(y) > 0 ? AIR_SHADE : AIR)
      else if (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1))
        paint(x, y, x > center ? GLASS_SHADE : GLASS)
    }
  }
  // Two plain caps and no posts, so the glass is the silhouette: a face towards the bulb, a shaded edge outside.
  for (let x = 0; x < width; x++) {
    paint(x, 0, FRAME)
    paint(x, 1, FRAME_DARK)
    paint(x, height - 2, FRAME)
    paint(x, height - 1, FRAME_DARK)
  }

  // Highlights on the glass: a long streak inside the left wall of each bulb and a short one on the right.
  const glint = new Uint8Array(width * height)
  const streaks = (rowOf: (i: number) => number) => {
    for (let i = 2; i <= 10; i++) {
      const y = rowOf(i)
      glint[at(center - halfWidth(y) + 2, y)] = 1
      if (i >= 3 && i <= 6) glint[at(center - halfWidth(y) + 3, y)] = 1
    }
    for (let i = 4; i <= 6; i++) glint[at(center + halfWidth(rowOf(i)) - 2, rowOf(i))] = 1
  }
  streaks((i) => top + i)
  streaks((i) => floor - i)
  for (const [cell, on] of glint.entries()) if (on === 1) frame[cell] = GLINT

  return { width, height, grains, emptiedAt, filledAt, paths, frame, interior, glint, top, floor, neck, center }
}

/**
 * The cells after `passed` grains (0…grains). With `motion`, grain `passed` is in flight: it has left the top, a
 * stream pours through the neck and the grain lands along its path. Without it (paused, reduced motion) the sand
 * stands still and only changes a grain at a time. The sand is then shaded: lit where air is above it, darker
 * along the right wall, and lighter again under the highlights of the glass.
 */
export function drawCells(glass: Glass, passed: number, motion: Motion | null, out: Uint8Array) {
  const { width, frame, interior, glint } = glass
  out.set(frame)
  const falling = motion !== null && passed < glass.grains
  const left = falling ? passed + 1 : passed
  for (let cell = 0; cell < out.length; cell++) {
    const emptied = glass.emptiedAt[cell] ?? -1
    const filled = glass.filledAt[cell] ?? -1
    if (emptied > left || (filled !== -1 && filled < passed)) out[cell] = SAND
  }
  if (falling) {
    for (let y = glass.neck; y < glass.height; y++) {
      const cell = y * width + glass.center
      if (interior[cell] !== 1 || isSand(out[cell])) break
      if ((y + motion.phase) % 4 !== 0) out[cell] = STREAM
    }
    const path = glass.paths[passed] ?? []
    const cell = path[Math.min(path.length - 1, Math.floor(motion.landing * path.length))]
    if (cell !== undefined) out[cell] = SAND
  }
  for (let cell = width; cell < out.length; cell++) {
    if (out[cell] !== SAND) continue
    if (glint[cell] === 1) out[cell] = SAND_GLINT
    else if (interior[cell - width] === 1 && !isSand(out[cell - width])) out[cell] = SAND_TOP
    else if (frame[cell] === AIR_SHADE) out[cell] = SAND_SHADE
  }
}
