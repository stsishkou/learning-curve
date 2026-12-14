import { fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { hm } from '@lc/plan-domain'
import type { DayClose as Close } from '@lc/plan-domain/insights'
import { Check, Moon } from '@lc/ui'

interface Props {
  close: Close
  /** The phone's home: a thumb's text size */
  home: boolean
}

function ahead(close: Close): string {
  const { tomorrow, next } = close
  if (tomorrow) {
    return m.close_tomorrow({
      sessions: m.close_sessions({ count: tomorrow.sessions }),
      hours: fmtHours(tomorrow.hours),
      time: hm(tomorrow.first.start),
      title: tomorrow.first.title,
    })
  }
  if (next) return m.close_next({ when: `${fmtDay(next.start)}, ${hm(next.start)}`, title: next.title })
  return m.close_nothing_ahead()
}

/**
 * The close of the day (`docs/specs/rewards.md`, REW-close-*): once the day's last session is answered, what the day
 * held and what comes next. It asks nothing of its own: a session still open is answered on its row above, with the
 * tick and the menu it already has, and a day ignored is asked about tomorrow by the overdue bar, as before.
 */
export function DayClose({ close, home }: Props) {
  return (
    <section
      aria-label={m.close_label()}
      data-close={close.open > 0 ? 'open' : 'closed'}
      className={`mt-2.5 grid gap-1 border-t border-line-soft pt-2.5 ${home ? 'text-[15px]/[1.4]' : 'text-[13px]/[1.4]'}`}
    >
      <p className="flex items-baseline gap-2 font-medium">
        <Moon size={home ? 16 : 14} aria-hidden className="flex-none translate-y-0.5 text-done-ink" />
        <span className="min-w-0">
          {close.open > 0
            ? m.close_open({ count: close.open })
            : m.close_done({ done: close.done, sessions: close.sessions, hours: fmtHours(close.hours) })}
        </span>
      </p>
      {close.weekMet && (
        <p className="flex items-baseline gap-2 text-done-ink" data-close="week">
          <Check size={home ? 16 : 14} aria-hidden className="flex-none translate-y-0.5" />
          <span className="min-w-0">{m.close_week()}</span>
        </p>
      )}
      <p className={`text-muted ${home ? 'pl-6' : 'pl-[22px]'}`}>{ahead(close)}</p>
    </section>
  )
}
