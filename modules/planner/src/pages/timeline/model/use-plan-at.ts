import type { Plan } from '@lc/plan-domain'
import { useCallback, useEffect, useRef, useState } from 'react'

interface PlanAt {
  /** The plan at the latest point asked that has come; null until the first has */
  plan: Plan | null
  /** The point `plan` stands at */
  at: number | null
  error: string
}

/**
 * The plan at a point of the history, worked out where the plan is kept and asked once per point: a point already
 * seen is not asked again, and the one after it is fetched in the background so that a play does not wait on it.
 * Reading a point stores nothing.
 */
export function usePlanAt(planAt: (point: number) => Promise<Plan>, point: number, last: number): PlanAt {
  const seen = useRef(new Map<number, Promise<Plan>>())
  const [shown, setShown] = useState<PlanAt>({ plan: null, at: null, error: '' })

  const get = useCallback(
    async (at: number): Promise<Plan> => {
      const known = seen.current.get(at)
      if (known) return known
      const asked = planAt(at)
      seen.current.set(at, asked)
      try {
        return await asked
      } catch (err) {
        // A refusal is asked again by the next look at the point.
        seen.current.delete(at)
        throw err
      }
    },
    [planAt],
  )

  const readAhead = useCallback(
    async (at: number) => {
      try {
        await get(at)
      } catch {
        // Shown when the point is reached.
      }
    },
    [get],
  )

  useEffect(() => {
    let live = true
    async function show() {
      try {
        const plan = await get(point)
        if (!live) return
        setShown({ plan, at: point, error: '' })
        // The next point is read ahead so that a play does not wait on it; a refusal is shown when it is reached.
        if (point < last) void readAhead(point + 1)
      } catch (err) {
        if (live) setShown((now) => ({ ...now, error: err instanceof Error ? err.message : String(err) }))
      }
    }
    void show()
    return () => {
      live = false
    }
  }, [get, readAhead, point, last])

  return shown
}
