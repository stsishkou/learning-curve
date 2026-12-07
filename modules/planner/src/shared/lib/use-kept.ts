import { useEffect, useState } from 'react'

interface Kept<T> {
  /** The latest non-null value: what a closing dialog still shows; null again once it has faded out */
  value: T | null
  open: boolean
  /** Counts the openings and changes of what is asked, so a form keyed by it starts again */
  generation: number
}

/** Outlasts the 150 ms fade of a closing `.lc-layer` (theme.css), so the dialog fades out with what it showed. */
const FADE_MS = 250

/**
 * Keeps what a dialog was opened with while it closes. The dialog stays mounted and gets `open` false, so its
 * `<dialog>` closes natively and the focus returns to the control that opened it; a dialog removed while open
 * would not. Once it has faded out the value is let go, so a closed form stops working things out on every change
 * of the plan. `same` tells a new question from the same one asked again.
 */
export function useKept<T>(value: T | null, same: (a: T, b: T) => boolean): Kept<T> {
  const [kept, setKept] = useState<Kept<T>>({ value, open: value !== null, generation: 0 })
  // State changes only on an opening, a new question or a closing, never because the caller built an equal value
  // again: a render-phase update that depended on identity would loop.
  if (value !== null) {
    if (!kept.open || kept.value === null || !same(kept.value, value)) {
      setKept({ value, open: true, generation: kept.generation + 1 })
    }
  } else if (kept.open) {
    setKept({ ...kept, open: false })
  }
  const closing = !kept.open && kept.value !== null
  useEffect(() => {
    if (!closing) return undefined
    const timer = setTimeout(() => setKept((now) => (now.open ? now : { ...now, value: null })), FADE_MS)
    return () => clearTimeout(timer)
  }, [closing])
  return { ...kept, value: value ?? kept.value }
}
