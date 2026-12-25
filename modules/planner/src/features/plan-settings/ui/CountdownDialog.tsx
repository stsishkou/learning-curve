import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  deadlineChange,
  deadlineOf,
  examOf,
  isSession,
  nextDeadline,
  parseLocal,
  type Plan,
  type PlanChange,
} from '@lc/plan-domain'
import { Button, FIELD, INPUT, Modal } from '@lc/ui'
import { useId, useState, type SubmitEvent } from 'react'

import { useKept } from '../../../shared/lib'
import { DateField } from '../../../shared/ui'

interface Props {
  plan: Plan
  /** Minsk wall-clock ms; null before the clock is known */
  now: number | null
  open: boolean
  /** Stores the changes in order. Rejects with the reason when they cannot be stored: the dialog shows it */
  onApply: (changes: PlanChange[]) => Promise<void>
  onClose: () => void
}

const dayText = (day: string) => fmtDay(parseLocal(`${day}T00:00`))

/** Which deadline the days on the plan count to, and the day of that course's deadline. */
export function CountdownDialog({ open, ...form }: Props) {
  const kept = useKept(open ? true : null, () => true)
  return kept.value && <CountdownForm key={kept.generation} open={kept.open} {...form} />
}

function CountdownForm({ plan, now, open, onApply, onClose }: Props) {
  const ids = useId()
  const formId = useId()
  const named = plan.meta.countdown
  const chosen = named !== undefined && plan.calendars.some((c) => c.id === named) ? named : ''
  // '' counts to the nearest deadline of any course.
  const [target, setTarget] = useState(chosen)
  const [day, setDay] = useState(() => (chosen ? (deadlineOf(plan, chosen) ?? '') : ''))
  const stored = chosen ? examOf(plan, chosen) : null
  const [exam, setExam] = useState(stored !== null)
  // '' keeps the margin the plan would pick (a tenth of the course's span, at least a week).
  const [margin, setMargin] = useState(stored ? String(stored.margin) : '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // The personal calendars have no sessions to finish by a day.
  const courses = plan.calendars.filter((c) =>
    plan.events.some((e) => e.calendar === c.id && (isSession(e) || e.kind === 'milestone')),
  )
  const nearest = nextDeadline(plan, now ?? 0)
  const nearestName = nearest && plan.calendars.find((c) => c.id === nearest.calendar)?.name

  function choose(id: string) {
    setTarget(id)
    setDay(id ? (deadlineOf(plan, id) ?? '') : '')
    const was = id ? examOf(plan, id) : null
    setExam(was !== null)
    setMargin(was ? String(was.margin) : '')
  }

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    const changes: PlanChange[] = []
    if (target !== chosen) changes.push({ type: 'plan.countdown', calendar: target || null })
    const deadline = target ? deadlineChange(plan, target, day || null) : null
    if (deadline) changes.push(deadline)
    const was = target ? examOf(plan, target) : null
    const asked = Number.parseInt(margin, 10)
    if (target && day && exam && (was === null || (Number.isInteger(asked) && asked !== was.margin))) {
      changes.push({ type: 'calendar.exam', id: target, exam: Number.isInteger(asked) ? { margin: asked } : {} })
    } else if (target && day && !exam && was !== null) {
      changes.push({ type: 'calendar.exam', id: target, exam: null })
    }
    if (!changes.length) {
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
      title={m.countdown_title()}
      closeLabel={m.close()}
      meta={m.countdown_hint()}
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
      <form id={formId} className="grid gap-3" onSubmit={(e) => void submit(e)}>
        <div className={FIELD}>
          <label htmlFor={`${ids}-target`}>{m.countdown_target()}</label>
          <select id={`${ids}-target`} className={INPUT} value={target} onChange={(e) => choose(e.target.value)}>
            <option value="">{m.countdown_nearest()}</option>
            {courses.map((c) => {
              const deadline = deadlineOf(plan, c.id)
              return (
                <option key={c.id} value={c.id}>
                  {deadline
                    ? m.countdown_option({ name: c.name, date: dayText(deadline) })
                    : m.countdown_option_none({ name: c.name })}
                </option>
              )
            })}
          </select>
        </div>
        {target ? (
          <div className={FIELD}>
            <span id={`${ids}-day`}>{m.countdown_deadline()}</span>
            <div className="flex flex-wrap items-center gap-2">
              <DateField
                className="min-w-0 flex-1"
                aria-labelledby={`${ids}-day`}
                aria-describedby={`${ids}-day-hint`}
                value={day}
                onChange={setDay}
              />
              {day && (
                <Button type="button" onClick={() => setDay('')}>
                  {m.countdown_remove()}
                </Button>
              )}
            </div>
            <p id={`${ids}-day-hint`}>{m.countdown_deadline_hint()}</p>
          </div>
        ) : (
          <p className="text-[0.84375rem] text-muted">
            {nearest && nearestName
              ? m.countdown_nearest_now({ name: nearestName, date: dayText(nearest.day) })
              : m.countdown_none_ahead()}
          </p>
        )}
        {target && day ? (
          <div className="grid gap-3">
            <div className={FIELD}>
              <label htmlFor={`${ids}-kind`}>{m.exam_kind_label()}</label>
              <select
                id={`${ids}-kind`}
                className={INPUT}
                value={exam ? 'exam' : 'finish'}
                onChange={(e) => setExam(e.target.value === 'exam')}
              >
                <option value="finish">{m.exam_kind_finish()}</option>
                <option value="exam">{m.exam_kind_exam()}</option>
              </select>
            </div>
            {exam && (
              <div className={FIELD}>
                <label htmlFor={`${ids}-margin`}>{m.exam_margin()}</label>
                <input
                  id={`${ids}-margin`}
                  className={INPUT}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={60}
                  value={margin}
                  placeholder={stored ? undefined : '7'}
                  onChange={(e) => setMargin(e.target.value)}
                />
              </div>
            )}
          </div>
        ) : null}
        {error && (
          <p className="text-[0.8125rem] text-today-ink" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  )
}
