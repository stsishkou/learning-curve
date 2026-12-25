import { useLayoutEffect, useState } from 'react'

export type HistoryViewName = 'list' | 'line'

const VIEW_KEY = 'learning-curve:history-view'

/** How the History window shows the steps, as a list by week or a line of days, remembered per browser. */
export function useHistoryView(): [HistoryViewName, (next: HistoryViewName) => void] {
  const [view, setView] = useState<HistoryViewName>('list')
  // Before the dialog opens and paints: the window would otherwise show the list for a frame.
  useLayoutEffect(() => {
    try {
      if (localStorage.getItem(VIEW_KEY) === 'line') setView('line')
    } catch {
      // storage unavailable: the list
    }
  }, [])
  const choose = (next: HistoryViewName) => {
    setView(next)
    try {
      if (next === 'line') localStorage.setItem(VIEW_KEY, next)
      else localStorage.removeItem(VIEW_KEY)
    } catch {
      // ignore: the choice then lasts until the page is closed
    }
  }
  return [view, choose]
}
