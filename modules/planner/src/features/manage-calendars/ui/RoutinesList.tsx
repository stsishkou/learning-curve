import { m } from '@lc/i18n/messages'
import { markRoutine, routinesWeek, type Occurrence, type Plan, type PlanChange } from '@lc/plan-domain'
import { Check } from '@lc/ui'
import { useState } from 'react'

interface Props {
  plan: Plan
  /** Monday of the week, wall-clock ms */
  week: number
  /** Present where the plan can be changed: stores the changes, rejecting with the reason */
  onChange?: ((changes: PlanChange[]) => Promise<void>) | undefined
}

/**
 * The routines of the week with a plain count each, «3 of 4 this week», and a way to mark the next one done. No streak,
 * no red, nothing for the one not done (RTN-count).
 */
export function RoutinesList({ plan, week, onChange }: Props) {
  const [busy, setBusy] = useState(false)
  const routines = routinesWeek(plan, week)
  async function mark(next: Occurrence | null) {
    if (!onChange || !next) return
    setBusy(true)
    try {
      await onChange([markRoutine(next, true)])
    } finally {
      setBusy(false)
    }
  }
  if (!routines.length) return null
  return (
    <div className="mt-4 border-t border-line-soft pt-3.5" data-routines>
      <h4 className="mb-1.5 text-[0.75rem] font-semibold text-muted">{m.routines_heading()}</h4>
      <ul className="grid gap-1.5 text-[0.8125rem]">
        {routines.map((routine) => (
          <li key={routine.uid} className="flex items-center justify-between gap-2">
            <span className="min-w-0 truncate">{routine.title}</span>
            <span className="flex flex-none items-center gap-2">
              <em className="whitespace-nowrap text-muted not-italic tabular-nums">
                {m.routine_week({ done: routine.done, planned: routine.planned })}
              </em>
              {onChange && routine.next && (
                <button
                  type="button"
                  className="hit grid place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-ink disabled:opacity-50"
                  aria-label={m.routine_mark({ name: routine.title })}
                  disabled={busy}
                  onClick={() => void mark(routine.next)}
                >
                  <Check size={15} aria-hidden />
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
