import { fmtNumber } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  AWAY_DEFAULTS,
  AWAY_KINDS,
  BUDGET_RANGE,
  DAY_LIMIT_RANGE,
  defaultStudyHours,
  nowMinsk,
  sameStudyTime,
  studyTimeOf,
  switchesOf,
  type AwayKind,
  type AwaySwitches,
  type Plan,
  type PlanChange,
  type StudyWindow,
} from '@lc/plan-domain'
import { outsideHours, studyHoursOffer } from '@lc/plan-domain/insights'
import { FIELD, INPUT } from '@lc/ui'
import { useEffect, useId, useMemo, useState, type SubmitEvent } from 'react'

import { REMINDER_LEADS } from '../../../shared/lib'
import { awayKindName, StudyTimeEditor, studyTimeProblem } from '../../../shared/ui'
import { StudyHoursHint } from './StudyHoursHint'

export interface SettingsFormProps {
  plan: Plan
  /** Present where the plan can be changed: stores the changes in order, rejecting with the reason */
  onApply?: ((changes: PlanChange[]) => Promise<void>) | undefined
  /**
   * Present where the browser can show reminders: whether they are on, how many minutes before a start they come,
   * and the setters. `toggle` asks the browser's leave when it switches them on
   */
  reminder?: { on: boolean; lead: number; setLead: (minutes: number) => void; toggle: () => void } | undefined
  /** Minsk wall-clock ms: the open sessions from then on are counted against the real hours */
  now?: number | undefined
  /** Shows the open sessions outside the study hours moved into them, before anything is stored */
  onIntoHours?: (() => void) | undefined
  /** For a Save button that stands outside the form */
  id: string
  /**
   * Present where a switch is answered on its own page: stores one change that applies at once, with the change that
   * takes it back and the words for the bar. Absent, a switch goes through `onApply`, whose host says what changed
   */
  onSwitch?: ((words: string, change: PlanChange, undo: PlanChange) => Promise<void>) | undefined
  /** Told while a save is on its way */
  onBusy: (busy: boolean) => void
  /** Told whether a field that waits for Save was changed */
  onDirty?: ((dirty: boolean) => void) | undefined
  /** After the changes are stored, or at once when there were none */
  onSaved: () => void
}

/** A switch shows what it was set to at once, and what is stored again whenever that changes, an undo included. */
function useStoredSwitch(stored: boolean): [boolean, (value: boolean) => void] {
  const [state, setState] = useState({ stored, value: stored })
  if (state.stored !== stored) setState({ stored, value: stored })
  return [state.value, (value) => setState({ stored, value })]
}

// Shown only once the person has left a field with a value out of range or submitted it.
const CHECKED = `${INPUT} user-invalid:border-today`

/**
 * The limits the plan keeps to and its reminders, as one form: they change when it is submitted. Its three switches
 * are not fields but changes, and apply at once (SET-switch-now).
 */
export function SettingsForm({
  id,
  plan,
  onApply,
  onSwitch,
  reminder,
  now,
  onIntoHours,
  onBusy,
  onDirty,
  onSaved,
}: SettingsFormProps) {
  const ids = useId()
  const { weeklyBudgetHours, dayLimit } = plan.meta
  const [budget, setBudget] = useState(String(weeklyBudgetHours))
  const [limit, setLimit] = useState(dayLimit === undefined ? '' : String(dayLimit))
  const [windows, setWindows] = useState<StudyWindow[]>(() => studyTimeOf(plan))
  const kept = Boolean(plan.meta.studyTime?.length)
  // Hours the plan does not keep are a guess that moves with the sessions: they become the person's only when the
  // person says so, by the tick or by changing them.
  const [mine, setMine] = useState(kept)
  const kindsOf = () => new Map(AWAY_KINDS.map((kind) => [kind, switchesOf({ kind }, plan.meta.away)]))
  const [away, setAway] = useState<ReadonlyMap<AwayKind, AwaySwitches>>(kindsOf)
  const [quiet, setQuiet] = useStoredSwitch(plan.meta.quiet === true)
  const [goodHours, setGoodHours] = useStoredSwitch(plan.meta.goodHours === true)
  const [streakShown, setStreakShown] = useStoredSwitch(plan.meta.streak?.off !== true)
  const [lead, setLead] = useState(reminder?.lead ?? 0)
  const [reminding, setReminding] = useState(reminder?.on ?? false)
  const [error, setError] = useState<string | null>(null)
  const dirty =
    onApply !== undefined &&
    (budget !== String(weeklyBudgetHours) ||
      limit !== (dayLimit === undefined ? '' : String(dayLimit)) ||
      (mine && (!kept || !sameStudyTime(windows, studyTimeOf(plan)))) ||
      [...away].some(([kind, set]) => {
        const before = kindsOf().get(kind)
        return before?.dayOff !== set.dayOff || before.study !== set.study
      }) ||
      (reminder !== undefined && (lead !== reminder.lead || reminding !== reminder.on)))
  useEffect(() => onDirty?.(dirty), [dirty, onDirty])

  async function flip(
    on: boolean,
    set: (value: boolean) => void,
    change: (on: boolean) => PlanChange,
    words: readonly [string, string],
  ) {
    set(on)
    setError(null)
    try {
      if (onSwitch) await onSwitch(words[on ? 0 : 1], change(on), change(!on))
      else await onApply?.([change(on)])
    } catch (err) {
      set(!on)
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    }
  }
  const offer = useMemo(() => studyHoursOffer(plan, now ?? nowMinsk()), [plan, now])
  const hoursKept = kept && sameStudyTime(windows, studyTimeOf(plan))
  const outside = useMemo(
    () =>
      kept || mine
        ? outsideHours({ ...plan, meta: { ...plan.meta, studyTime: windows } }, now ?? nowMinsk()).length
        : 0,
    [plan, windows, kept, mine, now],
  )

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
    const was = kindsOf()
    for (const [kind, set] of away) {
      const before = was.get(kind)
      if (!onApply || (before?.dayOff === set.dayOff && before.study === set.study)) continue
      const usual = AWAY_DEFAULTS[kind]
      const same = usual.dayOff === set.dayOff && usual.study === set.study
      changes.push({ type: 'plan.away', kind, switches: same ? null : set })
    }
    if (!onApply || !changes.length) {
      onSaved()
      return
    }
    onBusy(true)
    try {
      await onApply(changes)
      onSaved()
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    } finally {
      onBusy(false)
    }
  }

  return (
    <form id={id} className="grid gap-4" onSubmit={(e) => void submit(e)}>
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
              {m.settings_budget_hint({ min: fmtNumber(BUDGET_RANGE.min), max: fmtNumber(BUDGET_RANGE.max) })}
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
              {m.settings_day_limit_hint({ min: fmtNumber(DAY_LIMIT_RANGE.min), max: fmtNumber(DAY_LIMIT_RANGE.max) })}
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
            <StudyHoursHint
              offer={offer}
              windows={windows}
              budget={Number(budget) || weeklyBudgetHours}
              onUse={(next) => {
                setWindows(next)
                setMine(true)
              }}
            />
            {onIntoHours && outside > 0 && (
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.84375rem] text-ink" data-outside-hours>
                {m.into_hours_count({ count: outside })}
                {hoursKept ? (
                  <button type="button" className="hit font-semibold text-focus hover:underline" onClick={onIntoHours}>
                    {m.into_hours_go()}
                  </button>
                ) : (
                  <span className="text-muted">{m.into_hours_after_save()}</span>
                )}
              </p>
            )}
            {!kept && (
              <label className="flex items-center gap-2 text-[0.84375rem] text-ink">
                <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />
                {m.reschedule_save_study_time()}
              </label>
            )}
            <p id={`${ids}-study-hint`}>
              {!kept && <b className="font-medium text-ink">{m.settings_study_time_guess()} </b>}
              {m.settings_study_time_hint()}
            </p>
          </fieldset>
          <fieldset className={FIELD} aria-describedby={`${ids}-away-hint`} data-away-kinds>
            <legend>{m.settings_away()}</legend>
            <table className="w-full text-[0.84375rem] text-ink">
              <thead>
                <tr className="text-left text-[0.75rem] text-muted">
                  <th className="py-1 font-normal">{m.settings_away_kind()}</th>
                  <th className="py-1 font-normal">{m.away_day_off()}</th>
                  <th className="py-1 font-normal">{m.away_study()}</th>
                </tr>
              </thead>
              <tbody>
                {[...away].map(([kind, switches]) => {
                  const name = awayKindName(kind)
                  const set = (next: AwaySwitches) => setAway(new Map(away).set(kind, next))
                  return (
                    <tr key={kind}>
                      <th scope="row" className="py-1 text-left font-normal">
                        {name}
                      </th>
                      <td className="py-1">
                        <input
                          type="checkbox"
                          aria-label={m.settings_away_day_off({ kind: name })}
                          checked={switches.dayOff}
                          onChange={(e) => set({ ...switches, dayOff: e.target.checked })}
                        />
                      </td>
                      <td className="py-1">
                        <input
                          type="checkbox"
                          aria-label={m.settings_away_study({ kind: name })}
                          checked={switches.study}
                          onChange={(e) => set({ ...switches, study: e.target.checked })}
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <p id={`${ids}-away-hint`}>{m.settings_away_hint()}</p>
          </fieldset>
          <fieldset className={FIELD} aria-describedby={`${ids}-progress-hint`} data-progress>
            <legend>{m.settings_progress()}</legend>
            <label className="flex items-center gap-2 text-[0.84375rem] text-ink max-md:min-h-11">
              <input
                type="checkbox"
                checked={quiet}
                onChange={(e) =>
                  void flip(e.target.checked, setQuiet, (on) => ({ type: 'plan.quiet', on }), [
                    m.settings_quiet_on(),
                    m.settings_quiet_off(),
                  ])
                }
              />
              {m.settings_quiet()}
            </label>
            <label className="flex items-center gap-2 text-[0.84375rem] text-ink max-md:min-h-11">
              <input
                type="checkbox"
                checked={streakShown}
                onChange={(e) =>
                  void flip(e.target.checked, setStreakShown, (shown) => ({ type: 'plan.streak', shown }), [
                    m.settings_streak_on(),
                    m.settings_streak_off(),
                  ])
                }
              />
              {m.settings_streak_shown()}
            </label>
            <p id={`${ids}-progress-hint`}>
              {m.settings_quiet_hint()} {m.settings_streak_hint()} {m.settings_switch_now()}
            </p>
          </fieldset>
          <fieldset className={FIELD} aria-describedby={`${ids}-good-hours-hint`} data-good-hours>
            <legend>{m.settings_good_hours_legend()}</legend>
            <label className="flex items-center gap-2 text-[0.84375rem] text-ink max-md:min-h-11">
              <input
                type="checkbox"
                checked={goodHours}
                onChange={(e) =>
                  void flip(e.target.checked, setGoodHours, (on) => ({ type: 'plan.goodHours', on }), [
                    m.settings_good_hours_on(),
                    m.settings_good_hours_off(),
                  ])
                }
              />
              {m.settings_good_hours()}
            </label>
            <p id={`${ids}-good-hours-hint`}>{m.settings_good_hours_hint()}</p>
          </fieldset>
        </>
      )}
      {reminder && (
        <fieldset className={FIELD} aria-describedby={`${ids}-lead-hint`}>
          <legend>{m.settings_reminder()}</legend>
          <label className="flex items-center gap-2 text-[0.84375rem] text-ink max-md:min-h-11">
            <input type="checkbox" checked={reminding} onChange={(e) => setReminding(e.target.checked)} />
            {m.settings_reminders_on()}
          </label>
          <div className="flex flex-wrap gap-1.5">
            {REMINDER_LEADS.map((minutes) => (
              <label
                key={minutes}
                className="inline-flex min-h-8 cursor-pointer items-center rounded-full border border-line-soft px-3 text-[0.8125rem] text-muted tabular-nums hover:text-ink has-checked:border-focus has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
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
        <p className="text-[0.8125rem] text-today-ink" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}
