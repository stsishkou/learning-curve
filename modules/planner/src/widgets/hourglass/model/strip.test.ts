import { describe, expect, it } from 'vitest'

import { BEFORE, COLUMNS, drawStrip, EMPTY, ROWS, SAND, SAND_TOP } from './strip'

function strip(share: number, before = 0) {
  const out = new Uint8Array(COLUMNS * ROWS)
  drawStrip(share, before, out)
  return out
}
const at = (out: Uint8Array, x: number, y: number) => out[y * COLUMNS + x]
const filled = (out: Uint8Array) => out.filter((kind) => kind !== EMPTY).length

describe('drawStrip', () => {
  it('is empty at the start and full at the end, whatever is over', () => {
    expect(filled(strip(0))).toBe(0)
    expect(filled(strip(1))).toBe(COLUMNS * ROWS)
    expect(filled(strip(1.4))).toBe(COLUMNS * ROWS)
  })

  it('lays the sand from the left, in step with the share', () => {
    const half = strip(0.5)
    expect(at(half, 0, 0)).toBe(SAND)
    expect(at(half, COLUMNS - 1, ROWS - 1)).toBe(EMPTY)
    expect(filled(strip(0.25))).toBeLessThan(filled(half))
    expect(filled(half) / (COLUMNS * ROWS)).toBeCloseTo(0.5, 1)
  })

  it('slopes the front down to the floor, lit on top', () => {
    const half = strip(0.5)
    const heights = Array.from(
      { length: COLUMNS },
      (_, x) => Array.from({ length: ROWS }, (__, y) => at(half, x, y)).filter((kind) => kind !== EMPTY).length,
    )
    const front = heights.filter((height) => height > 0 && height < ROWS)
    expect(front.length).toBeGreaterThanOrEqual(2)
    expect(front).toEqual(front.toSorted((a, b) => b - a))
    const x = heights.findIndex((height) => height > 0 && height < ROWS)
    expect(at(half, x, ROWS - (heights[x] ?? 0))).toBe(SAND_TOP)
  })

  it('draws the earlier sittings first, as sand of their own', () => {
    const out = strip(0.5, 0.25)
    expect(at(out, 0, 0)).toBe(BEFORE)
    expect(at(out, COLUMNS / 4 - 1, ROWS - 1)).toBe(BEFORE)
    expect(at(out, COLUMNS / 4, ROWS - 1)).toBe(SAND)
  })
})
