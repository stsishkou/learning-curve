import { useEffect, useState } from 'react'

const SEEN_KEY = 'learning-curve:week-results-seen'
/** A season of Mondays: an older week is never offered again anyway */
const KEEP = 12

/** The weeks whose result was closed, by Monday `YYYY-MM-DD`, remembered per browser. */
export function useSeenWeeks() {
  const [seen, setSeen] = useState<readonly string[]>([])
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]')
      if (Array.isArray(saved)) setSeen(saved.filter((week) => typeof week === 'string'))
    } catch {
      // storage unavailable: no week was seen
    }
  }, [])
  const markSeen = (week: string) => {
    const next = [...seen.filter((other) => other !== week), week].slice(-KEEP)
    setSeen(next)
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(next))
    } catch {
      // ignore: the result then stays away until the page is closed
    }
  }
  return { seen, markSeen }
}
