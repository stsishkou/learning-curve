import { fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { nextDeadline, type Plan, type PlanChange } from '@lc/plan-domain'
import {
  catchUpScenarios,
  planOutlook,
  withMoves,
  type CatchUpScenario,
  type PlanOutlook,
} from '@lc/plan-domain/insights'
import { Button, Modal } from '@lc/ui'
import { useMemo, useState } from 'react'

import { useKept } from '../../../shared/lib'

interface Props {
  plan: Plan
  /** The parent owns it and sets it to false in `onClose` */
  open: boolean
  /** Minsk wall-clock ms; null before the clock is known */
  now: number | null
  /** Stores one change. Rejects with the reason when it cannot be stored: the dialog shows it */
  onChange: (change: PlanChange) => Promise<void>
  /** Opens the dialog that shifts the plan by a number of days, for a move none of the scenarios makes */
  onShift: () => void
  /** Present where the plan can be re-balanced: opens it for the course whose plan ends after its deadline */
  onRebalance?: ((calendar: string) => void) | undefined
  onClose: () => void
}

type Choice = CatchUpScenario['id'] | 'keep'
type Option = Omit<CatchUpScenario, 'id'> & { id: Choice; outlook: PlanOutlook }

/** How many of the sessions without room are named; the rest are counted */
const NAMED = 3

const TEXT: Record<Choice, { title: () => string; hint: () => string }> = {
  keep: { title: m.catchup_keep, hint: m.catchup_keep_hint },
  push: { title: m.catchup_push, hint: m.catchup_push_hint },
  squeeze: { title: m.catchup_squeeze, hint: m.catchup_squeeze_hint },
  pace: { title: m.catchup_pace, hint: m.catchup_pace_hint },
}

/**
 * Getting back on the plan after missed sessions, as a choice between whole scenarios. Each one is shown with
 * what it costs: the day the plan ends, the room left before the certificate deadline and the heaviest week.
 */
export function CatchUpDialog({ plan, open, now, onChange, onShift, onRebalance, onClose }: Props) {
  const kept = useKept(open ? now : null, () => true)
  return (
    kept.value && (
      <Scenarios
        key={kept.generation}
        plan={plan}
        now={kept.value}
        open={kept.open}
        onChange={onChange}
        onShift={onShift}
        onRebalance={onRebalance}
        onClose={onClose}
      />
    )
  )
}

function Scenarios({ plan, now, open, onChange, onShift, onRebalance, onClose }: Omit<Props, 'now'> & { now: number }) {
  const { keep, options } = useMemo(() => {
    const asIs: Option = { id: 'keep', moves: [], unplaced: [], outlook: planOutlook(plan, now) }
    const scenarios = catchUpScenarios(plan, now).map((scenario): Option => ({
      ...scenario,
      outlook: planOutlook(withMoves(plan, scenario.moves), now),
    }))
    return { keep: asIs, options: [asIs, ...scenarios] }
  }, [plan, now])
  const [choice, setChoice] = useState<Choice>(options[1]?.id ?? 'keep')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const chosen = options.find((option) => option.id === choice) ?? keep
  const budget = plan.meta.weeklyBudgetHours
  // План к цели of the course with the nearest deadline, as the plan stands: below 0 when it ends too late.
  const due = nextDeadline(plan, now)
  const margin = keep.outlook.deadlineMargin
  const late = due && margin !== null && margin < 0 ? { calendar: due.calendar, days: -margin } : null
  const lateName = late && (plan.calendars.find((c) => c.id === late.calendar)?.name ?? late.calendar)

  async function apply() {
    setBusy(true)
    try {
      await onChange({ type: 'events.move', moves: chosen.moves, paced: chosen.paced })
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
      size="wide"
      title={m.catchup_title()}
      closeLabel={m.close()}
      meta={
        options.length === 1
          ? late && lateName
            ? m.catchup_plan_late({ name: lateName, days: late.days })
            : m.catchup_nothing()
          : keep.outlook.missed
            ? m.catchup_hint({ count: keep.outlook.missed })
            : m.catchup_hint_pace()
      }
      footer={
        <>
          <Button
            className="mr-auto"
            onClick={() => {
              onClose()
              onShift()
            }}
          >
            {m.catchup_manual()}
          </Button>
          {late && onRebalance && (
            <Button
              onClick={() => {
                onClose()
                onRebalance(late.calendar)
              }}
            >
              {m.catchup_rebalance()}
            </Button>
          )}
          <Button onClick={onClose}>{m.cancel()}</Button>
          <Button primary disabled={busy || !chosen.moves.length} onClick={() => void apply()}>
            {m.catchup_apply()}
          </Button>
        </>
      }
      onClose={onClose}
    >
      <div className="mt-4 grid gap-2.5" role="radiogroup" aria-label={m.catchup_title()}>
        {options.map((option) => (
          <label
            key={option.id}
            className="grid cursor-pointer grid-cols-[auto_1fr] gap-x-3 rounded-xl border border-line px-3.5 py-3 has-checked:border-focus has-checked:bg-surface-2"
          >
            <input
              type="radio"
              name="catch-up"
              className="mt-1 accent-(--focus)"
              checked={choice === option.id}
              onChange={() => setChoice(option.id)}
            />
            <span className="min-w-0">
              <b className="block text-[0.90625rem] font-semibold">{TEXT[option.id].title()}</b>
              <span className="block text-[0.8125rem] text-muted">{TEXT[option.id].hint()}</span>
              <Numbers outlook={option.outlook} budget={budget} moved={option.moves.length} />
              {option.unplaced.length > 0 && (
                <span className="mt-1 block text-[0.78125rem] text-today-ink">
                  {m.catchup_unplaced({ count: option.unplaced.length })}
                  <span className="block text-muted">{namesOf(plan, option.unplaced)}</span>
                </span>
              )}
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p className="mt-2 text-[0.8125rem] text-today-ink" role="alert">
          {error}
        </p>
      )}
    </Modal>
  )
}

/** The titles of the first few sessions, and how many more there are. */
function namesOf(plan: Plan, uids: string[]): string {
  const titles = uids.slice(0, NAMED).map((uid) => plan.events.find((e) => e.uid === uid)?.title ?? uid)
  return [...titles, ...(uids.length > NAMED ? [m.and_more({ count: uids.length - NAMED })] : [])].join(' · ')
}

function Numbers({ outlook, budget, moved }: { outlook: PlanOutlook; budget: number; moved: number }) {
  const { finish, deadlineMargin: margin, peakWeek, overWeeks } = outlook
  const cell = 'rounded-lg bg-bg px-2.5 py-1.5'
  const label = 'block text-[0.75rem] text-muted'
  return (
    <span className="mt-2 grid grid-cols-2 gap-1.5 text-[0.8125rem] tabular-nums md:grid-cols-4">
      <span className={cell}>
        <span className={label}>{m.catchup_finish()}</span>
        {finish === null ? '—' : fmtDay(finish)}
      </span>
      <span className={cell}>
        <span className={label}>{m.catchup_deadline()}</span>
        {margin === null ? (
          '—'
        ) : margin < 0 ? (
          <span className="text-today-ink">▼ {m.catchup_late({ count: -margin })}</span>
        ) : (
          <span>✓ {m.catchup_spare({ count: margin })}</span>
        )}
      </span>
      <span className={cell}>
        <span className={label}>{m.catchup_peak()}</span>
        <span className={peakWeek > budget ? 'text-today-ink' : ''}>
          {fmtHours(peakWeek)}
          {overWeeks > 0 && ` · ${m.catchup_over({ count: overWeeks })}`}
        </span>
      </span>
      <span className={cell}>
        <span className={label}>{m.catchup_moved()}</span>
        {moved}
      </span>
    </span>
  )
}
