import type { Sitting } from '@lc/plan-domain/focus'
import { describe, expect, it } from 'vitest'

import { GLASS_DEFAULTS, parseSettings, parseSitting } from './blocks'

const MINUTE = 60_000
const NOW = Date.UTC(2026, 10, 24, 9)

describe('parseSettings', () => {
  it('opens on the hourglass and reads the face that was chosen', () => {
    expect(GLASS_DEFAULTS.face).toBe('glass')
    for (const face of ['glass', 'grid', 'strip', 'ring', 'none']) {
      expect(parseSettings(JSON.stringify({ face })).face).toBe(face)
    }
    expect(parseSettings(JSON.stringify({ face: 'sundial' })).face).toBe('glass')
  })

  it('reads a glass hidden before there were faces as digits only', () => {
    expect(parseSettings(JSON.stringify({ mode: 'short', hidden: true }))).toMatchObject({
      mode: 'short',
      face: 'none',
    })
    expect(parseSettings(JSON.stringify({ hidden: true, face: 'ring' })).face).toBe('ring')
  })

  it('opens on the session glass', () => {
    expect(parseSettings(null)).toEqual(GLASS_DEFAULTS)
    expect(GLASS_DEFAULTS.mode).toBe('session')
  })

  it('reads the rhythm stored before the glass', () => {
    expect(parseSettings('off').mode).toBe('session')
    expect(parseSettings('short').mode).toBe('short')
    expect(parseSettings('long').mode).toBe('long')
  })

  it('keeps the custom minutes within their ranges and drops what it cannot read', () => {
    expect(parseSettings(JSON.stringify({ mode: 'custom', work: 500, rest: 0, still: true, hidden: 'yes' }))).toEqual({
      mode: 'custom',
      work: 180,
      rest: 1,
      still: true,
      face: 'glass',
    })
    expect(parseSettings('{"mode":"never"')).toEqual(GLASS_DEFAULTS)
    expect(parseSettings(JSON.stringify({ mode: 'sometimes', work: 12.6 }))).toEqual({ ...GLASS_DEFAULTS, work: 13 })
  })
})

describe('parseSitting', () => {
  it('reads a stored sitting and nothing else', () => {
    const sitting: Sitting = { uid: 'a', from: 25 * MINUTE, restUntil: NOW, rest: 5 * MINUTE }
    expect(parseSitting(JSON.stringify(sitting))).toEqual(sitting)
    expect(parseSitting(JSON.stringify({ uid: 'a', from: 'x' }))).toBeNull()
    expect(parseSitting('nope')).toBeNull()
  })
})
