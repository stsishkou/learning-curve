import { describe, expect, it } from 'vitest'

import { fillHours } from './fill'

describe('fillHours', () => {
  it('keeps hours that are not measured or already taller than the room', () => {
    const hours = { minH: 8, maxH: 20, hourHeight: 56 }
    expect(fillHours(hours, undefined)).toEqual(hours)
    expect(fillHours(hours, 600)).toEqual(hours)
    expect(fillHours(hours, 12 * 56)).toEqual(hours)
  })

  it('adds later hours first and spreads the rest of the room over the rows', () => {
    const filled = fillHours({ minH: 9, maxH: 17, hourHeight: 56 }, 700)
    expect(filled).toEqual({ minH: 9, maxH: 21, hourHeight: 700 / 12 })
    expect((filled.maxH - filled.minH) * filled.hourHeight).toBe(700)
  })

  it('adds earlier hours once the day has reached midnight', () => {
    expect(fillHours({ minH: 8, maxH: 22, hourHeight: 50 }, 1000)).toEqual({ minH: 4, maxH: 24, hourHeight: 50 })
  })

  it('stretches the whole day when all of it fits with room to spare', () => {
    expect(fillHours({ minH: 8, maxH: 15, hourHeight: 40 }, 1200)).toEqual({ minH: 0, maxH: 24, hourHeight: 50 })
    expect(fillHours({ minH: 0, maxH: 24, hourHeight: 40 }, 1200)).toEqual({ minH: 0, maxH: 24, hourHeight: 50 })
  })
})
