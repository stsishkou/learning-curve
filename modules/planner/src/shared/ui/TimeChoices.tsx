import { fmtDuration } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'

const MINUTE = 60_000
/** The quick choices around the plan, in minutes from it */
const OFFSETS = [-15, 0, 15, 30, 60]
const LEAST = 15
const MOST = 12 * 60
// A 44 px target where the pointer is coarse, as on a phone or a tablet.
const CHIP =
  'rounded-full border border-line bg-surface px-2.5 py-1 text-[0.78125rem] tabular-nums hover:bg-surface-2 disabled:opacity-40 aria-pressed:border-focus aria-pressed:bg-surface-2 pointer-coarse:min-h-11 pointer-coarse:px-3.5'

interface Props {
  /** The session's planned minutes: the choices sit around them */
  planned: number
  /** The minutes chosen, shown pressed; undefined while none is */
  chosen?: number | undefined
  disabled?: boolean
  onChoose: (minutes: number) => void
  /** Present where no time is a choice too: the chosen time pressed again is taken back */
  onClear?: (() => void) | undefined
}

function labelOf(offset: number) {
  const time = fmtDuration(Math.abs(offset) * MINUTE)
  if (offset === 0) return { text: m.spent_as_planned(), name: m.spent_as_planned() }
  return offset > 0
    ? { text: `+${time}`, name: m.spent_over_plan({ time }) }
    : { text: `−${time}`, name: m.spent_under_plan({ time }) }
}

/** One-click times for a finished session, around its plan: 15 minutes less, as planned, and up to an hour more. */
export function TimeChoices({ planned, chosen, disabled = false, onChoose, onClear }: Props) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {OFFSETS.filter((offset) => planned + offset >= LEAST && planned + offset <= MOST).map((offset) => {
        const { text, name } = labelOf(offset)
        const pressed = chosen === planned + offset
        return (
          <button
            key={offset}
            type="button"
            className={CHIP}
            aria-label={name}
            aria-pressed={chosen === undefined && !onClear ? undefined : pressed}
            disabled={disabled}
            onClick={() => (pressed && onClear ? onClear() : onChoose(planned + offset))}
          >
            {text}
          </button>
        )
      })}
    </div>
  )
}
