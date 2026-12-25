import type { PlanServices } from '@lc/plan-service'

import { actorOf } from './actor'
import { cycleFor, type Cycle } from './cycle'

/** Short enough that a reminder comes within the minute of its time, long enough to cost nothing */
const EVERY_MS = 30_000

declare global {
  // Survives a module reloaded by the dev server: the services built again take over the cycle of the ones before.
  var lcReminding: Cycle | undefined
}

/**
 * Sends the reminders that are due, and tells of the conflicts the last reads of the other calendars found, to the
 * devices that asked, every thirty seconds while the server runs. A host with
 * no VAPID keys does nothing on the tick. One cycle per process, on the newest services.
 */
export function startReminding(services: PlanServices): void {
  globalThis.lcReminding = cycleFor(globalThis.lcReminding, services, EVERY_MS, () => {
    const actor = actorOf()
    void services.push.remind(actor)
    // Against what the last reads kept: no outside service is asked on the tick.
    void services.conflicts.notify(actor)
  })
}
