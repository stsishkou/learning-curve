import { blocksOf } from '@lc/plan-domain/sync'

import { readAll, type PlaceBusy } from '../../../shared/lib'
import type { BusySource } from './use-busy'
import type { OthersSource } from './use-others'

/**
 * What the page's placers go around, read for a stretch of their own: the busy time of the person's own calendar and
 * the busy events of the other calendars, hidden ones included. Absent when neither is there.
 */
export function placeBusyOf(own: BusySource | undefined, others: OthersSource | undefined): PlaceBusy | undefined {
  const theirs: PlaceBusy | undefined =
    others &&
    (async (from, to) => {
      const { events } = await others.load(from, to)
      return blocksOf(events, true)
    })
  const readers = [...(own?.host ? [own.load] : []), ...(theirs ? [theirs] : [])]
  return readers.length ? readAll(readers) : undefined
}
