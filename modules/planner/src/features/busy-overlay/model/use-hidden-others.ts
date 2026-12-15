import { useCallback, useEffect, useState } from 'react'

const KEY = 'lc-hidden-others'

/**
 * The other calendars hidden from the grids, by key, kept in this browser as the plan calendars' are. A hidden one
 * still takes its time.
 */
export function useHiddenOthers() {
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set())
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
      if (Array.isArray(saved)) setHidden(new Set(saved.filter((key) => typeof key === 'string')))
    } catch {
      // storage unavailable: every other calendar is shown
    }
  }, [])
  const toggle = useCallback((key: string) => {
    setHidden((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      try {
        localStorage.setItem(KEY, JSON.stringify([...next]))
      } catch {
        // kept for this page only
      }
      return next
    })
  }, [])
  const showAll = useCallback(() => {
    setHidden(new Set())
    try {
      localStorage.removeItem(KEY)
    } catch {
      // kept for this page only
    }
  }, [])
  return { hidden, toggle, showAll }
}
