import { m } from '@lc/i18n/messages'
import { useId } from 'react'

interface Props {
  checked: boolean
  disabled?: boolean | undefined
  onChange: (counts: boolean) => void
}

/** The one switch of a routine: whether its hours are part of the week's planned hours (RTN-counts). */
export function RoutineCounts({ checked, disabled, onChange }: Props) {
  const id = useId()
  return (
    <div className="grid gap-1" data-routine-counts>
      <label className="flex items-center gap-2 text-[0.84375rem] text-ink max-md:min-h-11">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-describedby={id}
          onChange={(e) => onChange(e.target.checked)}
        />
        {m.routine_counts()}
      </label>
      <p id={id} className="pl-[1.6rem] text-[0.78125rem] text-muted">
        {m.routine_counts_hint()}
      </p>
    </div>
  )
}
