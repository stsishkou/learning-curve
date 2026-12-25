import { parseLocal, toMinsk, type PlanChange, type PlanEvent } from '../core'
import { clampMinutes, REST_MINUTES, rhythmOf, WORK_MINUTES, type FocusRhythm, type Sitting } from './blocks'
import { finishRecord, longRun, type LongRun } from './finish'
import { withPutOff } from './put-off'
import { elapsedAt, stoppedAt, type FocusState, type FocusWatch } from './state'

/** How a long run is logged: all of it as measured, or the minutes the person recalls */
export type FinishAs = 'measured' | { recalled: number }

/**
 * One press on any screen. `revision` is the state's revision the screen saw; `at` is the moment of the press on the
 * server's clock, as the screen reckons it.
 */
export type FocusCommand = { revision: number; at: number } &
  /** With `pull`, a session of a later day is first moved to now in the plan, and its course closes up behind it */
  (
    | { type: 'start'; uid: string; pull?: true }
    | { type: 'pause' }
    | { type: 'reset' }
    | { type: 'finish'; as?: FinishAs }
    | { type: 'restore'; watch: FocusWatch }
    /** Opens the done session `uid` again in the plan, its logged time back on the stopwatch, stopped */
    | { type: 'reopen'; uid: string }
    | { type: 'rhythm'; rhythm: FocusRhythm }
    | { type: 'break' }
    | { type: 'skip' }
    /**
     * Puts the event `uid` off by about `minutes` in the plan, and with `push` each event that would then lie under
     * it; the stopwatch itself stays as it is
     */
    | { type: 'postpone'; uid: string; minutes: number; push?: true }
    /** Puts the event off to `to`, the start on a later day a snapshot named: what the button said is what happens */
    | { type: 'postpone'; uid: string; to: string }
  )

/** A new work block from the stopwatch's time at `at` */
const turned = (watch: FocusWatch, at: number): Sitting => ({
  uid: watch.uid,
  from: elapsedAt(watch, at),
  restUntil: null,
  rest: 0,
})

function started(state: FocusState, uid: string, at: number): Pick<FocusState, 'watch' | 'sitting'> {
  const same = state.watch?.uid === uid ? state.watch : null
  const { sitting } = state
  return {
    watch: { uid, banked: elapsedAt(same, at), startedAt: at, began: same?.began ?? at },
    // Whatever was left of a break is given up as work resumes.
    sitting: sitting?.uid === uid && sitting.restUntil !== null ? { ...sitting, restUntil: null } : sitting,
  }
}

function changed(
  state: FocusState,
  command: Exclude<FocusCommand, { type: 'finish' }>,
  at: number,
): Partial<FocusState> {
  const { watch } = state
  switch (command.type) {
    case 'start':
      return started(state, command.uid, at)
    case 'pause':
      return watch ? { watch: stoppedAt(watch, at) } : {}
    case 'reset':
      return { watch: null, sitting: null }
    case 'restore':
      return { watch: { ...command.watch, startedAt: null } }
    case 'rhythm': {
      const rhythm: FocusRhythm = {
        mode: command.rhythm.mode,
        work: clampMinutes(command.rhythm.work, WORK_MINUTES),
        rest: clampMinutes(command.rhythm.rest, REST_MINUTES),
      }
      return watch && rhythm.mode !== state.rhythm.mode ? { rhythm, sitting: turned(watch, at) } : { rhythm }
    }
    case 'break': {
      const beat = rhythmOf(state.rhythm)
      if (!watch || !beat) return {}
      return {
        watch: stoppedAt(watch, at),
        sitting: { uid: watch.uid, from: elapsedAt(watch, at), restUntil: at + beat.rest, rest: beat.rest },
      }
    }
    case 'skip':
      return watch ? { sitting: turned(watch, at) } : {}
    case 'postpone':
    // `reduceFocus` counts it.
    // The caller stores `reopenStep`: the time to put back is the plan's.
    case 'reopen':
      return {}
    default:
      return command satisfies never
  }
}

/**
 * The state after any command but finish, at the moment `at`, which the caller has kept within the last start and
 * the present. The revision moves by one even when nothing else does: the press was answered.
 */
export const reduceFocus = (
  state: FocusState,
  command: Exclude<FocusCommand, { type: 'finish' }>,
  at: number,
): FocusState => {
  const { putOffs: _before, ...next } = { ...state, ...changed(state, command, at), revision: state.revision + 1 }
  const putOffs =
    command.type === 'postpone'
      ? withPutOff(state, command.uid, 'to' in command ? null : command.minutes, at)
      : command.type === 'start'
        ? withPutOff(state, command.uid, null, at)
        : state.putOffs
  return putOffs ? { ...next, putOffs } : next
}

/**
 * The stopwatch of a done `session` taken up again at `at`: the time that was logged, stopped. Its first start is the
 * one the finish kept, or as late as the logged time allows.
 */
export function reopenedWatch(session: PlanEvent, at: number): FocusWatch {
  const banked = (session.actual ?? 0) * 60_000
  const kept = session.began === undefined ? at : parseLocal(session.began) - toMinsk(0)
  return { uid: session.uid, startedAt: null, banked, began: Math.min(kept, at - banked) }
}

/** The done `session` open again: the plan change, and the state whose stopwatch is `reopenedWatch`. */
export function reopenStep(
  state: FocusState,
  session: PlanEvent,
  at: number,
): { change: PlanChange; next: FocusState } {
  return {
    change: { type: 'event.patch', uid: session.uid, patch: { done: false } },
    next: { ...state, revision: state.revision + 1, watch: reopenedWatch(session, at), sitting: null },
  }
}

/** What a finish comes to */
export type FinishStep =
  /** Store `change`, then `next`; `cleared` is the stopwatch as it stood, for an undo */
  | { kind: 'log'; change: PlanChange; minutes: number; cleared: FocusWatch; next: FocusState }
  /** A long run: nothing is logged until the person says how; `next` holds the stopwatch paused meanwhile */
  | { kind: 'confirm'; minutes: number; run: LongRun; next: FocusState }
  /** Nothing is timed, or not this session */
  | { kind: 'idle' }

/**
 * Finish of `session` at `at`. A measured time is a `session.finish`; a recalled one is a patch, since only
 * `session.finish` may write the measured fields.
 */
export function finishStep(state: FocusState, session: PlanEvent, as: FinishAs | undefined, at: number): FinishStep {
  const { watch } = state
  if (!watch || watch.uid !== session.uid) return { kind: 'idle' }
  const elapsed = elapsedAt(watch, at)
  const record = finishRecord(elapsed, watch.began, at)
  const cleared = stoppedAt(watch, at)
  const revision = state.revision + 1
  const run = longRun(elapsed, session, watch.began, at)
  if (run && as === undefined) {
    return { kind: 'confirm', minutes: record.actual, run, next: { ...state, revision, watch: cleared } }
  }
  const next: FocusState = { ...state, revision, watch: null, sitting: null }
  if (as !== undefined && as !== 'measured') {
    const change: PlanChange = { type: 'event.patch', uid: session.uid, patch: { done: true, actual: as.recalled } }
    return { kind: 'log', change, minutes: as.recalled, cleared, next }
  }
  const change: PlanChange = { type: 'session.finish', uid: session.uid, ...record }
  return { kind: 'log', change, minutes: record.actual, cleared, next }
}
