import { fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { hm } from '@lc/plan-domain'
import type { DayClose as Close } from '@lc/plan-domain/insights'
import { Check, Hint, Moon } from '@lc/ui'

interface Props {
  close: Close
  /** The phone's home: a thumb's text size */
  home: boolean
}

/** What the day held, as facts: done of all, their hours, the skipped and the over without an answer (REW-close-says) */
export function closeLine(close: Close): string {
  const { done, sessions, skipped, open, hours } = close
  return [
    open > 0 ? m.close_summary({ done, sessions }) : m.close_done({ done, sessions }),
    ...(hours > 0 ? [fmtHours(hours)] : []),
    ...(skipped > 0 ? [m.close_skipped({ count: skipped })] : []),
    ...(open > 0 ? [m.close_unanswered({ count: open })] : []),
  ].join(' · ')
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
 * The close of the day (REW-close-when, REW-close-says): once the day's last session is answered and nothing of the day
 * waits ahead, what the day held and what comes next. It states facts and asks nothing: a session without an answer is
 * answered on its row or in the overdue bar, as before.
 */
export function DayClose({ close, home }: Props) {
  return (
    <section
      aria-label={m.close_label()}
      data-close={close.open > 0 ? 'open' : 'closed'}
      className={`mt-2.5 grid gap-1 border-t border-line-soft pt-2.5 ${home ? 'text-[0.9375rem]/[1.4]' : 'text-[0.8125rem]/[1.4]'}`}
    >
      <p className="flex items-baseline gap-2 font-medium">
        <Moon size={home ? 16 : 14} aria-hidden className="flex-none translate-y-0.5 text-done-ink" />
        <span className="min-w-0 flex-1">{closeLine(close)}</span>
        <Hint title={m.help_close_title()} text={m.help_close()} className="self-center" />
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
