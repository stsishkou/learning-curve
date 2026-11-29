import { describe, expect, it } from 'vitest'

import {
  AIR,
  buildGlass,
  drawCells,
  FRAME,
  FRAME_DARK,
  GLASS,
  GLASS_SHADE,
  isSand,
  OUT,
  SAND,
  SAND_GLINT,
  SAND_SHADE,
  SAND_TOP,
  STREAM,
  type Motion,
} from './glass'

const glass = buildGlass()
const rows = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i)

function cells(passed: number, motion: Motion | null = null) {
  const out = new Uint8Array(glass.width * glass.height)
  drawCells(glass, passed, motion, out)
  return out
}
const sandIn = (out: Uint8Array, ys: number[]) =>
  ys.reduce((sum, y) => sum + out.subarray(y * glass.width, (y + 1) * glass.width).filter(isSand).length, 0)
const top = (out: Uint8Array) => sandIn(out, rows(0, glass.neck))
const below = (out: Uint8Array) => sandIn(out, rows(glass.neck, glass.height))
const at = (x: number, y: number) => y * glass.width + x

describe('buildGlass', () => {
  it('fills the top bulb with 360 grains on a 31 × 59 grid', () => {
    expect([glass.width, glass.height]).toEqual([31, 59])
    expect(glass.grains).toBe(360)
  })

  it('builds the same glass every time', () => {
    expect(buildGlass()).toEqual(glass)
  })

  it('gives every grain its own place in the bottom bulb, below the neck', () => {
    const places = glass.paths.map((path) => path.at(-1) ?? -1)
    expect(new Set(places).size).toBe(glass.grains)
    expect(places.every((cell) => cell >= (glass.neck + 2) * glass.width)).toBe(true)
  })

  it('frames the bulbs in glass, lit from the left, between two plain caps and no posts', () => {
    const empty = cells(glass.grains)
    expect(empty[at(glass.center, 0)]).toBe(FRAME)
    expect(empty[at(0, 1)]).toBe(FRAME_DARK)
    expect(empty[at(glass.center, glass.height - 1)]).toBe(FRAME_DARK)
    expect(empty[at(glass.width - 1, glass.height - 2)]).toBe(FRAME)
    expect(empty[at(glass.center - 1, glass.neck)]).toBe(GLASS)
    expect(empty[at(glass.center + 1, glass.neck)]).toBe(GLASS_SHADE)
    expect(empty[at(glass.center, glass.neck)]).toBe(AIR)
    expect(empty[at(0, glass.neck)]).toBe(OUT)
  })
})

describe('drawCells', () => {
  /** Rows between the highest and the lowest top of the sand's columns, over the columns that hold sand */
  const relief = (out: Uint8Array, ys: number[]) => {
    const tops = rows(0, glass.width)
      .map((x) => ys.find((y) => isSand(out[at(x, y)])))
      .filter((y) => y !== undefined)
    return Math.max(...tops) - Math.min(...tops)
  }

  it('keeps a level in the top, with a shallow dip, so the sand left reads as a height', () => {
    for (const passed of [60, 120, 180, 240]) {
      const out = cells(passed)
      const upper = rows(glass.top, glass.neck)
      expect(relief(out, upper)).toBeLessThanOrEqual(3)
      // The dip is in the middle: the sand there is never above the sand at the walls.
      const middle = upper.find((y) => isSand(out[at(glass.center, y)])) ?? glass.neck
      const highest = upper.find((y) => rows(0, glass.width).some((x) => isSand(out[at(x, y)]))) ?? glass.neck
      expect(middle).toBeGreaterThanOrEqual(highest)
    }
  })

  it('piles the bottom as a low mound, highest in the middle', () => {
    for (const passed of [120, 180, 240]) {
      const out = cells(passed)
      const lower = rows(glass.neck + 1, glass.floor + 1)
      const middle = lower.find((y) => isSand(out[at(glass.center, y)])) ?? glass.floor
      const wall = lower.find((y) => isSand(out[at(glass.center - 9, y)])) ?? glass.floor
      expect(middle).toBeLessThanOrEqual(wall)
      expect(wall - middle).toBeLessThanOrEqual(3)
    }
  })

  it('keeps every grain: the top loses what the bottom gains', () => {
    for (let passed = 0; passed <= glass.grains; passed++) {
      const out = cells(passed)
      expect(top(out)).toBe(glass.grains - passed)
      expect(below(out)).toBe(passed)
    }
  })

  it('never refills a cell of the top, nor empties one of the bottom', () => {
    for (let passed = 1; passed <= glass.grains; passed++) {
      const before = cells(passed - 1)
      const after = cells(passed)
      for (const [i, cell] of after.entries()) {
        if (i < glass.neck * glass.width && isSand(cell)) expect(isSand(before[i])).toBe(true)
        if (i >= glass.neck * glass.width && isSand(before[i])) expect(isSand(cell)).toBe(true)
      }
    }
  })

  it('takes the grain in flight from the top and drops it along its path', () => {
    for (const passed of [0, 40, glass.grains - 1]) {
      const path = glass.paths[passed] ?? []
      const start = cells(passed, { phase: 0, landing: 0 })
      expect(top(start)).toBe(glass.grains - passed - 1)
      expect(isSand(start[path[0] ?? -1])).toBe(true)
      expect(isSand(cells(passed, { phase: 0, landing: 1 })[path.at(-1) ?? -1])).toBe(true)
    }
  })

  it('pours a stream through the neck while the sand falls, and none once it has run out', () => {
    const neck = (out: Uint8Array) => out[at(glass.center, glass.neck)]
    const phases = [0, 1, 2, 3].map((phase) => neck(cells(10, { phase, landing: 0.5 })))
    expect(phases).toContain(STREAM)
    expect(phases).toContain(AIR)
    expect(neck(cells(10))).toBe(AIR)
    expect(below(cells(glass.grains, { phase: 1, landing: 0.5 }))).toBe(glass.grains)
  })

  it('shades the sand: lit on top, darker along the right wall, bright under a highlight', () => {
    const full = cells(0)
    const surface = full.findIndex((cell) => isSand(cell))
    const y = Math.floor(surface / glass.width) + 2
    const row = rows(0, glass.width).map((x) => full[at(x, y)])
    expect(full[surface]).toBe(SAND_TOP)
    expect(full[surface + 2 * glass.width]).toBe(SAND)
    expect(row.findLast(isSand)).toBe(SAND_SHADE)
    expect(row).toContain(SAND_GLINT)
  })
})
