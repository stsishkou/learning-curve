import type { Plan } from '@lc/plan-domain'
import { writtenHash, writtenOf, type CalendarSync, type InboxItem } from '@lc/plan-domain/sync'

import { putBack, takeIn, type SyncSession } from './round'

const isCurrent = (plan: Plan, item: InboxItem) => {
  const event = plan.events.find((e) => e.uid === item.uid)
  return event !== undefined && writtenHash(writtenOf(event, plan)) === item.basis
}

/** Leaves the chosen items out of the inbox, and measures what is left for their events against the plan now. */
function settle(sync: CalendarSync, plan: Plan, chosen: InboxItem[]) {
  const ids = new Set(chosen.map((item) => item.id))
  const uids = new Set(chosen.map((item) => item.uid))
  sync.inbox = sync.inbox
    .filter((item) => !ids.has(item.id))
    .map((item) => {
      const event = uids.has(item.uid) ? plan.events.find((e) => e.uid === item.uid) : undefined
      return event ? { ...item, basis: writtenHash(writtenOf(event, plan)) } : item
    })
}

/**
 * Takes the app's version of the chosen held edits into the plan, as a round does with the rest. One the plan has
 * moved past since it was read gets the plan's version instead. `plan` is the plan as the decision began.
 */
export async function acceptProposals(session: SyncSession, plan: Plan, ids: readonly string[]): Promise<void> {
  const { app, sync } = session
  const chosen = sync.inbox.filter((item) => ids.includes(item.id))
  const taken = chosen.filter((item) => isCurrent(plan, item))
  await takeIn(session, taken)
  await putBack(
    app,
    plan,
    sync,
    chosen.filter((item) => !taken.includes(item)),
  )
  settle(sync, await session.plan(), chosen)
}

/** Keeps the plan's version of the chosen held edits, written over the edit in the app by the next round. */
export async function rejectProposals(session: SyncSession, plan: Plan, ids: readonly string[]): Promise<void> {
  const chosen = session.sync.inbox.filter((item) => ids.includes(item.id))
  await putBack(session.app, plan, session.sync, chosen)
  settle(session.sync, plan, chosen)
}
