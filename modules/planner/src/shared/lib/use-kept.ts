import { useState } from 'react'

interface Kept<T> {
  /** The latest non-null value: what a closing dialog still shows */
  value: T | null
  open: boolean
  /** Counts the openings and changes of what is asked, so a form keyed by it starts again */
  generation: number
}

/**
 * Keeps what a dialog was opened with while it closes. The dialog stays mounted and gets `open` false, so its
 * `<dialog>` closes natively and the focus returns to the control that opened it; a dialog removed while open
 * would not. `same` tells a new question from the same one asked again.
 */
export function useKept<T>(value: T | null, same: (a: T, b: T) => boolean): Kept<T> {
  const [kept, setKept] = useState<Kept<T>>({ value, open: value !== null, generation: 0 })
  if (value !== null) {
    if (!kept.open || kept.value === null || !same(kept.value, value)) {
      setKept({ value, open: true, generation: kept.generation + 1 })
    } else if (kept.value !== value) {
      setKept({ ...kept, value })
    }
  } else if (kept.open) {
    setKept({ ...kept, open: false })
  }
  return kept
}
