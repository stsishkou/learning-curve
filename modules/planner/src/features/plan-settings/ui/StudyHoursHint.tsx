import { fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { MIN_LOGGED, sameStudyTime, type StudyWindow } from '@lc/plan-domain'
import type { StudyHoursOffer } from '@lc/plan-domain/insights'
import { Button } from '@lc/ui'

interface Props {
  offer: StudyHoursOffer
  /** The windows in the editor now */
  windows: StudyWindow[]
  budget: number
  /** Fills the editor with the proposal; Save keeps it */
  onUse: (windows: StudyWindow[]) => void
}

/** Where the measured sessions were really started, and the study windows that would match them. */
export function StudyHoursHint({ offer, windows, budget, onUse }: Props) {
  const { measured, outside, hours, proposal, openOutside, weekBefore, weekRoom, night } = offer
  if (!measured) return null
  if (measured < MIN_LOGGED) {
    return <p className="text-[0.8125rem] text-muted">{m.study_hours_too_few({ count: measured, need: MIN_LOGGED })}</p>
  }
  if (!proposal || !hours) return null
  const filled = sameStudyTime(windows, proposal)
  return (
    <section
      className="grid gap-1.5 rounded-[10px] border border-line-soft bg-surface-2 px-3.5 py-2.5 text-[0.84375rem] text-ink"
      aria-label={m.study_hours_title()}
    >
      <p className="font-semibold">{m.study_hours_title()}</p>
      <p>{m.study_hours_outside({ outside, measured })}</p>
      <p className="tabular-nums">{m.study_hours_real({ hours: hours.map((h) => `${h.from}–${h.to}`).join(', ') })}</p>
      {filled ? (
        <p className="font-medium" role="status">
          {m.study_hours_filled()}
        </p>
      ) : (
        <div>
          <Button className="py-1.5! text-[0.8125rem]" onClick={() => onUse(proposal)}>
            {m.study_hours_apply()}
          </Button>
        </div>
      )}
      <p className="text-muted">
        {m.study_hours_week({ before: fmtHours(weekBefore), after: fmtHours(weekRoom) })}
        {weekRoom < budget && ` ${m.study_hours_below_budget({ budget: fmtHours(budget) })}`}{' '}
        {openOutside ? m.study_hours_open_outside({ count: openOutside }) : m.study_hours_none_move()}
      </p>
      {night && <p className="font-medium text-ink">{m.study_hours_night()}</p>}
    </section>
  )
}
