import type { Block } from '@lc/plan-domain/focus'
import { describe, expect, it } from 'vitest'

import type { GlassFace } from './blocks'
import { readoutOf } from './readout'

const MINUTE = 60_000
const work = (run: number, length: number): Block => ({ kind: 'work', run, length, key: 'a:work' })
const rest = (run: number): Block => ({ kind: 'rest', run, length: 5 * MINUTE, key: 'a:rest' })
const hour = { planned: 60 * MINUTE }
const FILLING: GlassFace[] = ['grid', 'strip', 'none']
const RUNNING_OUT: GlassFace[] = ['glass', 'ring']
const glass: GlassFace = 'glass'

describe('readoutOf', () => {
  it('counts the stopwatch up on a face that fills', () => {
    for (const face of FILLING) {
      const at = { ...hour, face, rhythm: false, elapsed: 35 * MINUTE, block: work(35 * MINUTE, 60 * MINUTE) }
      expect(readoutOf(at)).toEqual({ kind: 'worked', ms: 35 * MINUTE })
    }
  })

  it('counts down what the glass or the ring holds: the session, then the minutes over it', () => {
    for (const face of RUNNING_OUT) {
      const at = { ...hour, face, rhythm: false, block: work(35 * MINUTE, 60 * MINUTE) }
      expect(readoutOf({ ...at, elapsed: 35 * MINUTE })).toEqual({ kind: 'left', ms: 25 * MINUTE })
      expect(readoutOf({ ...at, elapsed: 60 * MINUTE })).toEqual({ kind: 'left', ms: 0 })
      expect(readoutOf({ ...at, elapsed: 72 * MINUTE })).toEqual({ kind: 'over', ms: 12 * MINUTE })
    }
  })

  it('counts down to the break when the glass holds a work block', () => {
    const at = { ...hour, face: glass, rhythm: true, elapsed: 35 * MINUTE }
    expect(readoutOf({ ...at, block: work(10 * MINUTE, 25 * MINUTE) })).toEqual({ kind: 'toBreak', ms: 15 * MINUTE })
    expect(readoutOf({ ...at, block: work(25 * MINUTE, 25 * MINUTE) })).toEqual({ kind: 'toBreak', ms: 0 })
  })

  it('counts the break down on every face: the stopwatch stands, the break is what runs', () => {
    for (const face of [...FILLING, ...RUNNING_OUT]) {
      const at = { ...hour, face, rhythm: true, elapsed: 25 * MINUTE, block: rest(2 * MINUTE) }
      expect(readoutOf(at)).toEqual({ kind: 'break', ms: 3 * MINUTE })
    }
  })
})
