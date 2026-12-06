import { m } from '@lc/i18n/messages'
import {
  BUDGET_RANGE,
  DAY_LIMIT_RANGE,
  defaultStudyHours,
  sameStudyTime,
  studyTimeOf,
  type Plan,
  type PlanChange,
  type StudyWindow,
} from '@lc/plan-domain'
import { Button, FIELD, INPUT, Modal } from '@lc/ui'
import { useId, useState, type SubmitEvent } from 'react'

import { REMINDER_LEADS, useKept } from '../../../shared/lib'
import { StudyTimeEditor, studyTimeProblem } from '../../../shared/ui'

interface Props {
  plan: Plan
  open: boolean
  /** Present where the plan can be changed: stores the changes in order, rejecting with the reason */
  onApply?: ((changes: PlanChange[]) => Promise<void>) | undefined
  /**
   * Present where the browser can show reminders: whether they are on, how many minutes before a start they come,
   * and the setters. `toggle` asks the browser's leave when it switches them on
   */
  reminder?: { on: boolean; lead: number; setLead: (minutes: number) => void; toggle: () => void } | undefined
  onClose: () => void
}

// Shown only once the person has left a field with a value out of range or submitted it.
const CHECKED = `${INPUT} user-invalid:border-today`

/** The limits the plan keeps to, and how early a reminder comes. Nothing changes until Save. */
export function SettingsDialog({ open, ...form }: Props) {
  const kept = useKept(open ? true : null, () => true)
  return kept.value && <SettingsForm key={kept.generation} open={kept.open} {...form} />
}

function SettingsForm({ plan, open, onApply, reminder, onClose }: Props) {
  const ids = useId()
  const formId = useId()
  const { weeklyBudgetHours, dayLimit } = plan.meta
  const [budget, setBudget] = useState(String(weeklyBudgetHours))
  const [limit, setLimit] = useState(dayLimit === undefined ? '' : String(dayLimit))
  const [windows, setWindows] = useState<StudyWindow[]>(() => studyTimeOf(plan))
  const kept = Boolean(plan.meta.studyTime?.length)
  // Hours the plan does not keep are a guess that moves with the sessions: they become the person's only when the
  // person says so, by the tick or by changing them.
  const [mine, setMine] = useState(kept)
  const [lead, setLead] = useState(reminder?.lead ?? 0)
  const [reminding, setReminding] = useState(reminder?.on ?? false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    const problem = onApply ? studyTimeProblem(windows) : null
    if (problem) {
      setError(problem)
      return
    }
    if (reminder && lead !== reminder.lead) reminder.setLead(lead)
    if (reminder && reminding !== reminder.on) reminder.toggle()
    const changes: PlanChange[] = []
    const hours = Number(budget)
    if (onApply && hours !== weeklyBudgetHours) changes.push({ type: 'plan.budget', hours })
    const nextLimit = limit.trim() === '' ? null : Number(limit)
    if (onApply && nextLimit !== (dayLimit ?? null)) changes.push({ type: 'plan.dayLimit', hours: nextLimit })
    if (onApply && mine && (!kept || !sameStudyTime(windows, studyTimeOf(plan)))) {
      changes.push({ type: 'plan.studyTime', windows })
    }
    if (!onApply || !changes.length) {
      onClose()
      return
    }
    setBusy(true)
    try {
      await onApply(changes)
      onClose()
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      title={m.settings()}
      closeLabel={m.close()}
      meta={m.settings_hint()}
      footer={
        <>
          <Button type="button" onClick={onClose}>
            {m.cancel()}
          </Button>
          <Button primary type="submit" form={formId} disabled={busy}>
            {m.save()}
          </Button>
        </>
      }
      onClose={onClose}
    >
      <form id={formId} className="grid gap-4" onSubmit={(e) => void submit(e)}>
        {onApply && (
          <>
            <div className={FIELD}>
              <label htmlFor={`${ids}-budget`}>{m.settings_budget()}</label>
              <input
                id={`${ids}-budget`}
                name="budget"
                className={`${CHECKED} w-32`}
                type="number"
                inputMode="decimal"
                enterKeyHint="done"
                required
                min={BUDGET_RANGE.min}
                max={BUDGET_RANGE.max}
                step={0.5}
                value={budget}
                aria-describedby={`${ids}-budget-hint`}
                onChange={(e) => setBudget(e.target.value)}
              />
              <p id={`${ids}-budget-hint`}>
                {m.settings_budget_hint({ min: BUDGET_RANGE.min, max: BUDGET_RANGE.max })}
              </p>
            </div>
            <div className={FIELD}>
              <label htmlFor={`${ids}-limit`}>{m.settings_day_limit()}</label>
              <input
                id={`${ids}-limit`}
                name="dayLimit"
                className={`${CHECKED} w-32`}
                type="number"
                inputMode="decimal"
                enterKeyHint="done"
                min={DAY_LIMIT_RANGE.min}
                max={DAY_LIMIT_RANGE.max}
                step={0.5}
                value={limit}
                aria-describedby={`${ids}-limit-hint`}
                onChange={(e) => setLimit(e.target.value)}
              />
              <p id={`${ids}-limit-hint`}>
                {m.settings_day_limit_hint({ min: DAY_LIMIT_RANGE.min, max: DAY_LIMIT_RANGE.max })}
              </p>
            </div>
            <fieldset className={FIELD} aria-describedby={`${ids}-study-hint`}>
              <legend>{m.settings_study_time()}</legend>
              <StudyTimeEditor
                value={windows}
                fallback={defaultStudyHours(plan)}
                onChange={(next) => {
                  setWindows(next)
                  setMine(true)
                }}
              />
              {!kept && (
                <label className="flex items-center gap-2 text-[13.5px] text-ink">
                  <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />
                  {m.reschedule_save_study_time()}
                </label>
              )}
              <p id={`${ids}-study-hint`}>
                {!kept && <b className="font-medium text-ink">{m.settings_study_time_guess()} </b>}
                {m.settings_study_time_hint()}
              </p>
            </fieldset>
          </>
        )}
        {reminder && (
          <fieldset className={FIELD} aria-describedby={`${ids}-lead-hint`}>
            <legend>{m.settings_reminder()}</legend>
            <label className="flex items-center gap-2 text-[13.5px] text-ink max-md:min-h-11">
              <input type="checkbox" checked={reminding} onChange={(e) => setReminding(e.target.checked)} />
              {m.settings_reminders_on()}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {REMINDER_LEADS.map((minutes) => (
                <label
                  key={minutes}
                  className="inline-flex min-h-8 cursor-pointer items-center rounded-full border border-line-soft px-3 text-[13px] text-muted tabular-nums hover:text-ink has-checked:border-focus has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
                >
                  <input
                    type="radio"
                    name="lead"
                    className="sr-only"
                    value={minutes}
                    checked={lead === minutes}
                    onChange={() => setLead(minutes)}
                  />
                  {m.settings_minutes({ count: minutes })}
                </label>
              ))}
            </div>
            <p id={`${ids}-lead-hint`}>{m.settings_reminder_hint()}</p>
          </fieldset>
        )}
        {error && (
          <p className="text-[13px] text-today-ink" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  )
}
