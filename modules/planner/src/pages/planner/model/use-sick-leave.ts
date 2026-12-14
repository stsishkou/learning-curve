import { endedSickLeave, extendedThrough, ymd, type DayEntry, type Plan, type PlanChange } from '@lc/plan-domain'
import { useEffect, useState } from 'react'

const BACK_KEY = 'learning-curve:sick-back'

/**
 * The sick leave that ended yesterday, until the person answers whether it goes on. "Still sick" adds today to it;
 * `onApply` asks what happens to today's open sessions before it stores the day. "Back" is remembered in this browser
 * for the day, so a reload does not ask again.
 */
export function useSickLeave(
  plan: Plan,
  today: number | null,
  onApply: ((changes: PlanChange[]) => Promise<void>) | undefined,
) {
  const day = today === null ? null : ymd(today)
  const [back, setBack] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    try {
      setBack(localStorage.getItem(BACK_KEY))
    } catch {
      // storage unavailable: the answer then lasts until the page is closed
    }
  }, [])

  const ended = day === null || !onApply ? null : endedSickLeave(plan, day)
  const answer = ended && day ? `${ended.id}:${day}` : null
  const entry: DayEntry | null = answer === back ? null : ended

  async function still() {
    if (!entry || !day || !onApply) return
    setBusy(true)
    setError(null)
    try {
      await onApply([{ type: 'day.save', entry: extendedThrough(entry, day).entry }])
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  function well() {
    setBack(answer)
    try {
      if (answer) localStorage.setItem(BACK_KEY, answer)
    } catch {
      // ignore: the answer then lasts until the page is closed
    }
  }

  return { entry, busy, error, still: () => void still(), back: well }
}
