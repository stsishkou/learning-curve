import { HOUR, parseLocal } from '@lc/plan-domain'
import { describe, expect, it } from 'vitest'

import { groupReach, groupTime, groupTimeRange, landing, leadBeyond } from './group'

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

  it('always holds the place it starts from', () => {
    const early = { s: at(MON, 6), e: at(MON, 7) }
    const late = { s: at(MON, 19), e: at(MON, 20) }
    expect(groupTimeRange([early, afternoon], hours)).toEqual({ min: 0, max: HOUR })
    expect(groupTimeRange([morning, late], hours)).toEqual({ min: -HOUR, max: 0 })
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

describe('landing', () => {
  it('moves a timed member by the days and the time', () => {
    const shift = { days: 1, time: -HOUR / 2 }
    expect(landing({ s: at(MON, 9), e: at(MON, 10) }, shift)).toEqual({
      s: at('2026-03-03', 8, 30),
      e: at('2026-03-03', 9, 30),
    })
  })

  it('moves an all-day member by the days only', () => {
    const shift = { days: 2, time: 3 * HOUR }
    const allDay = { s: at(MON, 0), e: at('2026-03-04', 0), allDay: true }
    expect(landing(allDay, shift)).toEqual({ s: at('2026-03-04', 0), e: at('2026-03-06', 0) })
  })
})

describe('groupTime', () => {
  const morning = { s: at(MON, 9), e: at(MON, 10) }
  const afternoon = { s: at('2026-03-03', 14), e: at('2026-03-03', 17) }

  it('holds the time inside every timed member’s hours', () => {
    expect(groupTime(3 * HOUR, [morning, afternoon], hours)).toBe(HOUR)
    expect(groupTime(-3 * HOUR, [morning, afternoon], hours)).toBe(-HOUR)
    expect(groupTime(HOUR / 2, [morning, afternoon], hours)).toBe(HOUR / 2)
  })

  it('an all-day member does not limit', () => {
    const allDay = { s: at(MON, 0), e: at('2026-03-03', 0), allDay: true }
    expect(groupTime(HOUR, [morning, allDay], hours)).toBe(HOUR)
  })

  it('a member already outside the hours does not push the group', () => {
    const longer = { s: at(MON, 7), e: at(MON, 19) }
    expect(groupTime(0, [longer], hours)).toBe(0)
    expect(groupTime(2 * HOUR, [longer], hours)).toBe(0)
    const nextWeek = { s: at('2026-03-09', 6), e: at('2026-03-09', 7) }
    expect(groupTime(0, [morning, nextWeek], hours)).toBe(0)
    expect(groupTime(-HOUR, [morning, nextWeek], hours)).toBe(0)
    expect(groupTime(HOUR, [morning, nextWeek], hours)).toBe(HOUR)
  })
})

describe('leadBeyond', () => {
  const a = { s: at(MON, 9), e: at(MON, 10) }
  const b = { s: at('2026-03-03', 14), e: at('2026-03-03', 17) }

  it('measures the leading members from the part held', () => {
    expect(leadBeyond(a, [a, b])).toEqual({ above: 0, below: 7 * HOUR })
    expect(leadBeyond(b, [a, b])).toEqual({ above: 5 * HOUR, below: 0 })
  })

  it('is the part itself without a one-day timed member', () => {
    const overnight = { s: at(MON, 22), e: at('2026-03-03', 2) }
    const allDay = { s: at(MON, 0), e: at('2026-03-03', 0), allDay: true }
    expect(leadBeyond({ s: at(MON, 22), e: at('2026-03-03', 0) }, [overnight, allDay])).toEqual({ above: 0, below: 0 })
  })
})
