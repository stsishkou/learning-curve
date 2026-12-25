import { fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  CAPACITY_HOURS_RANGE,
  hm,
  weekBudget,
  weeklyHours,
  ymd,
  type Plan,
  type PlanChange,
  type WeekCapacity,
} from '@lc/plan-domain'
import { easeWeek } from '@lc/plan-domain/insights'
import { Button, INPUT } from '@lc/ui'
import { useId, useMemo, useState } from 'react'

const SHARES = [0.25, 0.5, 0.75] as const

/** A week's capacity in words: its share of the usual hours, or its hours. */
export const capacityText = (capacity: WeekCapacity): string =>
  'share' in capacity ? m.week_cap_share({ percent: Math.round(capacity.share * 100) }) : fmtHours(capacity.hours)

interface Props {
  plan: Plan
  /** Monday of the week, Minsk wall-clock ms */
  week: number
  /** The moment the week is read from; sessions already past stay where they are */
  now: number | null
  /** Present where the plan can be changed: stores the changes in order, rejecting with the reason */
  onApply: ((changes: PlanChange[]) => Promise<void>) | undefined
}

/**
 * Lowers one week to a share of its hours, or to hours (CAP-week-fraction), and shows what that moves out of it before
 * it is stored (CAP-week-moves). A week only ever goes down: the person never gets a plan that makes the hours up.
 */
export function WeekCapacityEditor({ plan, week, now, onApply }: Props) {
  const id = useId()
  const [choice, setChoice] = useState<WeekCapacity | null>(null)
  const [hours, setHours] = useState('')
  const [move, setMove] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const lowered = plan.meta.weekCapacity?.[ymd(week)]
  const eased = useMemo(
    () => (choice && now !== null ? easeWeek(plan, week, choice, now) : null),
    [plan, week, choice, now],
  )
  const usual = weekBudget(plan, week)

  async function store(changes: PlanChange[]) {
    if (!onApply) return
    setBusy(true)
    setError('')
    try {
      await onApply(changes)
      setChoice(null)
      setHours('')
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(false)
    }
  }

  const typed = Number(hours.replace(',', '.'))
  const typedOk = hours.trim() !== '' && Number.isFinite(typed) && typed >= 0 && typed <= CAPACITY_HOURS_RANGE.max
  const chosen = (c: WeekCapacity) =>
    choice !== null &&
    ('share' in c ? 'share' in choice && choice.share === c.share : 'hours' in choice && choice.hours === c.hours)

  return (
    <section aria-labelledby={`${id}-t`} className="grid gap-2 text-[0.8125rem]" data-week-capacity>
      <h4 id={`${id}-t`} className="text-[0.75rem] font-semibold text-muted">
        {m.week_cap_title()}
      </h4>
      <p className="text-[0.75rem] text-muted">{m.week_cap_hint()}</p>
      {lowered && (
        <p data-week-lowered className="text-ink">
          {m.week_cap_now({ capacity: `${capacityText(lowered)} · ${fmtHours(usual)}` })}
        </p>
      )}
      {onApply && (
        <>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={m.week_cap_title()}>
            {SHARES.map((share) => (
              <Button
                key={share}
                className="aria-pressed:border-ink aria-pressed:font-semibold"
                aria-pressed={chosen({ share })}
                disabled={busy}
                onClick={() => setChoice({ share })}
              >
                {capacityText({ share })}
              </Button>
            ))}
            <label className="flex items-center gap-1.5 text-muted">
              {m.week_cap_hours()}
              <input
                className={`${INPUT} w-20`}
                inputMode="decimal"
                value={hours}
                aria-invalid={hours !== '' && !typedOk}
                onChange={(e) => setHours(e.target.value)}
              />
            </label>
            <Button disabled={busy || !typedOk} onClick={() => setChoice({ hours: Math.round(typed * 2) / 2 })}>
              {m.week_cap_choose()}
            </Button>
          </div>
          {choice && eased && (
            <div className="grid gap-1.5 rounded-lg bg-surface-2 px-2.5 py-2" data-week-capacity-preview>
              {eased.over <= 1e-9 ? (
                <p>{m.week_cap_fits()}</p>
              ) : (
                <>
                  <p>{m.week_cap_over({ hours: fmtHours(eased.over), count: eased.moves.length })}</p>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={move} onChange={(e) => setMove(e.target.checked)} />
                    {m.week_cap_move()}
                  </label>
                  {move && (
                    <ul className="grid gap-1">
                      {eased.moves.map(({ event, s }) => (
                        <li key={`${event.uid}-${event.s}`} className="flex items-baseline gap-2 tabular-nums">
                          <span className="text-muted">
                            {fmtShort(event.s)} {hm(event.s)} →
                          </span>
                          <b className="font-semibold">
                            {fmtShort(s)} {hm(s)}
                          </b>
                          <span className="min-w-0 font-sans">{event.title}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {move && eased.unplaced.length > 0 && (
                    <p className="text-muted">
                      {m.week_cap_nowhere({ titles: eased.unplaced.map((e) => e.title).join(', ') })}
                    </p>
                  )}
                </>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  primary
                  disabled={busy}
                  onClick={() => void store(move ? eased.changes : eased.changes.slice(0, 1))}
                >
                  {m.week_cap_set()}
                </Button>
                <Button onClick={() => setChoice(null)}>{m.cancel()}</Button>
              </div>
            </div>
          )}
          {lowered && (
            <div>
              <Button
                disabled={busy}
                onClick={() => void store([{ type: 'week.capacity', week: ymd(week), capacity: null }])}
              >
                {m.week_cap_clear()}
              </Button>
            </div>
          )}
          {error && (
            <p role="alert" className="text-today-ink">
              {error}
            </p>
          )}
        </>
      )}
      <p className="sr-only">
        {fmtHours(weeklyHours(plan)[ymd(week)] ?? 0)} {m.budget_of({ budget: fmtHours(usual) })}
      </p>
    </section>
  )
}
