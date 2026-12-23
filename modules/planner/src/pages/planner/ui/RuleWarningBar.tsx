import { m } from '@lc/i18n/messages'
import type { RuleWarning } from '@lc/plan-domain'
import { TriangleAlert, X } from '@lc/ui'

import { warningLabel } from '../../../shared/ui'

interface Props {
  /** Rules of the plan the last change broke: said, not stopped */
  warnings: RuleWarning[]
  onDismiss: () => void
}

/** Says which rule of the plan the last change broke. It stays until closed or the next change: the undo bar goes by itself. */
export function RuleWarningBar({ warnings, onDismiss }: Props) {
  const [first] = warnings
  if (!first) return null
  return (
    <div
      className="mb-3 flex items-start gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-[0.84375rem]/[1.4] text-today-ink"
      role="status"
      data-rule-warning
      data-red="late"
    >
      <TriangleAlert size={15} aria-hidden className="mt-0.5 flex-none" />
      <span className="min-w-0 flex-1">
        {warningLabel(first)}
        {warnings.length > 1 && ` · ${m.and_more({ count: warnings.length - 1 })}`}
      </span>
      <button
        type="button"
        className="grid place-items-center text-muted hover:text-ink max-md:hit-44"
        aria-label={m.close()}
        onClick={onDismiss}
      >
        <X size={16} aria-hidden />
      </button>
    </div>
  )
}
