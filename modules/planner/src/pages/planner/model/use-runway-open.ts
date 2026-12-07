import { useEffect, useState } from 'react'

/** `full` while the runway is opened to its card; absent while it is the line */
export const RUNWAY_KEY = 'learning-curve:runway'

/** Whether the stored word opens the runway; anything else keeps the line. */
export const parseRunwayOpen = (raw: string | null): boolean => raw === 'full'

/**
 * Whether the runway shows as its card or as one line, remembered per browser. The line until the stored choice is
 * read after mount: the server has no storage, and the first render in the browser has to match its HTML.
 */
export function useRunwayOpen() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    try {
      setOpen(parseRunwayOpen(localStorage.getItem(RUNWAY_KEY)))
    } catch {
      // storage unavailable: the line
    }
  }, [])
  const toggle = () => {
    const next = !open
    setOpen(next)
    try {
      if (next) localStorage.setItem(RUNWAY_KEY, 'full')
      else localStorage.removeItem(RUNWAY_KEY)
    } catch {
      // ignore: the choice then lasts until the page is closed
    }
  }
  return { open, toggle }
}
