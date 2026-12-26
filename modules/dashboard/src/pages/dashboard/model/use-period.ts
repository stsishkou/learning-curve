import { SPENT_PERIODS, type SpentPeriod } from '@lc/plan-domain/insights'
import { useEffect, useState } from 'react'

const PERIOD_KEY = 'learning-curve:progress-period'

/**
 * The period the hours spent are totalled for, remembered per browser: four weeks until chosen. How far back it is
 * looked at lasts until the page is closed.
 */
export function usePeriod() {
  const [period, setPeriod] = useState<SpentPeriod>('weeks4')
  const [back, setBack] = useState(0)
  useEffect(() => {
    try {
      const kept = localStorage.getItem(PERIOD_KEY)
      const known = SPENT_PERIODS.find((p) => p === kept)
      if (known) setPeriod(known)
    } catch {
      // storage unavailable: four weeks
    }
  }, [])
  const onPeriod = (next: SpentPeriod) => {
    setPeriod(next)
    setBack(0)
    try {
      localStorage.setItem(PERIOD_KEY, next)
    } catch {
      // ignore: the choice then lasts until the page is closed
    }
  }
  return { period, back, onPeriod, onBack: setBack }
}
