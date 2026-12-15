import { isSystemCalendar } from '@lc/plan-domain'
import { useCallback, useEffect, useState } from 'react'

const HIDDEN_KEY = 'learning-curve:hidden-calendars'

/** The ids a filter may switch off: «Личное» is the layer of time away, drawn whatever is shown. */
const switchable = (ids: Iterable<string>) => [...ids].filter((id) => !isSystemCalendar(id))

/** Keeps what the filter shows for the next visit: a reload brings back the screen as it was left. */
function remember(hidden: ReadonlySet<string>) {
  try {
    if (hidden.size) localStorage.setItem(HIDDEN_KEY, JSON.stringify([...hidden]))
    else localStorage.removeItem(HIDDEN_KEY)
  } catch {
    // storage unavailable: the filter lasts as long as the page
  }
}

/** Calendars switched off in the filter, remembered per browser, whichever way they were switched off. */
export function useHiddenCalendars() {
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set())
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? '[]')
      if (Array.isArray(saved) && saved.length) {
        setHidden(new Set(switchable(saved.filter((id) => typeof id === 'string'))))
      }
    } catch {
      // storage unavailable: start with everything visible
    }
  }, [])
  const toggle = useCallback((id: string) => {
    if (isSystemCalendar(id)) return
    setHidden((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      remember(next)
      return next
    })
  }, [])
  const reset = useCallback(() => setHidden(new Set()), [])
  const showAll = useCallback(() => {
    setHidden(new Set())
    remember(new Set())
  }, [])
  /** Leaves only `ids` visible; when they already are the only ones, shows everything. */
  const solo = useCallback((ids: readonly string[], all: readonly string[]) => {
    setHidden((prev) => {
      const others = switchable(all.filter((other) => !ids.includes(other)))
      const alreadySolo = ids.every((id) => !prev.has(id)) && others.every((other) => prev.has(other))
      const next = new Set(alreadySolo ? [] : others)
      remember(next)
      return next
    })
  }, [])
  /** Leaves only `ids` visible, whatever was visible before. */
  const showOnly = useCallback((ids: readonly string[], all: readonly string[]) => {
    const next = new Set(switchable(all.filter((other) => !ids.includes(other))))
    setHidden(next)
    remember(next)
  }, [])
  return { hidden, toggle, solo, showOnly, showAll, reset }
}
