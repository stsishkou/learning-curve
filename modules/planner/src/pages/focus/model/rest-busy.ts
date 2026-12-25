import { DAY, parseLocal, startOfDay, type BusyBlock, type SessionGroup } from '@lc/plan-domain'

import { placeBusyOf, type BusySource, type OthersSource } from '../../../features/busy-overlay'

/** How many days ahead `nextFreeSlot` looks when not told otherwise */
const SLOT_DAYS = 28

/** The days a session moved off today is looked for in. */
export const laterDays = (now: number) => ({ from: now, to: startOfDay(now) + SLOT_DAYS * DAY + DAY })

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
 * The busy time of the person's own calendar and the busy events of the other calendars between two moments. An own calendar that cannot be read gives no blocks and the reason: the planner books
 * without it then too, and says why. An other calendar that cannot be read adds nothing.
 */
export async function busyBetween(
  source: BusySource | undefined,
  others: OthersSource | undefined,
  { from, to }: { from: number; to: number },
): Promise<{ blocks: BusyBlock[]; error: string }> {
  const theirs = placeBusyOf(undefined, others)
  const [own, other] = await Promise.all([ownBusy(source, from, to), theirs ? theirs(from, to) : []])
  return { blocks: [...own.blocks, ...other], error: own.error }
}

async function ownBusy(
  source: BusySource | undefined,
  from: number,
  to: number,
): Promise<{ blocks: BusyBlock[]; error: string }> {
  if (!source?.host) return { blocks: [], error: '' }
  try {
    return { blocks: await source.load(from, to), error: '' }
  } catch (err) {
    return { blocks: [], error: err instanceof Error ? err.message : String(err) }
  }
}
