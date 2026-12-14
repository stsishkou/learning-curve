import type { PlanServices } from '@lc/plan-service'

import { actorOf } from './actor'
import { cycleFor, type Cycle } from './cycle'

const EVERY_MS = 10 * 60_000

declare global {
  // Survives a module reloaded by the dev server: the services built again take over the cycle of the ones before.
  var lcReading: Cycle | undefined
}

/**
 * Reads the account calendars the owner shows beside the plan every ten minutes while the server runs, so a re-balance
 * asked of the MCP server, which never reads, finds them fresh. One cycle per process, on the newest services.
 */
export function startReading(services: PlanServices): void {
  globalThis.lcReading = cycleFor(globalThis.lcReading, services, EVERY_MS, () => {
    void services.calendars.readAll(actorOf())
  })
}
