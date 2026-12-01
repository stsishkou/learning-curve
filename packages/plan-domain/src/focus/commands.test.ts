import { describe, expect, it } from 'vitest'

import { isSession, type PlanEvent } from '../core'
import { fixturePlan, itemAt } from '../fixtures'
import { finishStep, reduceFocus, type FocusCommand } from './commands'
import { elapsedAt, EMPTY_FOCUS, type FocusState, type FocusWatch } from './state'

const MINUTE = 60_000
/** 2026-11-26 14:00 in Minsk */
const T0 = Date.UTC(2026, 10, 26, 11)
const head = { revision: 0, at: T0 }
const running: FocusState = {
  ...EMPTY_FOCUS,
  revision: 4,
  watch: { uid: 'a', startedAt: T0, banked: 0, began: T0 },
}
const short: FocusState = { ...running, rhythm: { mode: 'short', work: 30, rest: 5 } }
const session: PlanEvent = {
  ...itemAt(fixturePlan.events.filter(isSession)),
  uid: 'a',
  start: '2026-11-26T14:00',
  end: '2026-11-26T15:00',
}

describe('elapsedAt', () => {
  it('reads banked time plus the run since the last start, never less than banked', () => {
    const watch: FocusWatch = { uid: 'a', startedAt: T0, banked: 30_000, began: T0 }
    expect(elapsedAt(watch, T0 + 10_000)).toBe(40_000)
    expect(elapsedAt(watch, T0 - 10_000)).toBe(30_000)
    expect(elapsedAt({ ...watch, startedAt: null }, T0 + 10_000)).toBe(30_000)
    expect(elapsedAt(null, T0)).toBe(0)
  })
})

describe('reduceFocus', () => {
  it('starts a session from nothing', () => {
    expect(reduceFocus(EMPTY_FOCUS, { ...head, type: 'start', uid: 'a' }, T0)).toEqual({
      ...EMPTY_FOCUS,
      revision: 1,
      watch: { uid: 'a', startedAt: T0, banked: 0, began: T0 },
    })
  })

  it('banks the run on pause', () => {
    const paused = reduceFocus(running, { ...head, type: 'pause' }, T0 + MINUTE)
    expect(paused.watch).toEqual({ uid: 'a', startedAt: null, banked: MINUTE, began: T0 })
    expect(paused.revision).toBe(5)
  })

  it('resumes the same session with its time and its first start', () => {
    const paused = reduceFocus(running, { ...head, type: 'pause' }, T0 + MINUTE)
    const resumed = reduceFocus(paused, { ...head, type: 'start', uid: 'a' }, T0 + 5 * MINUTE)
    expect(resumed.watch).toEqual({ uid: 'a', startedAt: T0 + 5 * MINUTE, banked: MINUTE, began: T0 })
  })

  it('drops the time kept for another session', () => {
    const other = reduceFocus(running, { ...head, type: 'start', uid: 'b' }, T0 + MINUTE)
    expect(other.watch).toEqual({ uid: 'b', startedAt: T0 + MINUTE, banked: 0, began: T0 + MINUTE })
  })

  it('changes nothing but the revision when a pause finds nothing running', () => {
    expect(reduceFocus(EMPTY_FOCUS, { ...head, type: 'pause' }, T0)).toEqual({ ...EMPTY_FOCUS, revision: 1 })
  })

  it('clears the stopwatch and the place in the rhythm on reset', () => {
    const sat: FocusState = { ...short, sitting: { uid: 'a', from: 0, restUntil: null, rest: 0 } }
    expect(reduceFocus(sat, { ...head, type: 'reset' }, T0)).toMatchObject({ watch: null, sitting: null, revision: 5 })
  })

  it('holds a restored stopwatch stopped', () => {
    const watch: FocusWatch = { uid: 'a', startedAt: T0, banked: 9 * MINUTE, began: T0 - MINUTE }
    expect(reduceFocus(EMPTY_FOCUS, { ...head, type: 'restore', watch }, T0).watch).toEqual({
      ...watch,
      startedAt: null,
    })
  })

  it('keeps the minutes of a rhythm within their ranges', () => {
    const next = reduceFocus(
      EMPTY_FOCUS,
      { ...head, type: 'rhythm', rhythm: { mode: 'custom', work: 500, rest: 0 } },
      T0,
    )
    expect(next.rhythm).toEqual({ mode: 'custom', work: 180, rest: 1 })
    expect(next.sitting).toBeNull()
  })

  it('turns the glass when the mode of a timed session changes, and not when only the minutes do', () => {
    const at = T0 + 12 * MINUTE
    const turned = reduceFocus(running, { ...head, type: 'rhythm', rhythm: { mode: 'short', work: 30, rest: 5 } }, at)
    expect(turned.sitting).toEqual({ uid: 'a', from: 12 * MINUTE, restUntil: null, rest: 0 })
    const same = reduceFocus(turned, { ...head, type: 'rhythm', rhythm: { mode: 'short', work: 40, rest: 5 } }, at)
    expect(same.sitting).toEqual(turned.sitting)
  })

  it('takes a break: the stopwatch stands and the rest runs to a deadline', () => {
    const at = T0 + 25 * MINUTE
    const resting = reduceFocus(short, { ...head, type: 'break' }, at)
    expect(resting.watch).toEqual({ uid: 'a', startedAt: null, banked: 25 * MINUTE, began: T0 })
    expect(resting.sitting).toEqual({ uid: 'a', from: 25 * MINUTE, restUntil: at + 5 * MINUTE, rest: 5 * MINUTE })
  })

  it('takes no break without a rhythm or without a session', () => {
    expect(reduceFocus(running, { ...head, type: 'break' }, T0 + MINUTE)).toEqual({ ...running, revision: 5 })
    const idle: FocusState = { ...EMPTY_FOCUS, rhythm: short.rhythm }
    expect(reduceFocus(idle, { ...head, type: 'break' }, T0)).toEqual({ ...idle, revision: 1 })
  })

  it('skips the break: a new work block, the stopwatch still running', () => {
    const at = T0 + 25 * MINUTE
    const on = reduceFocus(short, { ...head, type: 'skip' }, at)
    expect(on.watch).toEqual(short.watch)
    expect(on.sitting).toEqual({ uid: 'a', from: 25 * MINUTE, restUntil: null, rest: 0 })
  })

  it('ends a break when the session starts again', () => {
    const at = T0 + 25 * MINUTE
    const resting = reduceFocus(short, { ...head, type: 'break' }, at)
    const back = reduceFocus(resting, { ...head, type: 'start', uid: 'a' }, at + 2 * MINUTE)
    expect(back.sitting).toEqual({ uid: 'a', from: 25 * MINUTE, restUntil: null, rest: 5 * MINUTE })
    expect(back.watch?.startedAt).toBe(at + 2 * MINUTE)
  })

  it('moves the revision by exactly one for every command', () => {
    const commands: Exclude<FocusCommand, { type: 'finish' }>[] = [
      { ...head, type: 'start', uid: 'a' },
      { ...head, type: 'pause' },
      { ...head, type: 'reset' },
      { ...head, type: 'skip' },
      { ...head, type: 'break' },
    ]
    for (const command of commands) expect(reduceFocus(running, command, T0 + MINUTE).revision).toBe(5)
  })
})

describe('finishStep', () => {
  it('logs an ordinary run as measured and clears the stopwatch', () => {
    const at = T0 + 50 * MINUTE
    expect(finishStep(running, session, undefined, at)).toEqual({
      kind: 'log',
      change: { type: 'session.finish', uid: 'a', actual: 50, began: '2026-11-26T14:00', paused: 0 },
      minutes: 50,
      cleared: { uid: 'a', startedAt: null, banked: 50 * MINUTE, began: T0 },
      next: { ...running, revision: 5, watch: null, sitting: null },
    })
  })

  it('asks before logging a run of 3 h against a 60 min session, and leaves the stopwatch paused', () => {
    const at = T0 + 180 * MINUTE
    expect(finishStep(running, session, undefined, at)).toEqual({
      kind: 'confirm',
      minutes: 180,
      run: { overnight: false },
      next: { ...running, revision: 5, watch: { uid: 'a', startedAt: null, banked: 180 * MINUTE, began: T0 } },
    })
  })

  it('logs a long run as measured when told to log all of it', () => {
    const step = finishStep(running, session, 'measured', T0 + 180 * MINUTE)
    expect(step).toMatchObject({ kind: 'log', minutes: 180, change: { type: 'session.finish', actual: 180 } })
  })

  it('logs recalled minutes as a patch, never as a measured time', () => {
    const step = finishStep(running, session, { recalled: 45 }, T0 + 180 * MINUTE)
    expect(step).toMatchObject({
      kind: 'log',
      minutes: 45,
      change: { type: 'event.patch', uid: 'a', patch: { done: true, actual: 45 } },
    })
  })

  it('does nothing when nothing is timed, or another session is', () => {
    expect(finishStep(EMPTY_FOCUS, session, undefined, T0)).toEqual({ kind: 'idle' })
    expect(finishStep(running, { ...session, uid: 'b' }, undefined, T0)).toEqual({ kind: 'idle' })
  })
})
