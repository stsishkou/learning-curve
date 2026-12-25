import { m } from '@lc/i18n/messages'
import { Button, Hint, X } from '@lc/ui'

interface Props {
  count: number
  /** Moves the whole selection by this many days */
  onShift: (days: number) => void
  onClear: () => void
}

/**
 * One row that never wraps and is no taller than a calendar chip: it lies over the calendars line, which keeps its
 * height.
 */
export function SelectionBar({ count, onShift, onClear }: Props) {
  return (
    <div role="group" aria-label={m.bulk_actions()} className="flex items-center gap-1.5 whitespace-nowrap">
      <b className="mr-1 flex-none text-[0.8125rem] font-semibold tabular-nums">{m.list_selected({ count })}</b>
      <Button className={BAR} onClick={() => onShift(-1)}>
        {m.bulk_day_back()}
      </Button>
      <Button className={BAR} onClick={() => onShift(1)}>
        {m.bulk_day_forward()}
      </Button>
      <Button className={BAR} onClick={() => onShift(7)}>
        {m.bulk_week_forward()}
      </Button>
      <span className="flex-none text-[0.78125rem] text-muted max-lg:hidden">{m.select_how()}</span>
      <Hint title={m.select_help_title()} text={m.select_help()} />
      <Button className={BAR} aria-label={m.bulk_clear()} data-tip={m.bulk_clear()} onClick={onClear}>
        <X size={14} aria-hidden />
      </Button>
    </div>
  )
}

const BAR = 'flex flex-none items-center gap-1.5 px-2.5 py-[5px] text-[0.8125rem]'
