import { m } from '@lc/i18n/messages'
import type { OtherCalendar } from '@lc/plan-domain/sync'
import { calendarColor } from '@lc/ui'

import { appName } from '../../../shared/lib'
import { CalendarRow, OTHER_GREY } from '../../../shared/ui'

interface Props {
  calendars: readonly OtherCalendar[]
  /** Keys of the other calendars hidden from the grids */
  hidden: ReadonlySet<string>
  onToggle: (key: string) => void
}

/** Where an other calendar comes from, as its card says it. */
export const otherOrigin = (calendar: OtherCalendar) =>
  m
    .others_of({ name: calendar.name, app: appName(calendar.provider), account: calendar.account ?? '' })
    .replace(/ · $/, '')

/**
 * The calendar list's section of other calendars: a checkbox hides one from the grids or shows it again. A hidden one
 * still takes its time, so placement goes on around it. None is ever the only one shown, and none is managed here.
 */
export function OtherCalendarRows({ calendars, hidden, onToggle }: Props) {
  if (!calendars.length) return null
  return (
    <section className="mt-1.5 border-t border-line-soft pt-1.5" aria-label={m.others_title()}>
      <h4 className="px-2 text-[0.75rem] font-semibold text-muted">{m.others_title()}</h4>
      <p className="px-2 pb-1 text-[0.75rem] text-muted">{m.others_still_busy()}</p>
      <ul className="grid gap-px">
        {calendars.map((c) => (
          <CalendarRow
            key={c.key}
            name={c.name}
            detail={[appName(c.provider), c.account].filter(Boolean).join(' · ')}
            style={calendarColor(c.color ?? OTHER_GREY)}
            shown={!hidden.has(c.key)}
            onToggle={() => onToggle(c.key)}
          />
        ))}
      </ul>
    </section>
  )
}
