import { parseFocusSnapshot, type FocusSnapshot } from '@lc/plan-domain/focus'
import { NextChip, nextLead } from '@lc/planner'
import { getRouteApi, useMatches, useNavigate } from '@tanstack/react-router'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

import { FOCUS_PRESSED } from './focus-source'

const root = getRouteApi('__root__')

// Asked rather than streamed: a browser keeps six connections to one server, and every open tab would hold one.
const EVERY = 15_000

interface Reading {
  /** null before the first answer */
  snapshot: FocusSnapshot | null
  /** UTC epoch ms; null on the server */
  at: number | null
}

const Latest = createContext<Reading>({ snapshot: null, at: null })

/** The shared stopwatch and today's list, read again as time passes, on a return to the tab and when the plan changes. */
function useReading(): Reading {
  const revision = root.useLoaderData({ select: (data) => data.revision })
  const routeId = useMatches({ select: (matches) => matches.at(-1)?.routeId ?? '' })
  const [snapshot, setSnapshot] = useState<FocusSnapshot | null>(null)
  const [at, setAt] = useState<number | null>(null)
  useEffect(() => {
    const stop = new AbortController()
    const read = async () => {
      setAt(Date.now())
      if (document.visibilityState !== 'visible') return
      try {
        const response = await fetch('/api/focus', { signal: stop.signal })
        if (response.ok) setSnapshot(parseFocusSnapshot(await response.json()))
      } catch {
        // The server may be away for a moment: what was read last stays, and the next reading asks again.
      }
    }
    const onShow = () => void read()
    onShow()
    const timer = window.setInterval(onShow, EVERY)
    document.addEventListener('visibilitychange', onShow)
    window.addEventListener('focus', onShow)
    window.addEventListener(FOCUS_PRESSED, onShow)
    return () => {
      stop.abort()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onShow)
      window.removeEventListener('focus', onShow)
      window.removeEventListener(FOCUS_PRESSED, onShow)
    }
  }, [revision, routeId])
  return { snapshot, at }
}

/**
 * Reads what comes next once for the whole app, for the chip wherever it stands, and leads the tab's title with what
 * is on or close: the one place a tab behind others still says it (NEXT-title).
 */
export function NextUpProvider({ children }: { children: ReactNode }) {
  const reading = useReading()
  const routeId = useMatches({ select: (matches) => matches.at(-1)?.routeId ?? '' })
  // The Focus page leads its own title with the stopwatch.
  const lead = routeId === '/focus' ? null : nextLead(reading.snapshot, reading.at)
  useEffect(() => {
    if (!lead) return undefined
    const base = document.title
    const shown = `${lead} · ${base}`
    document.title = shown
    return () => {
      if (document.title === shown) document.title = base
    }
  }, [lead, routeId])
  return <Latest value={reading}>{children}</Latest>
}

/** The Next chip wired to the app: its session's card on the Plan page, its start on Focus. */
export function NextUp() {
  const navigate = useNavigate()
  const { snapshot, at } = useContext(Latest)
  return (
    <NextChip
      snapshot={snapshot}
      at={at}
      onOpen={(uid, timed) =>
        void (timed
          ? navigate({ to: '/focus' })
          : navigate({ to: '/', search: (prev) => ({ ...prev, event: uid }), resetScroll: false }))
      }
      onStart={
        snapshot?.canCommand
          ? (uid) => void navigate({ to: '/focus', search: { session: uid, start: true } })
          : undefined
      }
    />
  )
}
