import { DAY, parseLocal, type BusyBlock } from '@lc/plan-domain'

import type { PlanPorts } from '../ports'
import { otherBlocks } from './others'
import type { PlanPlace } from './place'

/** The longest horizon of a placement, in days, over which the busy time is read */
const HORIZON_DAYS = 367

async function feedFrom(ports: PlanPorts, place: PlanPlace, start: number): Promise<BusyBlock[]> {
  const { url } = await ports.settings.busyFeed(place.owner)
  if (!url) return []
  try {
    return [...(await ports.busy.read(url, start, start + HORIZON_DAYS * DAY))]
  } catch {
    // A calendar that does not answer must not stop a placement: its time is simply not known.
    return []
  }
}

/**
 * What takes the owner's time outside the plan from the day `from` on, for a placement on the server: the busy feed
 * and the account calendars shown beside the plan.
 */
export async function takenFrom(ports: PlanPorts, place: PlanPlace, from: string): Promise<BusyBlock[]> {
  const start = parseLocal(`${from}T00:00`)
  const feed = await feedFrom(ports, place, start)
  // The owner's other calendars are theirs alone: a reader's answer does not tell when they are busy.
  if (place.access !== 'owner') return feed
  const others = await otherBlocks(ports, place.id, start, start + HORIZON_DAYS * DAY)
  return [...feed, ...others].toSorted((a, b) => a.s - b.s)
}
