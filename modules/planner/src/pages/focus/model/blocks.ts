import {
  clampMinutes,
  isGlassMode,
  REST_MINUTES,
  RHYTHM_DEFAULT,
  WORK_MINUTES,
  type FocusRhythm,
  type Sitting,
} from '@lc/plan-domain/focus'

/** What pictures the time beside the digits: `none` leaves the digits alone, over a plain bar */
export type GlassFace = 'glass' | 'grid' | 'strip' | 'ring' | 'none'
export const FACES: readonly GlassFace[] = ['glass', 'grid', 'strip', 'ring', 'none']
/** The faces that run out, as a countdown does; the others fill up */
export const runsOut = (face: GlassFace) => face === 'glass' || face === 'ring'

export interface GlassSettings extends FocusRhythm {
  /** No stream, no falling grain, no turn: the sand changes a grain at a time */
  still: boolean
  face: GlassFace
}

export const GLASS_DEFAULTS: GlassSettings = { ...RHYTHM_DEFAULT, still: false, face: 'glass' }
const isFace = (value: unknown): value is GlassFace => FACES.some((face) => face === value)
const minutes = (value: unknown, range: { min: number; max: number }, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? clampMinutes(value, range) : fallback

function parse(raw: string): unknown {
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

/**
 * The settings as stored, read leniently: the plain rhythm stored before the glass (`off`, `short`, `long`) too, and
 * the `hidden` glass stored before there were faces to choose from.
 */
export function parseSettings(raw: string | null): GlassSettings {
  if (raw === null) return GLASS_DEFAULTS
  if (raw === 'off') return GLASS_DEFAULTS
  if (raw === 'short' || raw === 'long') return { ...GLASS_DEFAULTS, mode: raw }
  const saved = parse(raw)
  if (typeof saved !== 'object' || saved === null) return GLASS_DEFAULTS
  const mode = 'mode' in saved ? saved.mode : null
  const face = 'face' in saved ? saved.face : null
  return {
    mode: isGlassMode(mode) ? mode : GLASS_DEFAULTS.mode,
    work: minutes('work' in saved ? saved.work : null, WORK_MINUTES, GLASS_DEFAULTS.work),
    rest: minutes('rest' in saved ? saved.rest : null, REST_MINUTES, GLASS_DEFAULTS.rest),
    still: 'still' in saved && saved.still === true,
    face: isFace(face) ? face : 'hidden' in saved && saved.hidden === true ? 'none' : GLASS_DEFAULTS.face,
  }
}

export function parseSitting(raw: string | null): Sitting | null {
  const saved = raw === null ? null : parse(raw)
  if (typeof saved !== 'object' || saved === null) return null
  if (!('uid' in saved) || typeof saved.uid !== 'string') return null
  if (!('from' in saved) || typeof saved.from !== 'number') return null
  const restUntil = 'restUntil' in saved && typeof saved.restUntil === 'number' ? saved.restUntil : null
  const rest = 'rest' in saved && typeof saved.rest === 'number' ? saved.rest : 0
  return { uid: saved.uid, from: saved.from, restUntil, rest }
}
