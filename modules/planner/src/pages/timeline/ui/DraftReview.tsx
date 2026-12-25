import { fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal, type Plan } from '@lc/plan-domain'
import type { UpdatePreview } from '@lc/plan-domain/protocol'
import { Button, Modal } from '@lc/ui'
import { useId, useMemo } from 'react'

import { ChangeList, ChangeWeeks, changeGroups, RuleWarningList, weekRows } from '../../../shared/ui'

interface Props {
  open: boolean
  /** The plan as it is */
  plan: Plan
  preview: UpdatePreview | null
  /** Apply is open: everything is worked out and fits */
  ready: boolean
  saving: boolean
  onApply: () => void
  onClose: () => void
}

/**
 * Every session the draft adds, removes or moves, old slot to new under the week it lands in, with the rules it breaks,
 * the weeks it overfills and each week it touches with its hours against the budget and the room left.
 */
export function DraftReview({ open, plan, preview, ready, saving, onApply, onClose }: Props) {
  const ids = useId()
  const groups = useMemo(() => (preview ? changeGroups(preview.diff) : []), [preview])
  const weeks = useMemo(() => (preview ? weekRows(plan, preview.after, preview.diff, null) : []), [plan, preview])
  const count = groups.reduce((sum, g) => sum + g.rows.length, 0)
  return (
    <Modal
      open={open && preview !== null}
      size="wide"
      title={m.timeline_review_title()}
      closeLabel={m.close()}
      footer={
        <>
          <Button onClick={onClose}>{m.close()}</Button>
          <Button primary disabled={!ready || saving} onClick={onApply}>
            {m.reschedule_apply()}
          </Button>
        </>
      }
      onClose={onClose}
    >
      {preview && (
        <div className="mt-3 grid gap-3">
          {preview.problem && (
            <p className="text-[0.8125rem] text-today-ink" role="alert">
              {m.timeline_problem({ reason: preview.problem.message })}
            </p>
          )}
          {preview.overBudget.length > 0 && (
            <p className="text-[0.8125rem] text-today-ink">
              {m.ai_over_budget({
                budget: fmtHours(plan.meta.weeklyBudgetHours),
                weeks: preview.overBudget
                  .map((w) => `${fmtDay(parseLocal(`${w.week}T00:00`))} (${fmtHours(w.hours)})`)
                  .join(', '),
              })}
            </p>
          )}
          <RuleWarningList warnings={preview.warnings} />
          {weeks.length > 0 && (
            <section aria-labelledby={`${ids}-weeks`} className="grid gap-1">
              <h3 id={`${ids}-weeks`} className="text-[0.8125rem] font-semibold text-ink">
                {m.preview_weeks()}
              </h3>
              <ChangeWeeks weeks={weeks} current={null} />
            </section>
          )}
          <section aria-labelledby={`${ids}-list`} className="grid gap-1">
            <h3 id={`${ids}-list`} className="text-[0.8125rem] font-semibold text-ink">
              {m.reschedule_list({ count })}
            </h3>
            <ChangeList groups={groups} before={plan} after={preview.after} />
          </section>
        </div>
      )}
    </Modal>
  )
}
