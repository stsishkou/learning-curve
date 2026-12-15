import { DAY, type BusyBlock } from '@lc/plan-domain'
import { useEffect, useRef, useState } from 'react'

/** Reads the busy time of the person's calendars a placer goes around, between two Minsk wall-clock moments */
export type PlaceBusy = (from: number, to: number) => Promise<BusyBlock[]>

/** The longest stretch one read asks for: the host answers two months at most. */
const READ_DAYS = 56

const keyOf = (b: BusyBlock) => `${b.s} ${b.e} ${b.allDay ? 'day' : ''} ${b.title}`

/** Each block once: one read for two stretches, or for the screen and for a placer, counts once. */
export function uniqueBlocks(blocks: readonly BusyBlock[]): BusyBlock[] {
  const seen = new Set<string>()
  return blocks.filter((b) => {
    const key = keyOf(b)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/**
 * `readers` read as one, a stretch of any length cut into reads the host takes. A reader that fails adds nothing: the
 * page says why where it draws that calendar.
 */
export function readAll(readers: readonly PlaceBusy[]): PlaceBusy {
  return async (from, to) => {
    const stretches: [number, number][] = []
    for (let s = from; s < to; s += READ_DAYS * DAY) stretches.push([s, Math.min(to, s + READ_DAYS * DAY)])
    const reads = await Promise.allSettled(stretches.flatMap(([s, e]) => readers.map((read) => read(s, e))))
    return uniqueBlocks(reads.flatMap((read) => (read.status === 'fulfilled' ? read.value : []))).toSorted(
      (a, b) => a.s - b.s,
    )
  }
}

/**
 * What a placer goes around in a stretch, read again when the stretch or `readKey` changes. What was read before
 * stays until the new read is in; `reading` says until then that it is not.
 */
export function usePlaceBusy(load: PlaceBusy | undefined, from: number, to: number, readKey = '') {
  const [read, setRead] = useState<{ blocks: BusyBlock[]; stretch: string }>({ blocks: [], stretch: '' })
  const present = load !== undefined && to > from
  const stretch = present ? `${from} ${to}` : ''
  // The host passes a new function on every render; only another stretch or read is a reason to read again.
  const reader = useRef(load)
  useEffect(() => {
    reader.current = load
  })
  useEffect(() => {
    if (!present) {
      setRead({ blocks: [], stretch: '' })
      return undefined
    }
    let stale = false
    const fetchBlocks = async () => {
      const blocks = (await reader.current?.(from, to)) ?? []
      if (!stale) setRead({ blocks, stretch: `${from} ${to}` })
    }
    void fetchBlocks()
    return () => {
      stale = true
    }
  }, [present, from, to, readKey])
  return { blocks: read.blocks, reading: read.stretch !== stretch }
}
