import type { PlanId, Revisions } from '@lc/plan-domain'
import type { CalendarSync } from '@lc/plan-domain/sync'

/**
 * Per plan: what its calendar feeds and each calendar connection were last given, and what each connection receives,
 * so the next feed or round can tell what changed since. A connection is named by its id (`isConnectionId`): the
 * first of an app by the app's name, so what that app was given before connections is its first connection's.
 *
 * In every implementation each save replaces one part whole, or leaves it as it was, and keeps every other part: the
 * feed's, each connection's, each plan's. A value read is the caller's own, and a value saved is not kept by reference, so
 * changing either afterwards stores nothing.
 */
export interface SyncStateStore {
  /** The version of each event in the plan's calendar feeds; empty (`parseRevisions(null)`) before any was saved. */
  readonly feedRevisions: (plan: PlanId) => Promise<Revisions>
  /**
   * Keeps `revisions` as the plan's feed revisions, in place of the earlier ones. Called only where the store can be
   * written: the service checks `host.writable()` first.
   */
  readonly saveFeedRevisions: (plan: PlanId, revisions: Revisions) => Promise<void>
  /** What `connection` was last given of the plan; empty (`parseCalendarSync(null)`) before its first round. */
  readonly calendarSync: (plan: PlanId, connection: string) => Promise<CalendarSync>
  /**
   * Keeps `sync` as what `connection` holds of the plan, in place of the earlier state. Called only where the store
   * can be written: the service checks `host.writable()` first.
   */
  readonly saveCalendarSync: (plan: PlanId, connection: string, sync: CalendarSync) => Promise<void>
  /**
   * Runs `work` while no other holder works on the plan's calendar sync, in this process or in any other over the
   * same store, and answers what `work` answers. The lock is released when `work` settles, resolved or rejected; a
   * holder of another plan never waits for it. A round reads the state, talks to an app and saves the state inside
   * it, so two hosts never send the same change twice. Taken only where the store can be written: the service asks
   * for it on the owner's plan, which a read-only host never gives.
   */
  readonly exclusive: <T>(plan: PlanId, work: () => Promise<T>) => Promise<T>
}
