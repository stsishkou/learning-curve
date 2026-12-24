import type { ConflictOffer } from '@lc/plan-domain/insights'
import { useEffect, useRef, useState } from 'react'

/** The conflicts between a session and an event of the owner's other calendars, as the host works them out. */
export interface ConflictsSource {
  /** The open sessions an outside event sits on, with the places they could go; never one answered Keep */
  load: () => Promise<readonly ConflictOffer[]>
  /** Remembers Keep for the pair of that key, so it is not offered or told again, on any device */
  keep: (key: string) => Promise<void>
}

const NONE: readonly ConflictOffer[] = []

/**
 * The conflicts to offer, read again when `readKey` changes: the host names by it the plan's revision and when the
 * calendars were last read, so a meeting that landed, or a session moved, shows without a reload. A pair answered Keep
 * leaves at once; it comes back only if the host could not keep the answer.
 */
export function useConflicts(source: ConflictsSource | undefined, readKey: string) {
  const [found, setFound] = useState<readonly ConflictOffer[]>(NONE)
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set())
  const [moved, setMoved] = useState<ReadonlySet<string>>(new Set())
  const present = source !== undefined
  // The host passes a new function on every render; only another read is a reason to ask again.
  const held = useRef(source)
  useEffect(() => {
    held.current = source
  })
  useEffect(() => {
    if (!present) {
      setFound(NONE)
      return undefined
    }
    let stale = false
    const read = async () => {
      try {
        const next = (await held.current?.load()) ?? NONE
        if (stale) return
        setFound(next)
        setMoved(new Set())
      } catch {
        // What was offered stays; the sync dialog says why reading failed.
      }
    }
    void read()
    return () => {
      stale = true
    }
  }, [present, readKey])
  const keep = async (key: string) => {
    setKept((was) => new Set([...was, key]))
    try {
      await held.current?.keep(key)
    } catch {
      setKept((was) => new Set([...was].filter((one) => one !== key)))
    }
  }
  /** An offer just accepted leaves at once; the next read confirms it, or brings it back if the move was not stored */
  const hide = (key: string) => setMoved((was) => new Set([...was, key]))
  return { offers: found.filter((offer) => !kept.has(offer.key) && !moved.has(offer.key)), keep, hide }
}
