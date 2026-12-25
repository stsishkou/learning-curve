import type { RebalanceFreeze } from '@lc/plan-domain/rebalance'
import { useLayoutEffect, useState } from 'react'

/** The near part a re-balance leaves as it is, as the dialog names it */
export type FreezeChoice = RebalanceFreeze | 'none'

/** The choice a re-balance opens with, when it is not the default: `none` or `today` */
export const FREEZE_KEY = 'learning-curve:reschedule-freeze'

/** This week stays unless the person chose otherwise (owner, 22 Dec). */
export const parseFreeze = (raw: string | null): FreezeChoice => (raw === 'none' || raw === 'today' ? raw : 'week')

/**
 * What a re-balance leaves as it is, remembered per browser. `choose` keeps the choice for the next time; `setFreeze`
 * changes it for this re-balance only, as taking an offered option does. `opening` is what this opening asks for
 * instead of the remembered choice.
 */
export function useFreeze(opening?: FreezeChoice): {
  freeze: FreezeChoice
  setFreeze: (value: FreezeChoice) => void
  choose: (value: FreezeChoice) => void
} {
  const [freeze, setFreeze] = useState<FreezeChoice>(opening ?? 'week')
  useLayoutEffect(() => {
    if (opening !== undefined) return
    try {
      setFreeze(parseFreeze(localStorage.getItem(FREEZE_KEY)))
    } catch {
      // storage unavailable: this week stays
    }
  }, [opening])
  const choose = (value: FreezeChoice) => {
    setFreeze(value)
    try {
      if (value === 'week') localStorage.removeItem(FREEZE_KEY)
      else localStorage.setItem(FREEZE_KEY, value)
    } catch {
      // ignore: the choice then lasts until the dialog is closed
    }
  }
  return { freeze, setFreeze, choose }
}
