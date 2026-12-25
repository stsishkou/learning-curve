import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { CalendarSyncSource, CalendarSyncStatus, HeldEdit } from './source'

/** Edits made in the apps are read this often while the planner is open, varied by ±25 % */
const EVERY = 10 * 60_000
/** Coming back to the page reads them again, but not more often than this */
const AT_MOST = 60_000

type Call = (source: CalendarSyncSource) => Promise<CalendarSyncStatus>

/**
 * Keeps every connected calendar account in step while the planner is open: a round when it opens, when the page is
 * shown again and every ten minutes, for each connection whose calendar choice is saved. The plan's own changes are
 * sent by the host as they are saved.
 */
export function useCalendarSync(sources: readonly CalendarSyncSource[]) {
  // What a round returned, kept until the host passes a newer state.
  const [latest, setLatest] = useState<Record<string, { base: CalendarSyncStatus; status: CalendarSyncStatus }>>({})
  const [working, setWorking] = useState<ReadonlySet<string>>(new Set())
  const [errors, setErrors] = useState<Record<string, string>>({})
  const current = useRef(sources)
  useEffect(() => {
    current.current = sources
  })
  const last = useRef(0)

  const statuses = useMemo(
    () =>
      sources.map(({ status }) => {
        const kept = latest[status.connection]
        return kept?.base === status ? kept.status : status
      }),
    [sources, latest],
  )

  const run = useCallback(async (connection: string, call: Call) => {
    const host = current.current.find((source) => source.status.connection === connection)
    if (!host) return
    const flag = (on: boolean) =>
      setWorking((prev) => {
        const next = new Set(prev)
        if (on) next.add(connection)
        else next.delete(connection)
        return next
      })
    flag(true)
    setErrors((prev) => ({ ...prev, [connection]: '' }))
    try {
      const status = await call(host)
      const base = current.current.find((source) => source.status.connection === connection)?.status
      if (base) setLatest((prev) => ({ ...prev, [connection]: { base, status } }))
    } catch (err) {
      setErrors((prev) => ({ ...prev, [connection]: err instanceof Error ? err.message : String(err) }))
      throw err
    } finally {
      flag(false)
    }
  }, [])

  const live = statuses
    .filter((status) => status.writable && status.connectedAt !== null && !status.choosing)
    .map((status) => status.connection)
    .join(' ')
  useEffect(() => {
    if (!live) return undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    const round = () => {
      clearTimeout(timer)
      last.current = Date.now()
      const connected = live.split(' ')
      for (const { status } of current.current) {
        if (connected.includes(status.connection)) void quiet(run(status.connection, (host) => host.sync()))
      }
      timer = setTimeout(round, EVERY * (0.75 + Math.random() * 0.5))
    }
    const wake = () => {
      if (document.visibilityState === 'visible' && Date.now() - last.current > AT_MOST) round()
    }
    round()
    window.addEventListener('focus', wake)
    document.addEventListener('visibilitychange', wake)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus', wake)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [live, run])

  /** Every edit that waits for a decision, in whichever connection it was made */
  const held = useMemo(
    () =>
      statuses.flatMap(({ inbox, connection, provider, account }) =>
        inbox.map((item): HeldEdit => ({ ...item, connection, provider, account })),
      ),
    [statuses],
  )
  /** Sends the chosen held edits to the connection each was made in */
  const decide = (ids: string[], call: (source: CalendarSyncSource, ids: string[]) => Promise<CalendarSyncStatus>) => {
    for (const status of statuses) {
      const mine = status.inbox.filter((item) => ids.includes(item.id)).map((item) => item.id)
      if (mine.length) void quiet(run(status.connection, (host) => call(host, mine)))
    }
  }

  return {
    statuses,
    held,
    /** A round or a decision runs for `connection`; without one, for any */
    working: (connection?: string) => (connection ? working.has(connection) : working.size > 0),
    /** Why the last call to `connection` failed; without one, the first failure of any */
    error: (connection?: string) =>
      connection ? (errors[connection] ?? '') : (Object.values(errors).find(Boolean) ?? ''),
    sync: (connection: string) => void quiet(run(connection, (host) => host.sync())),
    /** Keeps what `connection` receives; rejects with the reason, which `error` also tells */
    saveChoices: (connection: string, choices: Parameters<CalendarSyncSource['saveChoices']>[0]) =>
      run(connection, (host) => host.saveChoices(choices)),
    accept: (ids: string[]) => decide(ids, (host, mine) => host.accept(mine)),
    reject: (ids: string[]) => decide(ids, (host, mine) => host.reject(mine)),
  }
}

/** A call whose failure `error` already tells. */
async function quiet(work: Promise<void>): Promise<void> {
  try {
    await work
  } catch {
    // kept in `errors`
  }
}
