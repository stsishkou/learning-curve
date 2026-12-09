import { awayElsewhere, PERSONAL_CALENDAR, type Plan, type PlanChange, type PlanEvent } from '@lc/plan-domain'
import { useEffect, useMemo, useState } from 'react'

const KEPT_KEY = 'learning-curve:away-elsewhere-kept'

/**
 * Time away kept in a course's calendar, until the person moves it to «Личное» or keeps it where it is. "Keep" is
 * remembered in this browser for these events, so the same ones are not offered again; a new one is.
 */
export function useAwayElsewhere(plan: Plan, onApply: ((changes: PlanChange[]) => Promise<void>) | undefined) {
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(KEPT_KEY) ?? '[]')
      if (Array.isArray(saved)) setKept(new Set(saved.filter((uid) => typeof uid === 'string')))
    } catch {
      // storage unavailable: the answer then lasts until the page is closed
    }
  }, [])

  const events: PlanEvent[] = useMemo(
    () => (onApply ? awayElsewhere(plan).filter((e) => !kept.has(e.uid)) : []),
    [plan, kept, onApply],
  )

  async function move() {
    if (!onApply || !events.length) return
    setBusy(true)
    setError(null)
    try {
      await onApply(events.map((e) => ({ type: 'event.patch', uid: e.uid, patch: { calendar: PERSONAL_CALENDAR } })))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  function keep() {
    const all = new Set([...kept, ...events.map((e) => e.uid)])
    setKept(all)
    try {
      localStorage.setItem(KEPT_KEY, JSON.stringify([...all]))
    } catch {
      // ignore: the answer then lasts until the page is closed
    }
  }

  return { events, busy, error, move: () => void move(), keep }
}
