import {
  applyChange,
  applyEdits,
  emptyEdits,
  queueOrder,
  sessionsNewlyBlocked,
  type Plan,
  type PlanChange,
  type PlanEvent,
  type SessionMove,
  type SessionSplit,
  type SlideMove,
} from '@lc/plan-domain'

/** Changes that land on open sessions, waiting for the answer about them */
export interface AskedChanges {
  changes: PlanChange[]
  /** The plan with the changes */
  after: Plan
  /** The first day they newly keep study off that has an open session, `YYYY-MM-DD` */
  start: string
}

interface Follow {
  slide?: true
  moves?: SessionMove[]
  splits?: SessionSplit[]
}

const applied = (plan: Plan, changes: readonly PlanChange[]) =>
  applyEdits(
    plan,
    changes.reduce((sofar, change) => applyChange(plan, sofar, change), emptyEdits()),
  ).plan

/**
 * `changes` as they would be asked about: when they newly keep study off days with open sessions, the plan with them
 * and the first of those days. Null when they land on none, or when the plan would refuse them.
 */
export function askedChanges(plan: Plan, changes: readonly PlanChange[]): AskedChanges | null {
  try {
    const after = applied(plan, changes)
    const [first] = sessionsNewlyBlocked(plan, after)
    return first ? { changes: [...changes], after, start: first.start.slice(0, 10) } : null
  } catch {
    return null
  }
}

const carried = (change: PlanChange, follow: Follow): PlanChange | null =>
  change.type === 'day.save' ||
  change.type === 'event.add' ||
  change.type === 'event.patch' ||
  change.type === 'event.detach' ||
  change.type === 'event.following' ||
  change.type === 'plan.away'
    ? { ...change, ...follow }
    : null

/**
 * `changes` with what was chosen for the sessions on one of them, so they stay one step each and the follow-up rides
 * on a change the plan takes it with. Alone, a change carries it as it is; among several, a slide goes as its moves
 * (`slide`, worked out from the first day), on the last change that can carry them.
 */
export function withFollow(
  plan: Plan,
  changes: readonly PlanChange[],
  follow: Follow,
  slide: readonly SlideMove[],
): PlanChange[] {
  if (!follow.slide && !follow.moves && !follow.splits) return [...changes]
  const sent: Follow = changes.length > 1 && follow.slide ? { moves: [...slide] } : follow
  for (let i = changes.length - 1; i >= 0; i--) {
    const change = changes[i]
    const carrier = change && carried(change, sent)
    if (!carrier) continue
    const next = changes.with(i, carrier)
    try {
      applied(plan, next)
      return next
    } catch {
      // This one cannot carry them: the one before may.
    }
  }
  return [...changes]
}

/** The courses with sessions under the new days, in the turn they are re-balanced: the queue order (SC-queue-reads). */
export const askedCourses = (plan: Plan, under: readonly PlanEvent[]): string[] =>
  queueOrder(plan)
    .map((c) => c.id)
    .filter((id) => under.some((e) => e.calendar === id && e.kind !== 'review'))
