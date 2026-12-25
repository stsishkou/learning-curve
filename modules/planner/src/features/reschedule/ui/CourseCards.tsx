import { fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import type { Plan } from '@lc/plan-domain'
import { gainOf, type RebalanceAnswer, type RebalanceReport } from '@lc/plan-domain/rebalance'
import { calendarColor, Dot } from '@lc/ui'

import { gainText, reasonText } from './report-text'

interface Props {
  plan: Plan
  result: RebalanceAnswer | null
  working: boolean
  error: string
  /** The courses that keep the pace they have now: only for those does a later finish mean they give way */
  steady: ReadonlySet<string>
  /** Apply also keeps the order as the course priority: the summary says so, whatever the moves gain */
  queueSaved?: boolean | undefined
  /** The answer sets right what is out of place, so the same finish is what was asked of it */
  repairing: boolean
}

type Reason = RebalanceReport['reasons'][number]
const keyOf = (reason: Reason) => JSON.stringify(reason)

const DIM = (working: boolean) => (working ? 'opacity-60' : '')

/**
 * The whole of a re-balance of several courses in a line: how many courses, how many sessions move, the heaviest week;
 * or that nothing would change, or that the moves would gain nothing.
 */
function wholeText(report: RebalanceReport, courses: number, repairing: boolean): string {
  const gain = gainOf(report)
  if (gain.kind === 'nothing') return m.reschedule_gain_nothing()
  if (gain.kind === 'none') return `${m.reschedule_courses({ count: courses })}: ${gainText(report, repairing)}`
  const peak =
    gain.peak === 0
      ? m.reschedule_gain_peak_same({ hours: fmtHours(report.peakWeek) })
      : m.reschedule_gain_peak({ hours: fmtHours(report.peakWeek), before: fmtHours(report.peakWeekBefore) })
  return `${m.reschedule_courses({ count: courses })}: ${m.reschedule_moves({ count: report.moved })}. ${peak}`
}

interface CardProps {
  report: RebalanceReport
  /** Below another course, and keeping its pace: a later finish is the room it leaves to the courses above */
  yields: boolean
  /** Reasons the whole says once */
  said: ReadonlySet<string>
  working: boolean
  repairing: boolean
}

/** What one course gets: its gain, whether it gives way to the courses above, what moves and what finds no room. */
function CourseCard({ report, yields, said, working, repairing }: CardProps) {
  const gain = gainOf(report)
  const parts = [
    m.reschedule_moves({ count: report.moved }),
    m.reschedule_unplaced({ count: report.unplaced }),
    report.late ? m.reschedule_late({ count: report.late }) : null,
  ].filter((part) => part !== null)
  const reasons = report.reasons.filter((r) => r.kind !== 'not-proven' && !said.has(keyOf(r)))
  return (
    <div className={`grid gap-1 ${DIM(working)}`}>
      <p className="text-[0.84375rem]/[1.45] text-ink">
        {gainText(report, repairing)}
        {yields && gain.kind === 'change' && gain.days !== null && gain.days > 0 && ` ${m.reschedule_gives_way()}`}
      </p>
      {gain.kind !== 'nothing' && <p className="text-[0.8125rem] text-muted">{parts.join(' · ')}</p>}
      {reasons.length > 0 && (
        <ul className="grid list-disc gap-0.5 pl-5 text-[0.8125rem]/[1.45] text-muted">
          {reasons.map((reason) => (
            <li key={JSON.stringify(reason)}>{reasonText(reason)}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

/**
 * A re-balance of several courses: the whole in a line, then a card per course in order of priority. While a newer
 * answer is worked out the last one stays, dimmed; with nothing to change there are no cards.
 */
export function CourseCards({ plan, result, working, error, steady, queueSaved = false, repairing }: Props) {
  if (error) {
    return (
      <p className="text-[0.8125rem] text-today-ink" role="alert">
        {m.reschedule_failed({ reason: error })}
      </p>
    )
  }
  if (!result) {
    return (
      <div className="grid gap-2" role="status" aria-busy={working}>
        <span className="sr-only">{m.reschedule_working()}</span>
        <span className="h-4 w-4/5 rounded bg-surface-2 motion-safe:animate-pulse" />
        <span className="h-4 w-3/5 rounded bg-surface-2 motion-safe:animate-pulse" />
      </div>
    )
  }
  const courses = result.courses ?? []
  const nothing = gainOf(result.report).kind === 'nothing'
  const unproven = result.report.reasons.some((r) => r.kind === 'not-proven')
  // What binds more than one course alike (the same days off) is said once, under the whole, not on each card.
  const shared = result.report.reasons.filter(
    (r) =>
      r.kind !== 'not-proven' &&
      courses.filter(({ report }) => report.reasons.some((o) => keyOf(o) === keyOf(r))).length > 1,
  )
  const said = new Set(shared.map(keyOf))
  return (
    <div className="grid gap-2" role="status" aria-busy={working}>
      <p className={`text-[0.90625rem]/[1.45] font-medium text-ink ${DIM(working)}`}>
        {wholeText(result.report, courses.length, repairing)}
        {queueSaved && ` ${m.reschedule_queue_saved()}`}
      </p>
      {working && <p className="text-[0.8125rem] text-muted">{m.reschedule_working()}</p>}
      {unproven && <p className="text-[0.8125rem] text-muted">{m.reschedule_reason_not_proven()}</p>}
      {!nothing && shared.length > 0 && (
        <ul className={`grid list-disc gap-0.5 pl-5 text-[0.8125rem]/[1.45] text-muted ${DIM(working)}`}>
          {shared.map((reason) => (
            <li key={keyOf(reason)}>{reasonText(reason)}</li>
          ))}
        </ul>
      )}
      {!nothing && (
        <ol className="grid gap-1.5">
          {courses.map(({ calendar, report }, i) => {
            const course = plan.calendars.find((c) => c.id === calendar)
            return (
              <li
                key={calendar}
                className="grid gap-1 rounded-xl border border-line-soft px-3 py-2"
                style={calendarColor(course?.color ?? 'var(--focus)')}
              >
                <span className="flex min-w-0 items-center gap-2 text-[0.84375rem] font-medium text-ink">
                  <span className="text-muted tabular-nums">{i + 1}.</span>
                  <Dot className="size-2.5" />
                  <span className="truncate">{course?.name ?? calendar}</span>
                </span>
                <CourseCard
                  repairing={repairing}
                  report={report}
                  yields={i > 0 && steady.has(calendar)}
                  said={said}
                  working={working}
                />
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
