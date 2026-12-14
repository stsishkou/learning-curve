import { fmtDay, fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  addDays,
  deadlineChange,
  deadlineOf,
  parseLocal,
  sameStudyTime,
  shiftTargets,
  type Plan,
  type PlanChange,
  type StudyWindow,
} from '@lc/plan-domain'
import { previewUpdate } from '@lc/plan-domain/protocol'
import {
  currentRhythm,
  defaultStudyHours,
  gainOf,
  movingSessions,
  nearestRhythm,
  rebalanceChange,
  studyTimeOf,
  type MoveCause,
  type RebalanceAnswer,
  type RebalanceOption,
  type RebalanceReason,
  type RebalanceReport,
  type RebalanceRequest,
} from '@lc/plan-domain/rebalance'
import { Button, FIELD, INPUT, Modal, Segmented } from '@lc/ui'
import { useId, useMemo, useState, type SubmitEvent } from 'react'

import { useKept } from '../../../shared/lib'
import {
  DateField,
  PlanDiffList,
  RuleWarningList,
  StudyTimeEditor,
  studyTimeProblem,
  studyTimeText,
} from '../../../shared/ui'
import { finishByRequest } from '../model/finish-by-request'
import { useRebalance, type Rebalance } from '../model/use-rebalance'
import { CalendarPicker } from './CalendarPicker'

interface Props {
  plan: Plan
  /** The first day to move, `YYYY-MM-DD`; null keeps the dialog closed */
  from: string | null
  /** Stores the changes in order, all or none. Rejects with the reason when they cannot be stored: the dialog shows it */
  onApply: (changes: PlanChange[]) => Promise<void>
  /**
   * Present where the calendar can show a change before it is stored: takes the changes the dialog would store,
   * and the dialog closes
   */
  onShow?: ((changes: PlanChange[]) => void) | undefined
  /** Works out a re-balance of one calendar; without it the dialog only moves */
  rebalance?: Rebalance | undefined
  /** What the dialog opens with, as a drag on the timeline asked */
  preset?: ReschedulePreset | undefined
  onClose: () => void
}

/** A calendar and a mode to open with: days to move by, or the day to finish by. Days are `YYYY-MM-DD`. */
export type ReschedulePreset =
  | { calendar: string; mode: 'move'; days?: number | undefined }
  | { calendar: string; mode: 'rebalance'; finishBy?: string | undefined }

type Mode = 'move' | 'rebalance'
/** What a re-balance follows: a rhythm, or a day to finish by */
type Aim = 'rhythm' | 'finish'

const RHYTHM_OPTIONS = [
  { key: '1/3', perDay: 1 / 3, label: () => m.reschedule_rhythm_1_3() },
  { key: '1/2', perDay: 1 / 2, label: () => m.reschedule_rhythm_1_2() },
  { key: '1', perDay: 1, label: () => m.reschedule_rhythm_1() },
  { key: '3/2', perDay: 3 / 2, label: () => m.reschedule_rhythm_3_2() },
  { key: '2', perDay: 2, label: () => m.reschedule_rhythm_2() },
  { key: '3', perDay: 3, label: () => m.reschedule_rhythm_3() },
] as const
type Rhythm = (typeof RHYTHM_OPTIONS)[number]['key']

const dayOf = (ymd: string) => parseLocal(`${ymd}T00:00`)

/** The offered rhythm nearest to how fast the course goes now, `1` when that is not known */
function rhythmNow(plan: Plan, calendar: string | undefined, from: string): Rhythm {
  const now = calendar ? currentRhythm(plan, calendar, from) : null
  const nearest = now === null ? 1 : nearestRhythm(now)
  return RHYTHM_OPTIONS.find((p) => p.perDay === nearest)?.key ?? '1'
}
const LABELS = {
  added: (count: number) => m.ai_added({ count }),
  removed: (count: number) => m.ai_removed({ count }),
  changed: (count: number) => m.reschedule_list({ count }),
}
const CHECK = 'flex items-center gap-2 text-[13.5px] text-ink'
const HINT = 'text-[12.5px] text-muted'

/**
 * Reschedules the open sessions from a day on: moves them by days and hours, in every calendar or in those picked, or
 * re-balances one calendar at a rhythm or towards its deadline, with the result worked out on the host and shown
 * before anything is stored.
 */
export function RescheduleDialog({ from, ...rest }: Props) {
  const kept = useKept(from, (a, b) => a === b)
  return kept.value !== null && <RescheduleForm key={kept.generation} from={kept.value} open={kept.open} {...rest} />
}

function RescheduleForm({
  plan,
  from: initial,
  open,
  onApply,
  onShow,
  rebalance,
  preset,
  onClose,
}: Omit<Props, 'from'> & { from: string; open: boolean }) {
  const ids = useId()
  const formId = useId()
  const [calendars, setCalendars] = useState<string[]>(preset ? [preset.calendar] : [])
  const [from, setFrom] = useState(initial)
  const [deadline, setDeadline] = useState(() => (preset ? (deadlineOf(plan, preset.calendar) ?? '') : ''))
  const [mode, setMode] = useState<Mode>(preset?.mode === 'rebalance' && rebalance ? 'rebalance' : 'move')
  const [days, setDays] = useState(preset?.mode === 'move' ? (preset.days ?? 7) : 7)
  const [hours, setHours] = useState(0)
  const [moveDeadline, setMoveDeadline] = useState(true)
  // From the course's own rhythm, so that each other choice reads as faster or slower than now.
  const [rhythm, setRhythm] = useState<Rhythm>(() => rhythmNow(plan, preset?.calendar, initial))
  // null follows the Deadline field, the day before it, or else the course's last session.
  const [finishBy, setFinishBy] = useState(preset?.mode === 'rebalance' ? (preset.finishBy ?? null) : null)
  const [aim, setAim] = useState<Aim>(
    preset?.mode === 'rebalance' && preset.finishBy !== undefined ? 'finish' : 'rhythm',
  )
  const [windows, setWindows] = useState<StudyWindow[]>(() => studyTimeOf(plan))
  const [keepOutside, setKeepOutside] = useState(false)
  const [saveHours, setSaveHours] = useState(false)
  // The request the options were asked for with the button: another request has to be asked about again.
  const [compared, setCompared] = useState('')
  const [overBudget, setOverBudget] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const rebalancing = mode === 'rebalance' && rebalance !== undefined
  // A deadline and a re-balance belong to one course.
  const [calendar = ''] = calendars.length === 1 ? calendars : []
  // A deadline on or before the first day cannot be aimed at: it is kept, but not sent.
  const due = deadline > from ? deadline : ''
  const lastDay = calendar ? (movingSessions(plan, { calendar, from }).at(-1)?.start.slice(0, 10) ?? '') : ''
  const finish = finishBy ?? (deadline ? addDays(deadline, -1) : lastDay)
  const finishable = finish !== '' && finish >= from
  const perDay = RHYTHM_OPTIONS.find((p) => p.key === rhythm)?.perDay ?? 1
  const known = calendar !== '' && currentRhythm(plan, calendar, from) !== null
  const nowLabel = known
    ? (RHYTHM_OPTIONS.find((p) => p.key === rhythmNow(plan, calendar, from))?.label() ?? null)
    : null
  // Hours the plan keeps, or changed here, are the person's: sessions outside them go in. The rest is a guess from
  // where the sessions stand, and judges none of them.
  const kept = Boolean(plan.meta.studyTime?.length)
  const edited = !sameStudyTime(windows, studyTimeOf(plan))
  const stated = kept || edited
  const intoHours = stated && !keepOutside
  const request = useMemo<RebalanceRequest | null>(() => {
    if (!rebalancing || !calendar || !from || studyTimeProblem(windows)) return null
    if (aim === 'rhythm') {
      return {
        calendar,
        from,
        deadline: due || undefined,
        target: { mode: 'rhythm', perDay },
        overBudget,
        windows,
        ...(intoHours ? { intoHours } : {}),
      }
    }
    return finishable
      ? finishByRequest(plan, { calendar, from, finishBy: finish, overBudget, windows, intoHours })
      : null
  }, [plan, rebalancing, calendar, from, due, aim, finish, finishable, perDay, overBudget, windows, intoHours])
  const outcome = useRebalance(rebalance, plan, request, open)
  const { result } = outcome
  // A goal that is not met asks by itself what would meet it; one that is met, only when the person asks.
  const short = result !== null && !outcome.working && (result.report.unplaced > 0 || result.report.late > 0)
  const comparing = request !== null && (short || compared === JSON.stringify(request))
  const more = useRebalance(rebalance, plan, comparing ? request : null, open, true)
  const notes = useMemo(
    () =>
      Object.fromEntries(Object.entries(result?.report.causes ?? {}).map(([uid, cause]) => [uid, causeText(cause)])),
    [result],
  )
  const moves = useMemo<PlanChange | null>(
    () => (result ? rebalanceChange(result, calendar) : null),
    [result, calendar],
  )

  const count = shiftTargets(plan, { calendars: calendars.length ? calendars : undefined, from }).length
  const shifting = count > 0 && (days !== 0 || hours !== 0)
  const hasDeadline = plan.events.some(
    (e) => e.kind === 'milestone' && (!calendars.length || calendars.includes(e.calendar)),
  )
  // A deadline goes with the days of a move, as one shift; any other deadline is a step of its own.
  const canFollow = !rebalancing && shifting && days !== 0 && hasDeadline
  const follows = canFollow && moveDeadline
  const stored = calendar ? deadlineOf(plan, calendar) : null
  const deadlineStep = calendar && !follows ? deadlineChange(plan, calendar, deadline || null) : null
  const shift = useMemo<PlanChange>(
    () => ({
      type: 'events.shift',
      ...(calendars.length ? { calendars } : {}),
      from,
      ...(days ? { days } : {}),
      ...(hours ? { hours } : {}),
      ...(follows ? { deadlines: true } : {}),
    }),
    [calendars, from, days, hours, follows],
  )
  const step = rebalancing ? moves : shifting ? shift : null
  const preview = useMemo(() => (step ? previewUpdate(plan, [step]) : null), [plan, step])
  const warnings = preview?.warnings ?? []
  const moved = preview && preview.diff.changed.length > 0 && (
    <PlanDiffList
      diff={preview.diff}
      after={preview.after}
      before={plan}
      labels={LABELS}
      notes={rebalancing ? notes : undefined}
    />
  )

  /** Takes the room an option adds, for this re-balance: the plan's own study time and budget stay as they are. */
  function use(option: RebalanceOption) {
    setWindows(option.request.windows)
    setOverBudget(option.request.overBudget)
  }
  const hoursStep: PlanChange | null =
    rebalancing && saveHours && (edited || !kept) && !studyTimeProblem(windows)
      ? { type: 'plan.studyTime', windows }
      : null
  // A re-balance that buys nothing is still the person's to take, but it is not what the dialog leads with.
  const gainless =
    rebalancing && result !== null && !outcome.working && gainOf(result.report).kind === 'none' && hoursStep === null
  const ready = rebalancing
    ? request !== null &&
      !outcome.working &&
      result?.report.unplaced === 0 &&
      (moves !== null || deadlineStep !== null || hoursStep !== null)
    : shifting || deadlineStep !== null

  function chooseCalendars(next: string[]) {
    const [only] = next.length === 1 ? next : []
    setCalendars(next)
    setDeadline(only ? (deadlineOf(plan, only) ?? '') : '')
    setMoveDeadline(true)
    setRhythm(rhythmNow(plan, only, from))
    setFinishBy(null)
  }

  function fill(byDays: number, byHours: number) {
    setDays(byDays)
    setHours(byHours)
  }

  const changesNow = () =>
    [hoursStep, deadlineStep, rebalancing ? moves : shifting ? shift : null].filter((change) => change !== null)

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    const changes = changesNow()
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
      size="wide"
      title={m.reschedule()}
      closeLabel={m.close()}
      meta={m.reschedule_hint()}
      footer={
        <>
          <Button type="button" onClick={onClose}>
            {m.cancel()}
          </Button>
          {onShow && (
            <Button
              type="button"
              disabled={busy || !ready}
              onClick={() => {
                onShow(changesNow())
                onClose()
              }}
            >
              {m.reschedule_show()}
            </Button>
          )}
          <Button primary={!gainless} type="submit" form={formId} disabled={busy || !ready}>
            {m.reschedule_apply()}
          </Button>
        </>
      }
      onClose={onClose}
    >
      <form id={formId} className="grid gap-3" onSubmit={(e) => void submit(e)}>
        {/* Above the calendars: a re-balance takes one of them, a move takes several. */}
        {rebalance && (
          <div>
            <Segmented
              label={m.reschedule_mode()}
              value={mode}
              options={[
                { value: 'move', label: m.reschedule_move() },
                { value: 'rebalance', label: m.reschedule_rebalance() },
              ]}
              onChange={setMode}
            />
          </div>
        )}
        <CalendarPicker calendars={plan.calendars} value={calendars} single={rebalancing} onChange={chooseCalendars} />
        <div className="grid items-start gap-3 md:grid-cols-2">
          <DateField className={FIELD} label={m.shift_from()} value={from} required onChange={setFrom} />
          {calendar && (
            <div className="grid gap-1">
              <DateField
                className={FIELD}
                label={m.reschedule_deadline()}
                value={follows && stored ? addDays(stored, days) : deadline}
                min={from}
                aria-describedby={`${ids}-deadline`}
                onChange={(next) => {
                  setDeadline(next)
                  setMoveDeadline(false)
                }}
              />
              <p id={`${ids}-deadline`} className={HINT}>
                {m.reschedule_deadline_hint()}
              </p>
            </div>
          )}
        </div>
        {rebalancing ? (
          calendar ? (
            <>
              <div>
                <Segmented
                  label={m.reschedule_aim()}
                  value={aim}
                  options={[
                    { value: 'rhythm', label: m.reschedule_rhythm() },
                    { value: 'finish', label: m.reschedule_finish_by() },
                  ]}
                  onChange={setAim}
                />
              </div>
              {aim === 'rhythm' ? (
                <div className="grid gap-1 text-[13px] text-muted">
                  {nowLabel && <span>{m.reschedule_rhythm_now({ rhythm: nowLabel })}</span>}
                  {/* On a narrow screen the rhythms scroll sideways rather than squeeze their labels onto several lines. */}
                  <div className="-mx-1 overflow-x-auto px-1 pb-1">
                    <div className="w-max">
                      <Segmented
                        label={m.reschedule_rhythm()}
                        value={rhythm}
                        options={RHYTHM_OPTIONS.map((p) => ({ value: p.key, label: p.label() }))}
                        onChange={setRhythm}
                      />
                    </div>
                  </div>
                  <p className={HINT}>{m.reschedule_rhythm_hint()}</p>
                </div>
              ) : (
                <div className="grid gap-1">
                  <DateField
                    className={`${FIELD} justify-items-start`}
                    label={m.reschedule_finish_by()}
                    value={finish}
                    min={from}
                    aria-describedby={`${ids}-finish`}
                    onChange={(next) => setFinishBy(next || null)}
                  />
                  <p id={`${ids}-finish`} className={HINT}>
                    {m.reschedule_finish_hint()}
                  </p>
                </div>
              )}
              <details className="rounded-xl border border-line-soft px-3 py-2">
                <summary className="cursor-pointer text-[13.5px] font-medium">
                  {m.reschedule_study_time({ text: studyTimeText(windows) || '—' })}
                </summary>
                <div className="mt-2 grid gap-2">
                  <StudyTimeEditor value={windows} fallback={defaultStudyHours(plan)} onChange={setWindows} />
                  <p className={HINT}>{stated ? m.reschedule_study_time_hint() : m.reschedule_study_time_guess()}</p>
                  {(edited || !kept) && (
                    <label className={CHECK}>
                      <input type="checkbox" checked={saveHours} onChange={(e) => setSaveHours(e.target.checked)} />
                      {m.reschedule_save_study_time()}
                    </label>
                  )}
                  {stated && (
                    <label className={CHECK}>
                      <input type="checkbox" checked={keepOutside} onChange={(e) => setKeepOutside(e.target.checked)} />
                      {m.reschedule_keep_outside()}
                    </label>
                  )}
                </div>
              </details>
              {studyTimeProblem(windows) && (
                <p className="text-[13px] text-today-ink" role="alert">
                  {studyTimeProblem(windows)}
                </p>
              )}
              <label className={CHECK}>
                <input type="checkbox" checked={overBudget} onChange={(e) => setOverBudget(e.target.checked)} />
                {m.reschedule_over_budget({ hours: plan.meta.weeklyBudgetHours })}
              </label>
              {request && <Summary {...outcome} />}
              {request && result && !outcome.working && (
                <Options
                  answer={comparing ? more.result : null}
                  working={comparing && more.working}
                  base={result.report}
                  budget={plan.meta.weeklyBudgetHours}
                  // A course spread up to a day ends on that day whatever room it gets: there is nothing sooner to ask for.
                  canAsk={aim === 'rhythm'}
                  onAsk={() => setCompared(JSON.stringify(request))}
                  onUse={use}
                />
              )}
              {moved}
              <RuleWarningList warnings={warnings} />
            </>
          ) : (
            <p className="text-[13.5px] text-muted" role="status">
              {m.reschedule_need_calendar()}
            </p>
          )
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <label className={FIELD}>
                {m.shift_days()}
                <input
                  className={INPUT}
                  type="number"
                  min={-366}
                  max={366}
                  step={1}
                  value={days}
                  required
                  onChange={(e) => setDays(Math.trunc(Number(e.target.value)))}
                />
              </label>
              <label className={FIELD}>
                {m.reschedule_hours()}
                <input
                  className={INPUT}
                  type="number"
                  min={-23.5}
                  max={23.5}
                  step={0.5}
                  value={hours}
                  required
                  onChange={(e) => setHours(Math.round(Number(e.target.value) * 2) / 2)}
                />
              </label>
            </div>
            {canFollow && (
              <label className="flex items-center gap-2 text-[13.5px]">
                <input
                  type="checkbox"
                  checked={moveDeadline}
                  onChange={(e) => {
                    setMoveDeadline(e.target.checked)
                    // The field goes back to the plan's deadline, so that ticking it moves that one.
                    if (e.target.checked) setDeadline(stored ?? '')
                  }}
                />
                {m.timeline_deadline_moves()}
              </label>
            )}
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => fill(0, 1)}>{m.reschedule_hour_later()}</Button>
              <Button onClick={() => fill(0, -1)}>{m.reschedule_hour_earlier()}</Button>
              <Button onClick={() => fill(1, 0)}>{m.shift_day_later()}</Button>
              <Button onClick={() => fill(7, 0)}>{m.shift_week_later()}</Button>
              <Button onClick={() => fill(-7, 0)}>{m.shift_week_earlier()}</Button>
            </div>
            <p className="text-[13.5px] text-muted" role="status">
              {m.shift_count({ count })}
            </p>
            {moved}
            <RuleWarningList warnings={warnings} />
          </>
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

/** When the course ends then, how heavy it gets, and why nothing better exists. */
function Summary({ result, working, error }: { result: RebalanceAnswer | null; working: boolean; error: string }) {
  if (error) {
    return (
      <p className="text-[13px] text-today-ink" role="alert">
        {m.reschedule_failed({ reason: error })}
      </p>
    )
  }
  if (!result) {
    return (
      <div className="grid gap-2" role="status" aria-busy={working}>
        <span className="sr-only">{m.reschedule_working()}</span>
        <span className="h-4 w-4/5 rounded bg-surface-2 motion-safe:animate-pulse" />
        <span className="h-4 w-3/5 rounded bg-surface-2 motion-safe:animate-pulse" />
      </div>
    )
  }
  const { report } = result
  const parts = [
    report.finish && report.finishBefore
      ? m.reschedule_ends({ day: fmtDay(dayOf(report.finish)), before: fmtDay(dayOf(report.finishBefore)) })
      : null,
    m.reschedule_peak({ hours: fmtHours(report.peakWeek) }),
    m.reschedule_moves({ count: report.moved }),
    m.reschedule_unplaced({ count: report.unplaced }),
    report.late ? m.reschedule_late({ count: report.late }) : null,
    report.overWeeks.length ? m.reschedule_over_weeks({ count: report.overWeeks.length }) : null,
  ].filter((part) => part !== null)
  return (
    <div className="grid gap-1.5" role="status" aria-busy={working}>
      <p className={`text-[14.5px]/[1.45] font-medium text-ink ${working ? 'opacity-60' : ''}`}>{gainText(report)}</p>
      <p className={`flex flex-wrap gap-x-1.5 text-[13px] text-muted ${working ? 'opacity-60' : ''}`}>
        {parts.map((part, i) => (
          <span key={part}>
            {i > 0 && <span className="mr-1.5 text-muted">·</span>}
            <span>{part}</span>
          </span>
        ))}
      </p>
      {working && <p className="text-[13px] text-muted">{m.reschedule_working()}</p>}
      {report.reasons.length > 0 && (
        <ul className="grid list-disc gap-0.5 pl-5 text-[13px]/[1.45] text-muted">
          {report.reasons.map((reason) => (
            <li key={JSON.stringify(reason)}>{reasonText(reason)}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

/**
 * What the re-balance buys against the plan as it stands, the gain first: how the finish moves, how the heaviest
 * week changes and whether anything stops being late; or that nothing is gained, or that nothing needs to change.
 */
function gainText(report: RebalanceReport): string {
  const gain = gainOf(report)
  if (gain.kind === 'nothing') return m.reschedule_gain_nothing()
  if (gain.kind === 'none') return m.reschedule_gain_none()
  const day = report.finish ? fmtDay(dayOf(report.finish)) : ''
  const ends =
    gain.days === null
      ? null
      : gain.days < 0
        ? m.reschedule_gain_sooner({ count: -gain.days, day })
        : gain.days > 0
          ? m.reschedule_gain_later({ count: gain.days, day })
          : m.reschedule_gain_same_day({ day })
  const peak =
    gain.peak === 0
      ? m.reschedule_gain_peak_same({ hours: fmtHours(report.peakWeek) })
      : m.reschedule_gain_peak({ hours: fmtHours(report.peakWeek), before: fmtHours(report.peakWeekBefore) })
  const onTime = report.lateBefore > 0 && report.late === 0 ? m.reschedule_gain_on_time() : null
  return [ends, peak, onTime].filter((part) => part !== null).join(' ')
}

/** A binding fact of the re-balance in the person's language. */
function reasonText(reason: RebalanceReason): string {
  switch (reason.kind) {
    case 'nothing-to-move':
      return m.reschedule_reason_nothing_to_move()
    case 'full-weeks':
      return m.reschedule_reason_full_weeks({ from: fmtShort(dayOf(reason.from)), to: fmtShort(dayOf(reason.to)) })
    case 'days-off': {
      const shown = reason.days.slice(0, 6).map((day) => fmtShort(dayOf(day)))
      return m.reschedule_reason_days_off({ days: `${shown.join(', ')}${reason.days.length > 6 ? ', …' : ''}` })
    }
    case 'day-limit': {
      const shown = reason.days.slice(0, 6).map((day) => fmtShort(dayOf(day)))
      return m.reschedule_reason_day_limit({
        hours: fmtHours(reason.hours),
        days: `${shown.join(', ')}${reason.days.length > 6 ? ', …' : ''}`,
      })
    }
    case 'late':
      return m.reschedule_reason_late({
        placed: reason.placed,
        total: reason.total,
        deadline: fmtShort(dayOf(reason.deadline)),
      })
    case 'no-lab-block':
      return m.reschedule_reason_no_lab_block({ title: reason.title })
    case 'limit':
      return m.reschedule_reason_limit()
    case 'not-proven':
      return m.reschedule_reason_not_proven()
    case 'split': {
      const said = { title: reason.title, hours: fmtHours(reason.hours), longest: fmtHours(reason.longest) }
      return reason.deadline === null
        ? m.reschedule_reason_split_any({ ...said, parts: reason.parts })
        : m.reschedule_reason_split({ ...said, parts: reason.parts, deadline: fmtShort(dayOf(reason.deadline)) })
    }
    default:
      return reason satisfies never
  }
}

/** Why a session left its slot, in the person's language. */
function causeText(cause: MoveCause): string {
  switch (cause) {
    case 'not-study-day':
      return m.reschedule_cause_not_study_day()
    case 'day-off':
      return m.reschedule_cause_day_off()
    case 'outside-hours':
      return m.reschedule_cause_outside_hours()
    case 'taken':
      return m.reschedule_cause_taken()
    case 'past':
      return m.reschedule_cause_past()
    case 'pace':
      return m.reschedule_cause_pace()
    default:
      return cause satisfies never
  }
}

/** What an option would bring, in a line: the end, what fits, and how heavy the weeks get. */
const brings = ({ report }: RebalanceOption) =>
  [
    report.finish ? m.reschedule_option_ends({ day: fmtDay(dayOf(report.finish)) }) : null,
    report.unplaced ? m.reschedule_unplaced({ count: report.unplaced }) : m.reschedule_option_all_fit(),
    report.late ? m.reschedule_late({ count: report.late }) : null,
    m.reschedule_peak({ hours: fmtHours(report.peakWeek) }),
  ]
    .filter((part) => part !== null)
    .join(' · ')

interface OptionsProps {
  /** The answer with the options in it; null until they are asked for */
  answer: RebalanceAnswer | null
  working: boolean
  /** The report the options are compared with */
  base: RebalanceReport
  budget: number
  /** The person may ask for the options when they are not shown by themselves */
  canAsk: boolean
  onAsk: () => void
  onUse: (option: RebalanceOption) => void
}

/** What the person could give the course to get more from the re-balance, each with what it would bring. */
function Options({ answer, working, base, budget, canAsk, onAsk, onUse }: OptionsProps) {
  if (working) {
    return (
      <p className="text-[13px] text-muted" role="status">
        {m.reschedule_options_working()}
      </p>
    )
  }
  if (!answer?.options) {
    // Nothing to ask about a calendar with nothing to move.
    return canAsk && (base.moved || base.unplaced) ? (
      <div>
        <Button onClick={onAsk}>{m.reschedule_options_ask()}</Button>
      </div>
    ) : null
  }
  if (!answer.options.length) return <p className="text-[13px] text-muted">{m.reschedule_options_none()}</p>
  const label = (option: RebalanceOption) => {
    switch (option.kind) {
      case 'over-budget':
        return m.reschedule_option_over_budget({ hours: budget })
      case 'saturday':
        return m.reschedule_option_saturday()
      case 'weekend':
        return m.reschedule_option_weekend()
      case 'longer-days':
        return m.reschedule_option_longer_days()
      default:
        return option.kind satisfies never
    }
  }
  return (
    <section className="grid gap-1.5 rounded-xl border border-line-soft px-3 py-2">
      <h3 className="text-[13.5px] font-medium">{m.reschedule_options()}</h3>
      <ul className="grid gap-1.5">
        {answer.options.map((option) => (
          <li key={option.kind} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
            <span className="min-w-0 flex-1">
              <b className="font-medium text-ink">{label(option)}</b>
              <span className="block text-muted">{brings(option)}</span>
            </span>
            <Button onClick={() => onUse(option)}>{m.reschedule_option_use()}</Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
