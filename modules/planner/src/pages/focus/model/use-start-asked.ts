import { useEffect, useRef } from 'react'

interface Handlers {
  /** Starts the stopwatch on the session asked for */
  start: (uid: string) => void
  /** The stopwatch holds time for `timed`, another session: starting would drop it */
  held: (timed: string) => void
  /** Called after either, and when the session asked for is not open: the host drops the ask */
  done: () => void
}

/**
 * Acts once on the host's ask to start the stopwatch on `uid` as the page opens, as soon as the stored stopwatch is
 * read. `asked` is false while there is no ask; `timed` is what the stopwatch holds time for.
 */
export function useStartAsked(
  asked: boolean,
  uid: string | null,
  stopwatch: { ready: boolean; timed: string | null },
  on: Handlers,
) {
  // `on` is new on every render, so this runs again until the host has dropped the ask: only its first run acts.
  const acted = useRef(false)
  const { ready, timed } = stopwatch
  useEffect(() => {
    if (!asked) {
      acted.current = false
      return
    }
    if (acted.current || !ready) return
    acted.current = true
    if (uid !== null && (timed === null || timed === uid)) on.start(uid)
    else if (uid !== null && timed !== null) on.held(timed)
    on.done()
  }, [asked, uid, ready, timed, on])
}
