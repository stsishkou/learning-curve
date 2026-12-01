import { describe, expect, it } from 'vitest'

import { blockOf, clampMinutes, RHYTHM_DEFAULT, rhythmOf, WORK_MINUTES, type FocusRhythm, type Sitting } from './blocks'

const MINUTE = 60_000
const NOW = Date.UTC(2026, 10, 24, 9)
const session = (planned = 90 * MINUTE) => ({ uid: 'a', planned, now: NOW })
const short: FocusRhythm = { ...RHYTHM_DEFAULT, mode: 'short' }

describe('rhythmOf', () => {
  it('gives each mode its rhythm', () => {
    expect(RHYTHM_DEFAULT).toEqual({ mode: 'session', work: 30, rest: 5 })
    expect(rhythmOf(RHYTHM_DEFAULT)).toBeNull()
    expect(rhythmOf(short)).toEqual({ every: 25 * MINUTE, rest: 5 * MINUTE })
    expect(rhythmOf({ mode: 'long', work: 30, rest: 5 })).toEqual({ every: 50 * MINUTE, rest: 10 * MINUTE })
    expect(rhythmOf({ mode: 'custom', work: 40, rest: 8 })).toEqual({ every: 40 * MINUTE, rest: 8 * MINUTE })
  })

  it('keeps minutes whole and within a range', () => {
    expect(clampMinutes(500, WORK_MINUTES)).toBe(180)
    expect(clampMinutes(0, WORK_MINUTES)).toBe(1)
    expect(clampMinutes(12.6, WORK_MINUTES)).toBe(13)
  })
})

describe('blockOf', () => {
  it('pours the whole planned session through one glass', () => {
    const block = blockOf({ ...session(), rhythm: RHYTHM_DEFAULT, sitting: null, elapsed: 30 * MINUTE })
    expect(block).toEqual({ kind: 'work', length: 90 * MINUTE, run: 30 * MINUTE, key: 'a:session' })
    expect(blockOf({ ...session(), rhythm: RHYTHM_DEFAULT, sitting: null, elapsed: 2 * 90 * MINUTE }).run).toBe(
      90 * MINUTE,
    )
  })

  it('counts a work block from where the sitting turned the glass', () => {
    const sitting: Sitting = { uid: 'a', from: 27 * MINUTE, restUntil: null, rest: 0 }
    expect(blockOf({ ...session(), rhythm: short, sitting, elapsed: 30 * MINUTE })).toEqual({
      kind: 'work',
      length: 25 * MINUTE,
      run: 3 * MINUTE,
      key: `a:work:${27 * MINUTE}`,
    })
  })

  it('starts from the beginning for another session, or after the stopwatch was reset', () => {
    const other: Sitting = { uid: 'b', from: 27 * MINUTE, restUntil: null, rest: 0 }
    expect(blockOf({ ...session(), rhythm: short, sitting: other, elapsed: 30 * MINUTE }).run).toBe(25 * MINUTE)
    const ahead: Sitting = { uid: 'a', from: 27 * MINUTE, restUntil: null, rest: 0 }
    expect(blockOf({ ...session(), rhythm: short, sitting: ahead, elapsed: 4 * MINUTE })).toMatchObject({
      run: 4 * MINUTE,
      key: 'a:work:0',
    })
  })

  it('counts a break down by the wall clock, whatever the stopwatch says', () => {
    const sitting: Sitting = { uid: 'a', from: 25 * MINUTE, restUntil: NOW + 3 * MINUTE, rest: 5 * MINUTE }
    expect(blockOf({ ...session(), rhythm: short, sitting, elapsed: 25 * MINUTE })).toEqual({
      kind: 'rest',
      length: 5 * MINUTE,
      run: 2 * MINUTE,
      key: `a:rest:${NOW + 3 * MINUTE}`,
    })
    const over = { ...sitting, restUntil: NOW - MINUTE }
    expect(blockOf({ ...session(), rhythm: short, sitting: over, elapsed: 25 * MINUTE }).run).toBe(5 * MINUTE)
  })
})
