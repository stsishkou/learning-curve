import { dowShort, fmtDuration } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  DAY,
  HOUR,
  PERSONAL_CALENDAR,
  parseLocal,
  startOfDay,
  toLocalString,
  weekday,
  weeklyRule,
  ymd,
  type PlanChange,
} from '@lc/plan-domain'
import { Button, FIELD, INPUT, Modal } from '@lc/ui'
import { useId, useState, type SubmitEvent } from 'react'

import { useKept } from '../../../shared/lib'
import { RoutineCounts, TimeField } from '../../../shared/ui'

interface Props {
  /** Minsk wall-clock ms; null before the clock is known */
  now: number | null
  open: boolean
  /** Stores the changes in order. Rejects with the reason when they cannot be stored: the dialog shows it */
  onApply: (changes: PlanChange[]) => Promise<void>
  onClose: () => void
}

const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0]
const A_SUNDAY = parseLocal('2026-11-22T00:00')
const LENGTHS = [30, 45, 60, 90, 120]
const CHIP =
  'rounded-lg border border-line bg-surface-2 px-2.5 py-1.5 text-[0.8125rem] text-muted transition-colors duration-150 hover:text-ink max-md:min-h-11 max-md:px-1 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-bg'

/** The first day on or after `from` (wall-clock ms) that falls on one of `days`. */
function firstDay(from: number, days: readonly number[]): string {
  const day = startOfDay(from)
  for (let i = 0; i < 7; i++) {
    if (days.includes(weekday(day + i * DAY))) return ymd(day + i * DAY)
  }
  return ymd(day)
}

/** A routine in a few fields: a name, its days, the hour, the length, and whether its hours count (RTN-form). */
export function RoutineDialog({ open, ...form }: Props) {
  const kept = useKept(open ? true : null, () => true)
  return kept.value && <RoutineForm key={kept.generation} open={kept.open} {...form} />
}

function RoutineForm({ now, open, onApply, onClose }: Props) {
  const ids = useId()
  const formId = useId()
  const [title, setTitle] = useState('')
  const [days, setDays] = useState<number[]>([])
  const [from, setFrom] = useState('07:00')
  const [minutes, setMinutes] = useState(60)
  const [counts, setCounts] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    if (!title.trim()) {
      setError(m.error_title_required())
      return
    }
    if (!days.length) {
      setError(m.routine_days_error())
      return
    }
    const start = `${firstDay(now ?? Date.now(), days)}T${from}`
    setBusy(true)
    try {
      await onApply([
        {
          type: 'event.add',
          event: {
            calendar: PERSONAL_CALENDAR,
            title: title.trim(),
            start,
            end: toLocalString(parseLocal(start) + (minutes * HOUR) / 60),
            description: '',
            availability: 'busy',
            kind: 'routine',
            ...(counts ? { counts: true } : {}),
            rrule: weeklyRule(days),
          },
        },
      ])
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
      title={m.routine_new()}
      closeLabel={m.close()}
      footer={
        <>
          <Button type="button" onClick={onClose}>
            {m.cancel()}
          </Button>
          <Button primary type="submit" form={formId} disabled={busy}>
            {m.routine_add()}
          </Button>
        </>
      }
      onClose={onClose}
    >
      <form id={formId} className="grid gap-3" onSubmit={(e) => void submit(e)}>
        <div className={FIELD}>
          <label htmlFor={`${ids}-name`}>{m.routine_name()}</label>
          <input
            id={`${ids}-name`}
            className={INPUT}
            value={title}
            maxLength={80}
            data-autofocus
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div className={FIELD}>
          <span>{m.repeat_days()}</span>
          <div
            role="group"
            aria-label={m.repeat_days()}
            className="grid grid-cols-7 gap-1 md:flex md:flex-wrap md:gap-1.5"
          >
            {MONDAY_FIRST.map((day) => (
              <button
                key={day}
                type="button"
                className={CHIP}
                aria-pressed={days.includes(day)}
                onClick={() => setDays(days.includes(day) ? days.filter((d) => d !== day) : [...days, day])}
              >
                {dowShort(A_SUNDAY + day * DAY)}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className={FIELD}>
            <span>{m.field_start()}</span>
            <TimeField aria-label={m.field_start_time()} value={from} required onChange={setFrom} />
          </div>
          <div className={FIELD}>
            <label htmlFor={`${ids}-length`}>{m.routine_length()}</label>
            <select
              id={`${ids}-length`}
              className={INPUT}
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
            >
              {LENGTHS.map((length) => (
                <option key={length} value={length}>
                  {fmtDuration(length * 60_000)}
                </option>
              ))}
            </select>
          </div>
        </div>
        <RoutineCounts checked={counts} disabled={busy} onChange={setCounts} />
        {error && (
          <p role="alert" className="text-[0.8125rem] text-today-ink">
            {error}
          </p>
        )}
      </form>
    </Modal>
  )
}
