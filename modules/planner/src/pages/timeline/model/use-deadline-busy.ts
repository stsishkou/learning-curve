import { DAY, deadlineOf, parseLocal, startOfDay, type BusyBlock, type Plan } from '@lc/plan-domain'
import { useEffect, useEffectEvent, useState } from 'react'

import { placeBusyOf, type BusySource, type OthersSource } from '../../../features/busy-overlay'

/** The longest stretch one read of the person's calendars covers */
const MOST = 60 * DAY
const NONE: BusyBlock[] = []

/**
 * The person's own busy time from today to the last deadline, for the room left before each. A calendar that cannot
 * be read counts as free, as the placers take it. `read` is the same source for a placer of its own.
 */
export function useDeadlineBusy(
  plan: Plan,
  now: number | null,
  own: BusySource | undefined,
  others: OthersSource | undefined,
) {
  const [blocks, setBlocks] = useState<BusyBlock[]>(NONE)
  const read = placeBusyOf(own, others)
  const from = now === null ? null : startOfDay(now)
  const last = Math.max(
    0,
    ...plan.calendars.flatMap((c) => {
      const day = deadlineOf(plan, c.id)
      return day === null ? [] : [parseLocal(`${day}T00:00`)]
    }),
  )
  const load = useEffectEvent(async (start: number, end: number, stopped: () => boolean) => {
    if (!read) return
    try {
      const found = await read(start, end)
      if (!stopped()) setBlocks(found)
    } catch {
      if (!stopped()) setBlocks(NONE)
    }
  })
  useEffect(() => {
    if (from === null || last <= from) return undefined
    let gone = false
    void load(from, Math.min(last, from + MOST), () => gone)
    return () => {
      gone = true
    }
  }, [from, last])
  return { blocks, read }
}
