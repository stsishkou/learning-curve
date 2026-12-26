import { fmtDay, fmtDuration, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal, ymd, type Plan } from '@lc/plan-domain'
import { sessionLog, type SessionLogRow } from '@lc/plan-domain/insights'
import { calendarColor, Dot, Modal } from '@lc/ui'
import { useMemo, useState } from 'react'

import type { SessionSpan } from '../../../shared/lib'
import { HOVER_FILL } from '../../../shared/ui'

interface Props {
  plan: Plan
  /** Minsk wall-clock ms; null before the clock is known */
  now: number | null
  /** Whose sessions are listed; null while the list is closed */
  span: SessionSpan | null
  onClose: () => void
  /** Present when the host can open a session in the planner */
  onOpenSession?: ((session: { uid: string; start: string }) => void) | undefined
}

const minutes = (count: number) => fmtDuration(count * 60_000)

/** What stands under the time of a session: what it was planned for once it is done, else where it stands. */
function noteOf({ status, realMinutes, plannedMinutes }: SessionLogRow): string {
  if (status === 'skipped') return m.skipped_mark()
  if (status === 'missed') return m.missed()
  if (status === 'planned') return m.dash_list_ahead()
  return realMinutes === null ? m.dash_list_no_time() : m.dash_list_planned({ time: minutes(plannedMinutes) })
}

/** The sessions a number was counted from, in time order, each a way to the planner. */
export function SessionList({ plan, now, span, onClose, onOpenSession }: Props) {
  // The dialog fades out with the list it held.
  const [shown, setShown] = useState(span)
  if (span && span !== shown) setShown(span)
  const rows = useMemo(() => {
    if (!shown || now === null) return []
    const [from, to] = [ymd(shown.from), ymd(shown.to)]
    return sessionLog(plan, now).filter(
      (row) =>
        row.day >= from &&
        row.day < to &&
        (shown.calendar === undefined || row.calendar === shown.calendar) &&
        (!shown.doneOnly || row.status === 'done'),
    )
  }, [plan, now, shown])
  const calendars = new Map(plan.calendars.map((c) => [c.id, c]))
  const spent = rows
    .filter((row) => row.status === 'done')
    .reduce((sum, row) => sum + (row.realMinutes ?? row.plannedMinutes) / 60, 0)
  const course = shown?.calendar === undefined ? undefined : calendars.get(shown.calendar)
  return (
    <Modal
      open={span !== null}
      onClose={onClose}
      size="wide"
      title={shown && m.dash_list_title({ dates: shown.title })}
      closeLabel={m.close()}
      focusClose
      meta={
        <span>
          {course && `${course.name} · `}
          {m.dash_spent_sessions({ count: rows.length })}
          {' · '}
          {m.dash_list_spent({ hours: fmtHours(spent) })}
        </span>
      }
    >
      <ul className="mt-2 grid grid-cols-[minmax(0,1fr)] text-[0.84375rem]">
        {rows.map((row) => {
          const calendar = calendars.get(row.calendar)
          const start = `${row.day}T${row.start}`
          return (
            <li
              key={row.uid}
              className={`-mx-2 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 rounded-lg px-2 py-2 transition-colors duration-100 md:grid-cols-[6.5rem_minmax(0,1fr)_auto] ${HOVER_FILL}`}
              style={calendar && calendarColor(calendar.color)}
            >
              <span className="text-[0.78125rem] text-muted tabular-nums max-md:col-span-full md:pt-px">
                {fmtDay(parseLocal(start))}
              </span>
              <span className="min-w-0">
                {onOpenSession ? (
                  <button
                    type="button"
                    className="hit max-w-full text-left font-medium break-words hover:text-focus hover:underline"
                    onClick={() => onOpenSession({ uid: row.uid, start })}
                  >
                    {row.title}
                  </button>
                ) : (
                  <span className="font-medium break-words">{row.title}</span>
                )}
                {!course && (
                  <span className="mt-0.5 flex items-baseline gap-1.5 text-[0.75rem] text-muted">
                    <Dot className="size-2 flex-none" />
                    <span className="min-w-0 truncate">{row.course}</span>
                  </span>
                )}
              </span>
              <span className="text-right tabular-nums">
                {minutes(row.realMinutes ?? row.plannedMinutes)}
                <span className="block text-[0.75rem] text-muted">{noteOf(row)}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}
