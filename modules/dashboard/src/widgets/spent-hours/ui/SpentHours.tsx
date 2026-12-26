import { fmtHours, fmtMonth, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, type Plan, type PlanCalendar } from '@lc/plan-domain'
import { SPENT_PERIODS, spentReport, type DaySpan, type SpentPeriod, type SpentReport } from '@lc/plan-domain/insights'
import { calendarColor, ChevronLeft, ChevronRight, Dot, Download, Segmented } from '@lc/ui'
import { useMemo } from 'react'

import { useCardView, useQuiet, type SessionSpan } from '../../../shared/lib'
import { Card, HOVER_FILL, SessionsLink } from '../../../shared/ui'

interface Props {
  plan: Plan
  /** Minsk wall-clock ms; null before the clock is known */
  now: number | null
  period: SpentPeriod
  /** How many periods before the running one is shown */
  back: number
  onPeriod: (period: SpentPeriod) => void
  onBack: (back: number) => void
  /** Present when the host can open the done sessions without a time, to fill them in */
  onFillTimes?: (() => void) | undefined
  /** Shows the sessions the hours were counted from */
  onSessions?: ((span: SessionSpan) => void) | undefined
  /** Where the host serves every session as a file */
  logUrl?: string | undefined
}

const PERIOD: Record<SpentPeriod, () => string> = {
  week: m.dash_spent_week,
  weeks4: m.dash_spent_weeks4,
  month: m.dash_spent_month,
  year: m.dash_spent_year,
  all: m.dash_spent_all,
}

const yearOf = (t: number) => new Date(t).getUTCFullYear()

/** A span by its first and last day, with the year where that is not `now`'s. */
function spanText({ from, to }: DaySpan, now: number): string {
  const last = to - DAY
  if (last === from) return yearOf(from) === yearOf(now) ? fmtShort(from) : `${fmtShort(from)} ${yearOf(from)}`
  const [first, end] = [from, last].map((day) =>
    yearOf(from) === yearOf(now) && yearOf(last) === yearOf(now) ? fmtShort(day) : `${fmtShort(day)} ${yearOf(day)}`,
  )
  return `${first} – ${end}`
}

/** What the period on screen is called: a month and a year have names. */
function periodText(period: SpentPeriod, span: DaySpan, now: number): string {
  if (period === 'month') return fmtMonth(span.from)
  return period === 'year' ? String(yearOf(span.from)) : spanText(span, now)
}

/** The hours as they are shown: a difference is taken between the numbers on screen. */
const shown = (hours: number) => Math.round(hours * 10) / 10

function beforeText({ spent, before }: SpentReport, now: number, quiet: boolean): string | null {
  if (!before) return null
  const dates = spanText(before, now)
  const hours = fmtHours(before.spent)
  if (quiet) return m.dash_spent_before_quiet({ dates, hours })
  const difference = shown(spent) - shown(before.spent)
  if (Math.abs(difference) < 0.05) return m.dash_spent_before_same({ dates, hours })
  return m.dash_spent_before({
    difference: `${difference > 0 ? '+' : '−'}${fmtHours(Math.abs(difference))}`,
    dates,
    hours,
  })
}

const STEP =
  'hit grid size-7 flex-none place-items-center rounded-lg text-muted transition-colors duration-100 hover:bg-surface-2 hover:text-ink disabled:pointer-events-none disabled:opacity-35'

/** What the study of a period really took, against the period before, and which courses it went to. */
export function SpentHours({ plan, now, period, back, onPeriod, onBack, onFillTimes, onSessions, logUrl }: Props) {
  const quiet = useQuiet()
  const { large } = useCardView()
  const report = useMemo(() => (now === null ? null : spentReport(plan, now, period, back)), [plan, now, period, back])
  const before = report && now !== null ? beforeText(report, now, quiet) : null
  const title = report && now !== null ? periodText(period, report, now) : ''
  /** The count of the sessions of a course, or of all, that opens them */
  const sessions = (count: number, calendar?: PlanCalendar) => {
    const text = m.dash_spent_sessions({ count })
    return (
      <SessionsLink
        label={[text, calendar?.name, title].filter(Boolean).join(', ')}
        onOpen={
          onSessions && report
            ? () => onSessions({ title, from: report.from, to: report.to, calendar: calendar?.id, doneOnly: true })
            : undefined
        }
      >
        {text}
      </SessionsLink>
    )
  }
  const most = report?.courses[0]?.spent ?? 0
  return (
    <Card
      name="spent"
      title={m.dash_spent()}
      hint={m.dash_spent_hint()}
      aside={
        <div className="max-w-full text-[0.8125rem]">
          <Segmented
            label={m.dash_spent_period()}
            value={period}
            options={SPENT_PERIODS.map((value) => ({ value, label: PERIOD[value]() }))}
            onChange={onPeriod}
          />
        </div>
      }
    >
      {report && now !== null && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div>
            <div className="-ml-1.5 flex items-center gap-1 text-[0.8125rem] text-muted">
              {period !== 'all' && (
                <button
                  type="button"
                  className={STEP}
                  aria-label={m.previous_period()}
                  disabled={!report.earlier}
                  onClick={() => onBack(back + 1)}
                >
                  <ChevronLeft size={16} aria-hidden />
                </button>
              )}
              <span className={period === 'all' ? 'ml-1.5' : ''} aria-live="polite">
                {title}
              </span>
              {period !== 'all' && (
                <button
                  type="button"
                  className={STEP}
                  aria-label={m.next_period()}
                  disabled={back === 0}
                  onClick={() => onBack(back - 1)}
                >
                  <ChevronRight size={16} aria-hidden />
                </button>
              )}
            </div>
            <p className="mt-1 font-display text-[1.875rem]/[1.2] font-semibold tabular-nums" data-spent>
              {fmtHours(report.spent)}
            </p>
            {report.sessions > 0 ? (
              <p className="mt-1 text-[0.8125rem] text-muted">
                {sessions(report.sessions)}
                {' · '}
                {m.dash_spent_planned({ hours: fmtHours(report.planned) })}
              </p>
            ) : (
              <p className="mt-1 text-[0.8125rem] text-muted">{m.dash_spent_none()}</p>
            )}
            {before && (
              <p className="mt-2 text-[0.875rem]" data-before>
                {before}
              </p>
            )}
          </div>
          {report.courses.length > 0 && (
            <ul aria-label={m.dash_spent_courses()} className="grid grid-cols-[minmax(0,1fr)] content-start gap-0.5">
              {report.courses.map((course) => (
                <li
                  key={course.calendar.id}
                  className={`group -mx-2 rounded-lg px-2 ${large ? 'py-3' : 'py-1.5'} transition-colors duration-100 ${HOVER_FILL}`}
                  style={calendarColor(course.calendar.color)}
                >
                  <div className="flex items-baseline gap-2 text-[0.84375rem]">
                    <Dot className="size-2.5 flex-none -translate-y-px" />
                    <span className="min-w-0 flex-1 truncate font-medium">{course.calendar.name}</span>
                    <span className="flex-none tabular-nums">{fmtHours(course.spent)}</span>
                  </div>
                  {/* The hours beside the name say it already. */}
                  <div
                    aria-hidden
                    className={`mt-1.5 overflow-hidden rounded-full bg-surface-2 transition-colors duration-100 group-hover:bg-line ${large ? 'h-5' : 'h-2'}`}
                  >
                    <div
                      className="h-full rounded-full bg-cal"
                      style={{ width: `${most ? (course.spent / most) * 100 : 0}%` }}
                    />
                  </div>
                  <div className="mt-1 text-[0.75rem] text-muted tabular-nums">
                    {sessions(course.sessions, course.calendar)}
                    {' · '}
                    {m.dash_spent_planned({ hours: fmtHours(course.planned) })}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {report && report.unlogged > 0 && (
        <p className="mt-3 flex flex-wrap items-baseline gap-x-3 text-[0.8125rem] text-muted">
          <span>{m.dash_spent_unlogged({ count: report.unlogged, hours: fmtHours(report.unloggedHours) })}</span>
          {onFillTimes && (
            <button type="button" className="hit font-semibold text-focus hover:underline" onClick={onFillTimes}>
              {m.unlogged_fill()}
            </button>
          )}
        </p>
      )}
      {logUrl && (
        <a
          href={logUrl}
          download
          className="hit mt-3 inline-flex items-center gap-1.5 text-[0.8125rem] font-semibold text-focus hover:underline"
        >
          <Download size={14} aria-hidden />
          {m.dash_spent_log()}
        </a>
      )}
    </Card>
  )
}
