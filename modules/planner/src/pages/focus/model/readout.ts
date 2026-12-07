import type { Block } from '@lc/plan-domain/focus'

import { runsOut, type GlassFace } from './blocks'

/**
 * What the big digits count: the stopwatch up, or down what is left of the session (then up what is over it), of
 * the work block before a break, or of the break
 */
export interface Readout {
  kind: 'worked' | 'left' | 'over' | 'toBreak' | 'break'
  ms: number
}

interface Moment {
  face: GlassFace
  block: Block
  /** Work and rest take turns: the block is a work block, not the session */
  rhythm: boolean
  /** The stopwatch's time for the session */
  elapsed: number
  /** Its planned length in ms */
  planned: number
}

/**
 * The one number the page shows large. It is what the picture beside it shows: a face that runs out is read as a
 * countdown, one that fills up as the stopwatch. On a break the stopwatch stands, so the break is the number.
 */
export function readoutOf({ face, block, rhythm, elapsed, planned }: Moment): Readout {
  if (block.kind === 'rest') return { kind: 'break', ms: block.length - block.run }
  if (!runsOut(face)) return { kind: 'worked', ms: elapsed }
  if (rhythm) return { kind: 'toBreak', ms: block.length - block.run }
  return elapsed > planned ? { kind: 'over', ms: elapsed - planned } : { kind: 'left', ms: planned - elapsed }
}
