import { m } from '@lc/i18n/messages'
import type { OtherCalendar } from '@lc/plan-domain/sync'

import { appName } from '../../../shared/lib'
import { OTHER_GREY, otherStyle } from '../../../shared/ui'

const CHIP =
  'group inline-flex shrink-0 items-center gap-[7px] rounded-full border border-line bg-surface py-[5px] pr-[11px] pl-[9px] text-[13px] whitespace-nowrap'

interface Props {
  calendars: readonly OtherCalendar[]
  /** Keys of the other calendars hidden from the grids */
  hidden: ReadonlySet<string>
  onToggle: (key: string) => void
}

/** Where an other calendar comes from, as its chip's hint and its card say it. */
export const otherOrigin = (calendar: OtherCalendar) =>
  m
    .others_of({ name: calendar.name, app: appName(calendar.provider), account: calendar.account ?? '' })
    .replace(/ · $/, '')

/**
 * After the plan's chips, one chip per other calendar: a click hides it from the grids or shows it again. A hidden one
 * still takes its time, so placement goes on around it. None is ever the only one shown, and none is managed here.
 */
export function OtherChips({ calendars, hidden, onToggle }: Props) {
  if (!calendars.length) return null
  return (
    <div className="flex flex-none items-center gap-1.5" aria-label={m.others_title()} role="group">
      <span aria-hidden className="mx-1 h-5 w-px flex-none bg-line" />
      <span className="shrink-0 text-[12px] whitespace-nowrap text-muted">{m.others_title()}</span>
      {calendars.map((c) => {
        const shown = !hidden.has(c.key)
        return (
          <button
            key={c.key}
            type="button"
            className={`${CHIP} aria-[pressed=false]:border-line-soft aria-[pressed=false]:bg-transparent aria-[pressed=false]:text-muted`}
            style={otherStyle(c.color ?? OTHER_GREY)}
            aria-pressed={shown}
            aria-label={c.name}
            data-tip={`${otherOrigin(c)}. ${shown ? m.others_hide({ name: c.name }) : m.others_show({ name: c.name })}`}
            onClick={() => onToggle(c.key)}
          >
            <i className="size-2.5 flex-none rounded-full bg-(--other) group-aria-[pressed=false]:bg-transparent group-aria-[pressed=false]:shadow-[inset_0_0_0_2px_var(--other)]" />
            <span className="max-w-[26ch] truncate">{c.name}</span>
          </button>
        )
      })}
    </div>
  )
}
