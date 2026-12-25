import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, mondayOf, parseLocal, ymd, type Plan, type PlanChange } from '@lc/plan-domain'
import { Button, FIELD, INPUT } from '@lc/ui'
import { useState } from 'react'

import { WeekCapacityEditor, capacityText } from '../../../shared/ui'

/** How many weeks ahead the list offers to lower */
const AHEAD = 12

interface Props {
  plan: Plan
  now: number | null
  onApply: ((changes: PlanChange[]) => Promise<void>) | undefined
}

/**
 * Where a lowered week is set and cleared (CAP-week-settings): every week the person lowered from this one on, each
 * with its way back, and the editor for any of the coming weeks.
 */
export function WeeksAtAFraction({ plan, now, onApply }: Props) {
  const first = mondayOf(now ?? parseLocal(plan.meta.generated))
  const [picked, setPicked] = useState<number | null>(null)
  const week = picked ?? first
  const lowered = Object.entries(plan.meta.weekCapacity ?? {}).filter(([monday]) => monday >= ymd(first))
  const weeks = Array.from({ length: AHEAD }, (_, i) => first + i * 7 * DAY)
  return (
    <div className="grid gap-3 text-[0.8125rem]">
      {lowered.length === 0 ? (
        <p className="text-muted">{m.week_cap_none()}</p>
      ) : (
        <ul className="grid gap-1.5">
          {lowered.map(([monday, capacity]) => (
            <li key={monday} className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {m.week_cap_week({ day: fmtDay(parseLocal(`${monday}T00:00`)) })} · {capacityText(capacity)}
              </span>
              {onApply && (
                <Button onClick={() => void onApply([{ type: 'week.capacity', week: monday, capacity: null }])}>
                  {m.week_cap_clear()}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {onApply && (
        <>
          <label className={FIELD}>
            {m.week_cap_pick()}
            <select className={INPUT} value={week} onChange={(e) => setPicked(Number(e.target.value))}>
              {weeks.map((monday) => (
                <option key={monday} value={monday}>
                  {m.week_cap_week({ day: fmtDay(monday) })}
                </option>
              ))}
            </select>
          </label>
          <WeekCapacityEditor key={week} plan={plan} week={week} now={now} onApply={onApply} />
        </>
      )}
    </div>
  )
}
