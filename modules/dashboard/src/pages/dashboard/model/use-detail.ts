import { useEffect, useState } from 'react'

const DETAIL_KEY = 'learning-curve:progress-detail'

/**
 * Whether the charts under Подробно are open, remembered per browser: closed until opened. A link to a card
 * (`#forecast`) opens them, as the card could not be seen otherwise.
 */
export function useDetail() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    try {
      if (localStorage.getItem(DETAIL_KEY) === '1' || location.hash.length > 1) setOpen(true)
    } catch {
      // storage unavailable: closed
    }
  }, [])
  const choose = (next: boolean) => {
    setOpen(next)
    try {
      if (next) localStorage.setItem(DETAIL_KEY, '1')
      else localStorage.removeItem(DETAIL_KEY)
    } catch {
      // ignore: the choice then lasts until the page is closed
    }
  }
  return [open, choose] as const
}
