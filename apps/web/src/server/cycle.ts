/** A timer that runs for one owner, held where a module the dev server reloads finds it again. */
export interface Cycle {
  readonly owner: object
  readonly timer: ReturnType<typeof setInterval>
}

/**
 * Runs `work` every `ms` for `owner`, in place of the cycle `held` runs for another owner, which stops; the same owner
 * keeps its cycle. Answers the cycle to hold for the next call. The timer keeps no process alive.
 */
export function cycleFor(held: Cycle | undefined, owner: object, ms: number, work: () => void): Cycle {
  if (held?.owner === owner) return held
  if (held) clearInterval(held.timer)
  const timer = setInterval(work, ms)
  timer.unref()
  return { owner, timer }
}
