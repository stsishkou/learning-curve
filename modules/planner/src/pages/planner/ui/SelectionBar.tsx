import { m } from '@lc/i18n/messages'
import { Button, Hint, X } from '@lc/ui'

interface Props {
  count: number
  /** Moves the whole selection by this many days */
  onShift: (days: number) => void
  onClear: () => void
}

/** One row that never wraps and is no taller than a calendar chip: it takes the place of the calendars line. */
export function SelectionBar({ count, onShift, onClear }: Props) {
  return (
    <div role="group" aria-label={m.bulk_actions()} className="flex items-center gap-1.5 whitespace-nowrap">
      <b className="mr-1 flex-none text-[13px] font-semibold tabular-nums">{m.list_selected({ count })}</b>
      <Button className={BAR} onClick={() => onShift(-1)}>
        {m.bulk_day_back()}
      </Button>
      <Button className={BAR} onClick={() => onShift(1)}>
        {m.bulk_day_forward()}
      </Button>
      <Button className={BAR} onClick={() => onShift(7)}>
        {m.bulk_week_forward()}
      </Button>
      <span className="flex-none text-[12.5px] text-muted max-lg:hidden">{m.select_how()}</span>
      <Hint title={m.select_help_title()} text={m.select_help()} />
      <Button className={BAR} aria-label={m.bulk_clear()} data-tip={m.bulk_clear()} onClick={onClear}>
        <X size={14} aria-hidden />
      </Button>
    </div>
  )
}

// The padding and the size of the calendar chips it stands in for: the line keeps its height, and the calendar stays.
const BAR = 'flex flex-none items-center gap-1.5 px-2.5 py-[5px] text-[13px]'
