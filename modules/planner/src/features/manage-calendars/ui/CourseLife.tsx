import { fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, parseLocal, type Plan, type PlanChange } from '@lc/plan-domain'
import { courseLogbook, type LogbookEntry } from '@lc/plan-domain/insights'
import { Button, calendarColor } from '@lc/ui'

interface Props {
  plan: Plan
  /** Present where the plan can be changed: a set-aside course can then be picked up */
  onChange?: ((change: PlanChange) => Promise<boolean>) | undefined
  /** Present where the notes can be opened: each finished course points at them */
  onOpenNotes?: (() => void) | undefined
}

const weeksBetween = (first: number, last: number) => Math.max(1, Math.ceil((last - first + DAY) / (7 * DAY)))

function hoursLine({ spent, estimate }: LogbookEntry): string {
  return spent === null
    ? m.logbook_hours_plain({ estimate: fmtHours(estimate) })
    : m.logbook_hours({ spent: fmtHours(spent), estimate: fmtHours(estimate) })
}

function LogbookRow({
  plan,
  entry,
  onOpenNotes,
}: {
  plan: Plan
  entry: LogbookEntry
  onOpenNotes: Props['onOpenNotes']
}) {
  const calendar = plan.calendars.find((c) => c.id === entry.calendar)
  const sessions = [
    m.close_sessions({ count: entry.sessions }),
    ...(entry.skipped > 0 ? [m.finish_skipped({ count: entry.skipped })] : []),
  ].join(', ')
  return (
    <li
      style={calendarColor(calendar?.color)}
      className="grid gap-0.5 rounded-xl border border-l-4 border-line-soft border-l-cal px-3 py-2 text-[0.8125rem]/[1.4]"
      data-logbook-row={entry.calendar}
    >
      <p className="font-medium [overflow-wrap:anywhere]">{calendar?.name ?? entry.calendar}</p>
      <p className="text-muted">{m.logbook_finished({ date: fmtShort(entry.last) })}</p>
      <p className="text-muted">
        {m.finish_span({
          from: fmtShort(entry.first),
          to: fmtShort(entry.last),
          length: m.dash_weeks({ count: weeksBetween(entry.first, entry.last) }),
        })}
      </p>
      <p className="text-muted tabular-nums">{[sessions, hoursLine(entry)].join(' · ')}</p>
      {(entry.url !== null || onOpenNotes) && (
        <p className="flex flex-wrap gap-x-4">
          {entry.url !== null && (
            <a className="hit underline underline-offset-2" href={entry.url} target="_blank" rel="noreferrer">
              {m.logbook_course_page()}
            </a>
          )}
          {onOpenNotes && (
            <button type="button" className="hit underline underline-offset-2" onClick={onOpenNotes}>
              {m.logbook_notes()}
            </button>
          )}
        </p>
      )}
    </li>
  )
}

/**
 * What the Courses page keeps of a course that is over (LIFE-logbook, LIFE-fold): the logbook of the finished ones,
 * plain, newest first, and the courses set aside under a disclosure that stays shut.
 */
export function CourseLife({ plan, onChange, onOpenNotes }: Props) {
  const logbook = courseLogbook(plan)
  const aside = plan.calendars.filter((c) => c.aside !== undefined)
  return (
    <div className="grid gap-4" data-course-life>
      <section aria-labelledby="logbook-title" className="rounded-2xl border border-line bg-surface p-4 md:p-5">
        <h3 id="logbook-title" className="mb-2 text-[0.9375rem] font-semibold">
          {m.logbook_title()}
        </h3>
        {logbook.length === 0 ? (
          <p className="text-[0.8125rem] text-muted">{m.logbook_empty()}</p>
        ) : (
          <ul className="grid gap-2 lg:grid-cols-2">
            {logbook.map((entry) => (
              <LogbookRow key={entry.calendar} plan={plan} entry={entry} onOpenNotes={onOpenNotes} />
            ))}
          </ul>
        )}
      </section>
      {aside.length > 0 && (
        <details className="rounded-2xl border border-line bg-surface p-4 md:p-5" data-aside>
          <summary className="hit cursor-pointer text-[0.875rem] font-medium text-muted">
            {m.aside_title({ count: aside.length })}
          </summary>
          <p className="mt-2 text-[0.8125rem] text-muted">{m.aside_note()}</p>
          <ul className="mt-2 grid gap-2">
            {aside.map((c) => (
              <li
                key={c.id}
                style={calendarColor(c.color)}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-l-4 border-line-soft border-l-cal px-3 py-2 text-[0.8125rem]"
              >
                <span className="min-w-0">
                  <span className="block font-medium [overflow-wrap:anywhere]">{c.name}</span>
                  {c.aside !== undefined && (
                    <span className="block text-muted">
                      {m.aside_since({ date: fmtShort(parseLocal(`${c.aside}T00:00`)) })}
                    </span>
                  )}
                </span>
                {onChange && (
                  <Button
                    aria-label={m.aside_pick_up_for({ name: c.name })}
                    onClick={() => void onChange({ type: 'calendar.aside', id: c.id, aside: false })}
                  >
                    {m.aside_pick_up()}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
