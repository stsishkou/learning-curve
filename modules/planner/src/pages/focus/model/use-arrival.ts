import { sittingAt, type ContinueOffer, type Plan } from '@lc/plan-domain'
import { useEffect, useState } from 'react'

/**
 * Hands the sitting a stored `ContinueOffer` stands for to `take`: a moved one at once, an added one once the plan
 * read again holds it. Call the returned function only after the offer's change is stored.
 */
export function useArrival(plan: Plan, take: (uid: string) => void) {
  // The store names a sitting it adds: its uid is known once the plan holds it.
  const [arriving, setArriving] = useState<{ key: string; start: string } | null>(null)

  useEffect(() => {
    const sitting = arriving && sittingAt(plan, arriving.key, arriving.start)
    if (!sitting) return
    setArriving(null)
    take(sitting.uid)
  }, [arriving, plan, take])

  return (key: string, offer: ContinueOffer) => {
    if (offer.uid) take(offer.uid)
    else setArriving({ key, start: offer.start })
  }
}
