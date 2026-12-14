import type { PlanServices } from '@lc/plan-service'

import { actorOf } from './actor'

const EVERY_MS = 10 * 60_000

declare global {
  // Survives a module reloaded by the dev server, which would otherwise start a second cycle.
  var lcReadingStarted: boolean | undefined
}

/**
 * Reads the account calendars the owner shows beside the plan every ten minutes while the server runs, so a re-balance
 * asked of the MCP server, which never reads, finds them fresh. Once per process; the timer keeps no process alive.
 */
export function startReading(services: PlanServices): void {
  if (globalThis.lcReadingStarted) return
  globalThis.lcReadingStarted = true
  setInterval(() => void services.calendars.readAll(actorOf()), EVERY_MS).unref()
}
