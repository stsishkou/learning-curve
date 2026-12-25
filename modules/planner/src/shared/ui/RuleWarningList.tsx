import { fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal, type RuleWarning } from '@lc/plan-domain'
import { TriangleAlert } from '@lc/ui'

const dayText = (day: string) => fmtDay(parseLocal(`${day.slice(0, 10)}T00:00`))

/** A rule a change breaks, in the person's language. */
export function warningLabel(warning: RuleWarning): string {
  const { title } = warning.event
  switch (warning.rule) {
    case 'holiday':
      return m.ai_warn_holiday({ title, day: dayText(warning.day) })
    case 'weekend':
      return m.ai_warn_weekend({ title, day: dayText(warning.day) })
    case 'overlap':
      return m.ai_warn_overlap({ title, other: warning.other.title })
    case 'deadline':
      return m.ai_warn_deadline({ title, day: dayText(warning.deadline.start) })
    case 'done':
      return warning.removed ? m.ai_warn_done_removed({ title }) : m.ai_warn_done({ title })
    case 'day':
      return m.ai_warn_day({
        title,
        day: dayText(warning.day),
        hours: fmtHours(warning.hours),
        limit: fmtHours(warning.limit),
      })
    default:
      return warning satisfies never
  }
}

const warningKey = (warning: RuleWarning) =>
  `${warning.rule} ${warning.event.uid} ${warning.rule === 'overlap' ? warning.other.uid : ''}`

/** The rules of the plan some changes break. They warn and stop nothing: the person decides. */
export function RuleWarningList({ warnings }: { warnings: RuleWarning[] }) {
  if (!warnings.length) return null
  return (
    <div className="text-[0.8125rem]/[1.45] text-today-ink" role="status" data-red="late">
      <p className="flex items-center gap-2 font-medium">
        <TriangleAlert size={15} aria-hidden className="flex-none" />
        {m.ai_warnings()}
      </p>
      <ul className="mt-1 ml-[23px] list-disc space-y-0.5">
        {warnings.map((warning) => (
          <li key={warningKey(warning)}>{warningLabel(warning)}</li>
        ))}
      </ul>
    </div>
  )
}
