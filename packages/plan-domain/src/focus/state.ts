import { RHYTHM_DEFAULT, type FocusRhythm, type Sitting } from './blocks'
import type { PutOffs } from './put-off'

/** What the stopwatch holds. Times are UTC epoch ms on the server's clock. */
export interface FocusWatch {
  /** What is being timed */
  uid: string
  /** The last start; null while paused */
  startedAt: number | null
  /** Time counted before that start, in ms */
  banked: number
  /** The first start: Finish keeps it as the real start, and the minutes the stopwatch stood follow */
  began: number
}

/** One person's stopwatch, rhythm and place in it: the same on every screen that shows them. */
export interface FocusState {
  /** Moves by one on every stored change; a command names the one it saw */
  revision: number
  /** null when the stopwatch holds nothing */
  watch: FocusWatch | null
  rhythm: FocusRhythm
  sitting: Sitting | null
  /** Absent while nothing was put off */
  putOffs?: PutOffs
}

export const EMPTY_FOCUS: FocusState = { revision: 0, watch: null, rhythm: RHYTHM_DEFAULT, sitting: null }

/** The stopwatch's time at the moment `at`. It keeps the moment it was started, not a count. */
export const elapsedAt = (watch: FocusWatch | null, at: number): number =>
  watch ? watch.banked + (watch.startedAt === null ? 0 : Math.max(0, at - watch.startedAt)) : 0

/** `watch` stopped at `at`, its run banked */
export const stoppedAt = (watch: FocusWatch, at: number): FocusWatch => ({
  ...watch,
  banked: elapsedAt(watch, at),
  startedAt: null,
})
