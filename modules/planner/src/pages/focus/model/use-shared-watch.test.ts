import {
  EMPTY_FOCUS,
  type FocusCommand,
  type FocusRhythm,
  type FocusSnapshot,
  type FocusState,
} from '@lc/plan-domain/focus'
import { describe, expect, it } from 'vitest'

import { answered, heard, migrated, migratedRhythm, pressed, readingAt, sharedOf, shown } from './use-shared-watch'

const T = 1_800_000_000_000
const snapshot = (state: FocusState, now = T): FocusSnapshot => ({
  state,
  now,
  queue: [],
  more: [],
  today: [],
  current: null,
  block: null,
  canCommand: true,
})
const running: FocusState = { ...EMPTY_FOCUS, revision: 1, watch: { uid: 'a', startedAt: T, banked: 0, began: T } }
const start: FocusCommand = { type: 'start', uid: 'a', revision: 0, at: T }
const pause: FocusCommand = { type: 'pause', revision: 1, at: T + 60_000 }

describe('the shared stopwatch a page holds', () => {
  it('measures against the server’s clock, not its own', () => {
    // The page's clock is 5 s behind the server's.
    const shared = sharedOf(snapshot(running, T), T - 5_000)
    expect(shared.offset).toBe(5_000)
    expect(readingAt(shared, T - 5_000 + 1_000)).toBe(1_000)
  })

  it('shows a press at once', () => {
    const shared = pressed(sharedOf(snapshot(EMPTY_FOCUS), T), start)
    expect(shared.pending).toEqual(start)
    expect(shown(shared).watch).toEqual({ uid: 'a', startedAt: T, banked: 0, began: T })
  })

  it('takes no second press while one waits', () => {
    const first = pressed(sharedOf(snapshot(EMPTY_FOCUS), T), start)
    expect(pressed(first, { type: 'reset', revision: 0, at: T })).toBe(first)
  })

  it('shows a finish only once the server answered', () => {
    const shared = pressed(sharedOf(snapshot(running), T), { type: 'finish', revision: 1, at: T + 60_000 })
    expect(shared.pending?.type).toBe('finish')
    expect(shown(shared)).toEqual(running)
  })

  it('takes the server’s answer in place of what it showed, and waits no more', () => {
    const waiting = pressed(sharedOf(snapshot(running), T), pause)
    const paused: FocusState = {
      ...running,
      revision: 2,
      watch: { uid: 'a', startedAt: null, banked: 59_000, began: T },
    }
    const after = answered(waiting, pause, snapshot(paused, T + 61_000), T + 61_500)
    expect(after.pending).toBeNull()
    expect(shown(after)).toEqual(paused)
    expect(after.offset).toBe(-500)
  })

  it('keeps a waiting press over a snapshot heard on the stream, and drops it once the stream is past it', () => {
    const waiting = pressed(sharedOf(snapshot(running), T), pause)
    const same = heard(waiting, snapshot(running, T + 1_000), T + 1_000)
    expect(same.pending).toEqual(pause)
    const moved = heard(waiting, snapshot({ ...running, revision: 2, watch: null }, T + 2_000), T + 2_000)
    expect(moved.pending).toBeNull()
    expect(shown(moved).watch).toBeNull()
  })

  it('ignores a snapshot older than the one it holds', () => {
    const newer = sharedOf(snapshot({ ...running, revision: 3 }), T)
    expect(heard(newer, snapshot(running), T)).toBe(newer)
  })
})

describe('a stopwatch the old page left in the browser', () => {
  const local = { uid: 'a', startedAt: T - 60_000, banked: 30_000, began: T - 120_000 }

  it('is handed to the server stopped, with its time to this moment, when the server holds none', () => {
    expect(migrated(local, null, T)).toEqual({ uid: 'a', startedAt: null, banked: 90_000, began: T - 120_000 })
  })

  it('gives way to the one the server holds', () => {
    expect(migrated(local, running.watch, T)).toBeNull()
  })

  it('is nothing when the browser held none', () => {
    expect(migrated(null, null, T)).toBeNull()
  })
})

const at = (revision: number): FocusSnapshot => snapshot({ ...EMPTY_FOCUS, revision })

describe('answers and choices that arrive out of order', () => {
  const late: FocusCommand = { type: 'pause', revision: 4, at: T }

  it('an answer older than what the stream already gave does not take the page back', () => {
    expect(answered(sharedOf(at(6), T), late, at(5), T).server.state.revision).toBe(6)
  })

  it('an answer to one press leaves another that waits', () => {
    const other: FocusCommand = { type: 'reset', revision: 6, at: T }
    const waiting = { ...sharedOf(at(6), T), pending: other }
    expect(answered(waiting, late, at(5), T).pending).toBe(other)
  })

  it('the answer to the waiting press ends the wait', () => {
    const waiting = { ...sharedOf(at(4), T), pending: late }
    const after = answered(waiting, late, at(5), T)
    expect(after.pending).toBeNull()
    expect(after.server.state.revision).toBe(5)
  })

  it('a rhythm kept in the browser goes to a server that holds none yet', () => {
    const mine: FocusRhythm = { mode: 'custom', work: 45, rest: 10 }
    expect(migratedRhythm(mine, EMPTY_FOCUS)).toEqual(mine)
    expect(migratedRhythm(mine, { ...EMPTY_FOCUS, revision: 3 })).toBeNull()
    expect(migratedRhythm({ ...EMPTY_FOCUS.rhythm }, EMPTY_FOCUS)).toBeNull()
    expect(migratedRhythm(null, EMPTY_FOCUS)).toBeNull()
  })
})
