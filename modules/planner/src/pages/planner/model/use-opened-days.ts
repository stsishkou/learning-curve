import { ymd, type HistoryView, type Plan } from '@lc/plan-domain'
import { useEffect, useRef, useState } from 'react'

import { offerStands, openedOffer, type OpenedOffer } from '../../../features/reschedule'

const topOf = (history: HistoryView, cursor = history.cursor) => history.steps[cursor - 1]?.at ?? ''

/**
 * The days the last stored change opened for study, offered to a re-balance until one is stored, the days are kept
 * off again, the step is undone or the person lets the offer go. `plan` is the stored plan, never a shown change;
 * while `on` is false nothing is offered.
 */
export function useOpenedDays(plan: Plan, history: HistoryView, today: number | null, on: boolean) {
  const [offer, setOffer] = useState<OpenedOffer | null>(null)
  const seen = useRef({ plan, cursor: history.cursor, top: topOf(history) })

  useEffect(() => {
    const prev = seen.current
    const top = topOf(history)
    if (history.cursor === prev.cursor && top === prev.top) return
    seen.current = { plan, cursor: history.cursor, top }
    const step = history.steps[history.cursor - 1]
    // A step back, or another plan: what was offered belongs to a step that no longer stands.
    const onward = history.cursor > prev.cursor && topOf(history, prev.cursor) === prev.top
    if (!on || today === null || !step || !onward) {
      setOffer(null)
      return
    }
    const opened = openedOffer(prev.plan, plan, ymd(today), step.at)
    setOffer((standing) => opened ?? (standing && offerStands(standing, plan, step.change) ? standing : null))
  }, [plan, history, today, on])

  return { offer, dismiss: () => setOffer(null) }
}
