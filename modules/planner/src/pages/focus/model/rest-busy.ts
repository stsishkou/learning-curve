import { DAY, parseLocal, startOfDay, type BusyBlock, type SessionGroup } from '@lc/plan-domain'

import type { BusySource } from '../../../features/busy-overlay'

/** How many days ahead `nextFreeSlot` looks when not told otherwise */
const SLOT_DAYS = 28

/**
 * The stretch `bookRest` looks for a slot in, Minsk wall-clock ms: from the later of `now` and the end of the
 * group's latest sitting, to the end of the days it tries.
 */
export function restWindow(group: SessionGroup, now: number): { from: number; to: number } {
  const latest = group.sittings.at(-1)
  const from = Math.max(now, latest ? parseLocal(latest.end) : now)
  return { from, to: startOfDay(from) + SLOT_DAYS * DAY }
}

/**
 * The busy time of the person's own calendar over the stretch the rest of `group` is looked for in. A calendar that
 * cannot be read gives no blocks and the reason: the planner books without it then too, and says why.
 */
export async function busyForRest(
  source: BusySource | undefined,
  group: SessionGroup,
  now: number,
): Promise<{ blocks: BusyBlock[]; error: string }> {
  if (!source?.host) return { blocks: [], error: '' }
  const { from, to } = restWindow(group, now)
  try {
    return { blocks: await source.load(from, to), error: '' }
  } catch (err) {
    return { blocks: [], error: err instanceof Error ? err.message : String(err) }
  }
}
