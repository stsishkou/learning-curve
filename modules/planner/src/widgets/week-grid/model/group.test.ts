import { DAY, HOUR, parseLocal } from '@lc/plan-domain'
import { describe, expect, it } from 'vitest'

import { groupReach, groupTimeRange, shiftBetween } from './group'

const at = (day: string, h: number, m = 0) => parseLocal(`${day}T00:00`) + h * HOUR + m * 60_000
const MON = '2026-03-02'
const hours = { first: 8, last: 18 }

describe('groupTimeRange', () => {
  const morning = { s: at(MON, 9), e: at(MON, 10) }
  const afternoon = { s: at(MON, 14), e: at(MON, 17) }

  it('every member stays inside the hours', () => {
    expect(groupTimeRange([morning, afternoon], hours)).toEqual({ min: -HOUR, max: HOUR })
  })

  it('a drawn midnight lets them pass', () => {
    const { max } = groupTimeRange([morning, afternoon], { first: 0, last: 24 })
    expect(afternoon.s + max).toBe(at(MON, 23, 30))
  })

  it('a member that spans days does not limit', () => {
    const overnight = { s: at(MON, 22), e: at('2026-03-03', 2) }
    expect(groupTimeRange([morning, afternoon, overnight], hours)).toEqual({ min: -HOUR, max: HOUR })
    expect(groupTimeRange([overnight], hours)).toEqual({ min: -Infinity, max: Infinity })
  })
})

describe('shiftBetween', () => {
  it('splits days and time', () => {
    const from = at(MON, 10)
    const to = at('2026-03-04', 9, 30)
    expect(shiftBetween(from, to)).toEqual({ days: 2, time: -HOUR / 2 })
    expect(from + 2 * DAY - HOUR / 2).toBe(to)
  })
})

describe('groupReach', () => {
  it('finds the leading members', () => {
    const a = { s: at(MON, 9), e: at(MON, 10) }
    const b = { s: at('2026-03-03', 14), e: at('2026-03-03', 17) }
    expect(groupReach([a, b])).toEqual({ top: 9 * HOUR, bottom: 17 * HOUR })
  })

  it('is null without a one-day member', () => {
    expect(groupReach([{ s: at(MON, 22), e: at('2026-03-03', 2) }])).toBeNull()
  })
})
