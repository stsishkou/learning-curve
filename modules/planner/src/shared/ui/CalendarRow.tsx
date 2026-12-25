import { Check } from '@lc/ui'
import type { ChangeEvent, CSSProperties, MouseEvent, ReactNode } from 'react'

interface Props {
  name: string
  /**
   * Sets the calendar's colour on the row with `calendarColor()`, another app's calendar's too: the colour the theme
   * derives from it keeps the box and its tick apart from the surface, however light the app's colour is
   */
  style: CSSProperties
  shown: boolean
  onToggle: () => void
  /** Alt + click on the row: leaves this calendar the only one shown */
  onSolo?: (() => void) | undefined
  /** A quieter line under the name, such as where the calendar comes from */
  detail?: string | undefined
  /** At the row's end: in sight under the pointer, with the focus, and always on a touch screen */
  action?: ReactNode
}

/**
 * One calendar in a list of switches: a checkbox in its colour and its whole name, which wraps rather than being cut.
 * The checkbox is the row's label, so the whole row switches it.
 */
export function CalendarRow({ name, style, shown, onToggle, onSolo, detail, action }: Props) {
  function click(e: MouseEvent<HTMLLabelElement>) {
    if (!e.altKey || !onSolo) return
    e.preventDefault()
    onSolo()
  }

  // A click on the box itself reaches the label too, which leaves the calendar alone: it must not switch it as well.
  function change(e: ChangeEvent<HTMLInputElement>) {
    if (onSolo && e.nativeEvent instanceof MouseEvent && e.nativeEvent.altKey) return
    onToggle()
  }

  return (
    <li
      className="group/row flex items-start gap-1 rounded-lg focus-within:bg-surface-2 hover:bg-surface-2"
      style={style}
    >
      {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- Alt + click is a shortcut; «Только» does the same from the keyboard */}
      <label
        className="flex min-h-9 min-w-0 flex-1 cursor-pointer items-start gap-2.5 py-2 pr-1 pl-2 text-[0.8125rem]/[1.35] pointer-coarse:min-h-11 pointer-coarse:py-3"
        onClick={click}
      >
        <span className="relative mt-px grid size-4 flex-none">
          <input
            type="checkbox"
            // Filled when shown, a ring when not, as a calendar's dot is; the tick takes the surface's colour. The row
            // is the target, so the box keeps its drawn size and not the least size of a bare check box.
            className="size-4 min-h-0 min-w-0 cursor-pointer appearance-none rounded-[5px] border-2 border-cal bg-transparent checked:bg-cal"
            checked={shown}
            onChange={change}
          />
          {shown && (
            <Check
              size={12}
              strokeWidth={3.5}
              aria-hidden
              className="pointer-events-none absolute inset-0.5 text-surface"
            />
          )}
        </span>
        <span className={`min-w-0 [overflow-wrap:anywhere] ${shown ? '' : 'text-muted'}`}>
          {name}
          {detail && <span className="block text-[0.75rem] text-muted">{detail}</span>}
        </span>
      </label>
      {action}
    </li>
  )
}
