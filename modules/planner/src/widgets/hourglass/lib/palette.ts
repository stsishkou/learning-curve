import {
  AIR,
  AIR_SHADE,
  FRAME,
  FRAME_DARK,
  GLASS,
  GLASS_SHADE,
  GLINT,
  OUT,
  SAND,
  SAND_GLINT,
  SAND_SHADE,
  SAND_TOP,
  STREAM,
} from '../model/glass'

export type Rgba = readonly [number, number, number, number]

export interface Palette {
  /** By cell kind */
  kinds: Rgba[]
  /** The grain of plain sand: the colour, a lighter and a darker shade */
  sand: readonly [Rgba, Rgba, Rgba]
}

const CLEAR: Rgba = [0, 0, 0, 0]
export const WHITE: Rgba = [255, 255, 255, 255]
const BLACK: Rgba = [0, 0, 0, 255]

let scratch: CanvasRenderingContext2D | null | undefined

/**
 * Any CSS colour as bytes, by painting it: the computed colour of a token can be in any syntax (`oklch()`,
 * `color(srgb …)`), and a canvas reads them all.
 */
export function bytes(color: string): Rgba {
  scratch ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!scratch) return CLEAR
  scratch.clearRect(0, 0, 1, 1)
  scratch.fillStyle = color
  scratch.fillRect(0, 0, 1, 1)
  const [r = 0, g = 0, b = 0, a = 0] = scratch.getImageData(0, 0, 1, 1).data
  return [r, g, b, a]
}

export const mix = (from: Rgba, to: Rgba, share: number): Rgba => [
  Math.round(from[0] + (to[0] - from[0]) * share),
  Math.round(from[1] + (to[1] - from[1]) * share),
  Math.round(from[2] + (to[2] - from[2]) * share),
  from[3],
]
const isLight = (color: Rgba) => 0.2126 * color[0] + 0.7152 * color[1] + 0.0722 * color[2] > 128

/**
 * Per cell, which of the three shades of plain sand it shows: a fixed grain, so the sand does not shimmer. A full
 * avalanche hash, since a single multiply leaves diagonal stripes across neighbouring cells.
 */
export function sandGrain(cells: number): Uint8Array {
  return Uint8Array.from({ length: cells }, (_, cell) => {
    let hash = Math.imul(cell + 1, 0x9e3779b1)
    hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b)
    hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35)
    const eighth = (hash ^ (hash >>> 16)) >>> 29
    return eighth < 6 ? 0 : eighth < 7 ? 1 : 2
  })
}

/**
 * The colours of every kind of cell. The glass and its caps are the theme's ink at a few strengths, so the picture
 * belongs to the page in either scheme and on any surface; the sand is the only colour in it.
 */
export function makePalette(sand: Rgba, ink: Rgba): Palette {
  const veil = (share: number): Rgba => [ink[0], ink[1], ink[2], Math.round(255 * share)]
  const kinds: Rgba[] = []
  kinds[OUT] = CLEAR
  kinds[AIR] = veil(0.05)
  kinds[AIR_SHADE] = veil(0.1)
  kinds[GLASS] = veil(0.4)
  kinds[GLASS_SHADE] = veil(0.62)
  // A white streak on a dark page would be the brightest thing on it.
  kinds[GLINT] = isLight(ink) ? [255, 255, 255, 64] : WHITE
  kinds[FRAME] = veil(0.72)
  kinds[FRAME_DARK] = veil(1)
  kinds[SAND] = sand
  kinds[SAND_TOP] = mix(sand, WHITE, 0.3)
  kinds[SAND_SHADE] = mix(sand, BLACK, 0.24)
  kinds[SAND_GLINT] = mix(sand, WHITE, 0.55)
  kinds[STREAM] = mix(sand, WHITE, 0.12)
  return { kinds, sand: [sand, mix(sand, WHITE, 0.12), mix(sand, BLACK, 0.1)] }
}

/**
 * The palette for the theme in use. `probes` holds one element per token, marked `data-probe`; their computed
 * `color` is resolved for the scheme, which the custom properties themselves are not (they hold the `light-dark()`
 * text).
 */
export function readPalette(probes: HTMLElement): Palette {
  return makePalette(readToken(probes, 'sand'), readToken(probes, 'ink'))
}

/** The colour of the probe marked `data-probe="name"`, resolved for the scheme in use */
export function readToken(probes: HTMLElement, name: string): Rgba {
  const probe = probes.querySelector(`[data-probe="${name}"]`)
  return probe ? bytes(getComputedStyle(probe).color) : CLEAR
}
