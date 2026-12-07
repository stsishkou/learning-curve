const MINUTE = 60_000

/** How the glass is filled: the whole planned session, or work and rest in turns */
export type GlassMode = 'session' | 'short' | 'long' | 'custom'
export const GLASS_MODES: readonly GlassMode[] = ['session', 'short', 'long', 'custom']
export const isGlassMode = (value: unknown): value is GlassMode => GLASS_MODES.some((mode) => mode === value)

/** The rhythm of work and rest, the same on every screen that shows the stopwatch */
export interface FocusRhythm {
  mode: GlassMode
  /** Minutes of work and of rest in the custom rhythm */
  work: number
  rest: number
}

export const RHYTHM_DEFAULT: FocusRhythm = { mode: 'session', work: 30, rest: 5 }
export const WORK_MINUTES = { min: 1, max: 180 } as const
export const REST_MINUTES = { min: 1, max: 60 } as const

/** The classic 25 + 5, and 50 + 10 for longer work */
const RHYTHMS = { short: { work: 25, rest: 5 }, long: { work: 50, rest: 10 } } as const

/** Whole minutes within the range */
export const clampMinutes = (value: number, { min, max }: { min: number; max: number }) =>
  Math.min(max, Math.max(min, Math.round(value)))

/** ms of work before a break and of the break; null when the glass holds the whole session */
export function rhythmOf(rhythm: FocusRhythm): { every: number; rest: number } | null {
  if (rhythm.mode === 'session') return null
  const { work, rest } = rhythm.mode === 'custom' ? rhythm : RHYTHMS[rhythm.mode]
  return { every: work * MINUTE, rest: rest * MINUTE }
}

/** Where a session's glass stands: the block and the break it is in. */
export interface Sitting {
  /** The session */
  uid: string
  /** Stopwatch ms at which the work block began */
  from: number
  /** Epoch ms when the break being taken ends; null at work */
  restUntil: number | null
  /** ms of that break */
  rest: number
}

/** What the glass shows now */
export interface Block {
  kind: 'work' | 'rest'
  /** ms of the whole block */
  length: number
  /** ms of it that have run, 0…length */
  run: number
  /** Names the block: a new one turns the glass over */
  key: string
}

interface Moment {
  rhythm: FocusRhythm
  sitting: Sitting | null
  /** The session timed */
  uid: string
  /** Its planned length in ms */
  planned: number
  /** The stopwatch's time for it */
  elapsed: number
  /** Epoch ms */
  now: number
}

const span = (run: number, length: number) => Math.min(length, Math.max(0, run))

/**
 * The block under way. Work is measured on the stopwatch, so a pause holds the sand; a break is a wall-clock
 * deadline, so it ends on time while the stopwatch stands. A sitting of another session counts for nothing, and
 * one that began after the stopwatch's time is from before a reset.
 */
export function blockOf({ rhythm, sitting, uid, planned, elapsed, now }: Moment): Block {
  const own = sitting?.uid === uid ? sitting : null
  if (own && own.restUntil !== null) {
    return {
      kind: 'rest',
      length: own.rest,
      run: span(own.rest - (own.restUntil - now), own.rest),
      key: `${uid}:rest:${own.restUntil}`,
    }
  }
  const beat = rhythmOf(rhythm)
  if (!beat) {
    const length = Math.max(MINUTE, planned)
    return { kind: 'work', length, run: span(elapsed, length), key: `${uid}:session` }
  }
  const from = own && own.from <= elapsed ? own.from : 0
  return { kind: 'work', length: beat.every, run: span(elapsed - from, beat.every), key: `${uid}:work:${from}` }
}
