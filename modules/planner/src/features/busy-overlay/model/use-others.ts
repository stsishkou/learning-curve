import type { OtherCalendar, OtherEvent } from '@lc/plan-domain/sync'
import { useEffect, useRef, useState } from 'react'

/** The account calendars shown beside the plan, and their events in a stretch. */
export interface OtherCalendars {
  calendars: OtherCalendar[]
  events: OtherEvent[]
}

/** The account calendars the host shows beside the plan. Absent where the plan is read-only. */
export interface OthersSource {
  /** The shown calendars and their events between two Minsk wall-clock moments */
  load: (from: number, to: number) => Promise<OtherCalendars>
}

const NONE: OtherCalendars = { calendars: [], events: [] }

/**
 * The other calendars for the stretch on screen, read again when the stretch changes or `readKey` does: the host
 * names by it when the calendars were last read, so a read the server made shows without a reload.
 */
export function useOthers(source: OthersSource | undefined, from: number, to: number, readKey: string) {
  const [shown, setShown] = useState<OtherCalendars>(NONE)
  const present = source !== undefined
  // The host passes a new function on every render; only another stretch or read is a reason to read again.
  const load = useRef(source?.load)
  useEffect(() => {
    load.current = source?.load
  })
  useEffect(() => {
    if (!present) {
      setShown(NONE)
      return undefined
    }
    let stale = false
    const read = async () => {
      try {
        const found = (await load.current?.(from, to)) ?? NONE
        if (!stale) setShown(found)
      } catch {
        // What was read before stays drawn and still takes its time; the sync dialog says why reading failed.
      }
    }
    void read()
    return () => {
      stale = true
    }
  }, [present, from, to, readKey])
  return shown
}
