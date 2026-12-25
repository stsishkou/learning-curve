import { m } from '@lc/i18n/messages'
import type { AwaySwitches } from '@lc/plan-domain'
import { FIELD } from '@lc/ui'
import { useId } from 'react'

interface Props {
  value: AwaySwitches
  disabled?: boolean | undefined
  onChange: (next: AwaySwitches) => void
}

const CHECK = 'flex items-center gap-2 text-[0.84375rem] text-ink max-md:min-h-11'
const HINT = 'pl-[1.6rem] text-[0.78125rem] text-muted'

/**
 * The two switches of one item of time away: whether it counts as a day off and whether study may happen there, each
 * with what it does to the plan.
 */
export function AwaySwitchFields({ value, disabled, onChange }: Props) {
  const ids = useId()
  return (
    <fieldset className={FIELD} data-away-switches>
      <legend>{m.away_switches()}</legend>
      <label className={CHECK}>
        <input
          type="checkbox"
          checked={value.dayOff}
          disabled={disabled}
          aria-describedby={`${ids}-day-off`}
          onChange={(e) => onChange({ ...value, dayOff: e.target.checked })}
        />
        {m.away_day_off()}
      </label>
      <p id={`${ids}-day-off`} className={HINT}>
        {m.away_day_off_hint()}
      </p>
      <label className={CHECK}>
        <input
          type="checkbox"
          checked={value.study}
          disabled={disabled}
          aria-describedby={`${ids}-study`}
          onChange={(e) => onChange({ ...value, study: e.target.checked })}
        />
        {m.away_study()}
      </label>
      <p id={`${ids}-study`} className={HINT}>
        {m.away_study_hint()}
      </p>
    </fieldset>
  )
}

/** Of `next`, what differs from the kind's switches: the item's own, the rest left to its kind. */
export function ownSwitches(next: AwaySwitches, kind: AwaySwitches): { dayOff?: boolean; study?: boolean } {
  return {
    ...(next.dayOff === kind.dayOff ? {} : { dayOff: next.dayOff }),
    ...(next.study === kind.study ? {} : { study: next.study }),
  }
}
