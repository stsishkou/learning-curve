import { m } from '@lc/i18n/messages'
import type { AwaySwitches } from '@lc/plan-domain'
import { FIELD } from '@lc/ui'

interface Props {
  value: AwaySwitches
  disabled?: boolean | undefined
  onChange: (next: AwaySwitches) => void
}

const CHECK = 'flex items-center gap-2 text-[13.5px] text-ink max-md:min-h-11'

/** The two switches of one item of time away: whether it counts as a day off and whether study may happen there. */
export function AwaySwitchFields({ value, disabled, onChange }: Props) {
  return (
    <fieldset className={FIELD} data-away-switches>
      <legend>{m.away_switches()}</legend>
      <label className={CHECK}>
        <input
          type="checkbox"
          checked={value.dayOff}
          disabled={disabled}
          onChange={(e) => onChange({ ...value, dayOff: e.target.checked })}
        />
        {m.away_day_off()}
      </label>
      <label className={CHECK}>
        <input
          type="checkbox"
          checked={value.study}
          disabled={disabled}
          onChange={(e) => onChange({ ...value, study: e.target.checked })}
        />
        {m.away_study()}
      </label>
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
