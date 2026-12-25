import { fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  addDays,
  aimDayOf,
  deadlineChange,
  deadlineOf,
  parseLocal,
  queueOrder,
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
  sameAnswer,
  studyTimeOf,
  type RebalanceAnswer,
  type RebalanceOption,
  type RebalancePace,
  type RebalanceRepair,
  type RebalanceReport,
  type RebalanceRequest,
  type RepairOffer,
} from '@lc/plan-domain/rebalance'
import { Button, FIELD, INPUT, Modal, Segmented } from '@lc/ui'
import { useId, useMemo, useState, type SubmitEvent } from 'react'

import { useKept } from '../../../shared/lib'
import {
  DateField,
  moveCauseText,
  PlanDiffList,
  priceOfAnswer,
  RuleWarningList,
  StudyTimeEditor,
  studyTimeProblem,
  studyTimeText,
  type ChangePrice,
} from '../../../shared/ui'
import { outcomeNow, outcomeOfAnswer, type Aside, type Settings } from '../model/aside'
import { arrange, defaultOrder, keepsUp, moveCourse, queueWith, severalRequest } from '../model/courses'
import { finishByRequest } from '../model/finish-by-request'
import { useFreeze, type FreezeChoice } from '../model/use-freeze'
import { useRebalance, type Rebalance } from '../model/use-rebalance'
import { CalendarPicker } from './CalendarPicker'
import { Compare } from './Compare'
import { CourseCards } from './CourseCards'
import { CourseOrder } from './CourseOrder'
import { gainText, reasonText } from './report-text'
import { ShapeCards } from './ShapeCards'

interface Props {
  plan: Plan
  /** The first day to move, `YYYY-MM-DD`; null keeps the dialog closed */
  from: string | null
  /** Stores the changes in order, all or none. Rejects with the reason when they cannot be stored: the dialog shows it */
  onApply: (changes: PlanChange[]) => Promise<void>
  /**
   * Present where the calendar can show a change before it is stored: takes the changes the dialog would store and,
   * for a re-balance, what it costs. The page parks the dialog while the change is shown
   */
  onShow?: ((changes: PlanChange[], price: ChangePrice | null) => void) | undefined
  /**
   * Hidden while its change is shown on the calendar, keeping everything set in it, so that **Изменить** opens it
   * again as it was
   */
  parked?: boolean | undefined
  /** Works out a re-balance of one calendar or several; without it the dialog only moves */
  rebalance?: Rebalance | undefined
  /** What the dialog opens with, as a drag on the timeline asked */
  preset?: ReschedulePreset | undefined
  /** Present where the page can open Calendars at the course priority: the hint of several courses links to it */
  onOpenQueue?: (() => void) | undefined
  onClose: () => void
}

/**
 * A calendar and a mode to open with: days to move by, or the day to finish by, or further courses to re-balance
 * with it in one room (`also`). Days are `YYYY-MM-DD`.
 */
export type ReschedulePreset =
  | { calendar: string; mode: 'move'; days?: number | undefined }
  | {
      calendar: string
      mode: 'rebalance'
      finishBy?: string | undefined
      also?: string[] | undefined
      /** What stays as it is for this opening, whatever the browser remembers: days just opened want none */
      freeze?: FreezeChoice | undefined
    }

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

type RhythmKey = (typeof RHYTHM_OPTIONS)[number]['key']

/** Where the course would end at each rhythm, before one is chosen: a row is a press. */
function PaceTable({
  paces,
  dated,
  rhythm,
  onPick,
}: {
  paces: RebalancePace[]
  /** The course has a deadline: a row says whether it is met */
  dated: boolean
  rhythm: string
  onPick: (key: RhythmKey) => void
}) {
  const rows = RHYTHM_OPTIONS.flatMap((option) => {
    const pace = paces.find((p) => Math.abs(p.perDay - option.perDay) < 1e-9)
    return pace ? [{ option, pace }] : []
  })
  const noted = dated || rows.some(({ pace }) => pace.unplaced > 0)
  return (
    <table className="w-full border-collapse text-left text-[0.8125rem] text-ink" data-paces>
      <caption className="pb-1 text-left text-[0.8125rem] text-muted">{m.reschedule_paces()}</caption>
      <thead className="text-muted">
        <tr>
          <th className="py-0.5 pr-3 font-normal">{m.reschedule_rhythm()}</th>
          <th className="py-0.5 pr-3 font-normal">{m.reschedule_paces_ends()}</th>
          <th className="py-0.5 pr-3 font-normal">{m.catchup_peak()}</th>
          {noted && <th className="py-0.5 font-normal">{m.catchup_deadline()}</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ option, pace }) => (
          <tr key={option.key} className={option.key === rhythm ? 'font-medium' : undefined}>
            <th scope="row" className="py-0.5 pr-3 font-[inherit]">
              <button
                type="button"
                className="underline decoration-line underline-offset-2 hover:decoration-ink"
                aria-pressed={option.key === rhythm}
                onClick={() => onPick(option.key)}
              >
                {option.label()}
              </button>
            </th>
            <td className="py-0.5 pr-3 tabular-nums">{pace.finish ? fmtDay(dayOf(pace.finish)) : '—'}</td>
            <td className="py-0.5 pr-3 tabular-nums">{fmtHours(pace.peakWeek)}</td>
            {noted && (
              <td className="py-0.5 text-muted">
                {pace.unplaced > 0
                  ? m.reschedule_paces_out({ count: pace.unplaced })
                  : pace.late > 0
                    ? m.reschedule_paces_late({ count: pace.late })
                    : dated
                      ? m.reschedule_paces_in_time()
                      : ''}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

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
const CHECK = 'flex items-center gap-2 text-[0.84375rem] text-ink'
const HINT = 'text-[0.78125rem] text-muted'

/**
 * Reschedules the open sessions from a day on: moves them by days and hours, in every calendar or in those picked, or
 * re-balances one calendar at a rhythm or towards its deadline, or several in one room in order of priority, with the
 * result worked out on the host and shown before anything is stored.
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
  parked = false,
  onOpenQueue,
  onClose,
}: Omit<Props, 'from'> & { from: string; open: boolean }) {
  const ids = useId()
  const formId = useId()
  const [calendars, setCalendars] = useState<string[]>(() =>
    preset ? [preset.calendar, ...(preset.mode === 'rebalance' ? (preset.also ?? []) : [])] : [],
  )
  // The order the person made by moving a row; until then the list follows the deadlines and the course priority as
  // they stand, so a priority changed in Calendars meanwhile shows on return.
  const [ownOrder, setOwnOrder] = useState<string[] | null>(null)
  const byDefault = useMemo(() => defaultOrder(plan, calendars), [plan, calendars])
  const order = useMemo(() => arrange(plan, ownOrder ?? [], calendars, ownOrder !== null), [plan, ownOrder, calendars])
  // Whether the order is the person's, by what the list shows: a row moved and moved back arranges nothing.
  const arranged = order.join() !== byDefault.join()
  const [deadlines, setDeadlines] = useState<Record<string, string>>({})
  const [paces, setPaces] = useState<Record<string, number>>({})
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
  const [saveQueue, setSaveQueue] = useState(false)
  // The request the options were asked for with the button: another request has to be asked about again.
  const [compared, setCompared] = useState('')
  const [overBudget, setOverBudget] = useState(false)
  const {
    freeze,
    setFreeze,
    choose: chooseFreeze,
  } = useFreeze(preset?.mode === 'rebalance' ? preset.freeze : undefined)
  // Which answer is taken: the one asked for, or a named one that stands beside it.
  const [how, setHow] = useState<RebalanceRepair | 'search'>('search')
  const [aside, setAside] = useState<Aside<Rhythm> | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const rebalancing = mode === 'rebalance' && rebalance !== undefined
  // A deadline field and an aim belong to one course; several courses each keep theirs in the priority list.
  const [calendar = ''] = calendars.length === 1 ? calendars : []
  const several = rebalancing && calendars.length > 1
  const courseDeadline = (id: string) => deadlines[id] ?? deadlineOf(plan, id) ?? ''
  const steady = new Set(order.filter((id) => !(courseDeadline(id) > from) && keepsUp(plan, id, from, paces[id])))
  // A deadline on or before the first day cannot be aimed at: it is kept, but not sent.
  const aimed = calendar ? aimDayOf(plan, calendar, deadline, from) : deadline
  const due = aimed > from ? aimed : ''
  const lastDay = calendar ? (movingSessions(plan, { calendar, from }).at(-1)?.start.slice(0, 10) ?? '') : ''
  const finish = finishBy ?? (aimed ? addDays(aimed, -1) : lastDay)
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
  const asked = useMemo<RebalanceRequest | null>(() => {
    if (!rebalancing || !from || studyTimeProblem(windows)) return null
    if (several) return severalRequest(plan, { order, deadlines, paces, from, overBudget, windows, intoHours })
    if (!calendar) return null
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
  }, [
    plan,
    rebalancing,
    several,
    order,
    deadlines,
    paces,
    calendar,
    from,
    due,
    aim,
    finish,
    finishable,
    perDay,
    overBudget,
    windows,
    intoHours,
  ])
  const request = useMemo<RebalanceRequest | null>(() => {
    if (!asked) return null
    return freeze === 'none' ? asked : { ...asked, freeze }
  }, [asked, freeze])
  const outcome = useRebalance(rebalance, plan, request, open)
  const searched = outcome.result
  // A goal that is not met asks by itself what would meet it; one that is met, only when the person asks. Several
  // courses ask only when the person does: each option solves them all again.
  const short =
    !several && searched !== null && !outcome.working && (searched.report.unplaced > 0 || searched.report.late > 0)
  const comparing = request !== null && (short || compared === JSON.stringify(request))
  const more = useRebalance(rebalance, plan, comparing ? request : null, open, true)
  // The fewest moves is a search of its own: asked for once the answer is on screen, and after the options, as the host
  // drops a question that waits when a newer one comes.
  const fewestRequest = useMemo<RebalanceRequest | null>(
    () =>
      request && searched && !outcome.working && !more.working && (searched.report.moved || searched.report.unplaced)
        ? { ...request, repair: 'fewest-moves' }
        : null,
    [request, searched, outcome.working, more.working],
  )
  const fewest = useRebalance(rebalance, plan, fewestRequest, open)
  const offers = useMemo<RepairOffer[]>(() => {
    const ruled = searched?.repairs ?? []
    if (!searched || !fewestRequest || !fewest.result || fewest.working) return ruled
    const { result: answer } = fewest
    const same = answer.report.unplaced > 0 || [searched, ...ruled].some((other) => sameAnswer(other, answer))
    return same ? ruled : [...ruled, { ...answer, kind: 'fewest-moves', request: fewestRequest }]
  }, [searched, fewestRequest, fewest])
  // A named answer that no longer stands, after a setting changed, leaves the one asked for.
  const taken = offers.find((offer) => offer.kind === how)
  const result: RebalanceAnswer | null = taken ?? searched
  const slide = offers.find((offer) => offer.kind === 'slide')
  const notes = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(result?.report.causes ?? {}).map(([uid, cause]) => [uid, moveCauseText(cause)]),
      ),
    [result],
  )
  // The part left as it is holds every session the answer would move: said, with the way out, never a dead Apply.
  const held =
    how !== 'slide' && freeze !== 'none' && result !== null && !outcome.working && result.report.moved === 0
      ? (result.report.kept ?? 0)
      : 0
  const lead = several ? (order[0] ?? '') : calendar
  const moves = useMemo<PlanChange | null>(() => (result ? rebalanceChange(result, lead) : null), [result, lead])

  const count = shiftTargets(plan, { calendars: calendars.length ? calendars : undefined, from }).length
  const shifting = count > 0 && (days !== 0 || hours !== 0)
  const hasDeadline = plan.events.some(
    (e) => e.kind === 'milestone' && (!calendars.length || calendars.includes(e.calendar)),
  )
  // A deadline goes with the days of a move, as one shift; any other deadline is a step of its own.
  const canFollow = !rebalancing && shifting && days !== 0 && hasDeadline
  const follows = canFollow && moveDeadline
  const stored = calendar ? deadlineOf(plan, calendar) : null
  // A deadline typed for a course is kept as its calendar's, a step of its own as with one course.
  const deadlineSteps = several
    ? order.flatMap((id) => (id in deadlines ? (deadlineChange(plan, id, courseDeadline(id) || null) ?? []) : []))
    : calendar && !follows
      ? [deadlineChange(plan, calendar, deadline || null)].filter((change) => change !== null)
      : []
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

  const settings: Settings<Rhythm> = {
    from,
    deadline,
    aim,
    rhythm,
    finishBy,
    finish,
    windows,
    keepOutside,
    overBudget,
    freeze,
    how: taken?.kind ?? 'search',
    ownOrder,
    deadlines,
    paces,
  }
  const shownOutcome = result && outcomeOfAnswer(result.report, preview?.after ?? plan, dayOf(from))
  const askedKey = JSON.stringify(taken?.request ?? request)
  const putAside = () => {
    if (request && shownOutcome && !outcome.working) {
      setAside({ settings, asked: askedKey, plan, outcome: shownOutcome })
    }
  }
  function bringBack({ settings: was }: Aside<Rhythm>) {
    putAside()
    setFrom(was.from)
    setDeadline(was.deadline)
    setAim(was.aim)
    setRhythm(was.rhythm)
    setFinishBy(was.finishBy)
    setWindows(was.windows)
    setKeepOutside(was.keepOutside)
    setOverBudget(was.overBudget)
    setFreeze(was.freeze)
    setHow(was.how)
    setOwnOrder(was.ownOrder)
    setDeadlines(was.deadlines)
    setPaces(was.paces)
  }
  // An answer worked out on another plan says nothing about this one.
  const besides = aside?.plan === plan ? aside : null
  const compare =
    result &&
    shownOutcome &&
    request &&
    (besides ? (
      <Compare
        aside={besides}
        current={besides.asked === askedKey ? null : { settings, outcome: shownOutcome }}
        now={outcomeNow(result.report, plan, dayOf(from))}
        working={outcome.working}
        rhythmLabel={(key) => RHYTHM_OPTIONS.find((p) => p.key === key)?.label() ?? key}
        onSwap={() => bringBack(besides)}
        onDrop={() => setAside(null)}
      />
    ) : (
      result.report.moved > 0 &&
      !outcome.working && (
        <div>
          <Button onClick={putAside}>{m.compare_start()}</Button>
        </div>
      )
    ))

  const cards = searched && (
    <ShapeCards
      asked={searched.report}
      evenly={!several && aim === 'rhythm' ? null : m.shape_even()}
      offers={offers.filter((offer) => offer.kind !== 'slide')}
      value={taken?.kind ?? 'search'}
      working={outcome.working}
      onChange={setHow}
    />
  )

  /** Takes the room an option adds, for this re-balance: the plan's own study time and budget stay as they are. */
  function use(option: RebalanceOption) {
    // What it changes is seen against the answer it was offered for.
    if (!besides) putAside()
    setWindows(option.request.windows)
    setOverBudget(option.request.overBudget)
    setFreeze(option.request.freeze ?? 'none')
    setHow('search')
  }
  const hoursStep: PlanChange | null =
    rebalancing && saveHours && (edited || !kept) && !studyTimeProblem(windows)
      ? { type: 'plan.studyTime', windows }
      : null
  const queued = several ? queueWith(plan, order) : []
  // Only an order the person made here is offered as the course priority: the deadlines leading is no change of theirs.
  const offerQueue =
    several &&
    arranged &&
    queued.join() !==
      queueOrder(plan)
        .map((c) => c.id)
        .join()
  const queueStep: PlanChange | null = offerQueue && saveQueue ? { type: 'queue.order', ids: queued } : null
  // A re-balance that buys nothing is still the person's to take, but it is not what the dialog leads with.
  const gainless =
    rebalancing &&
    result !== null &&
    taken?.kind !== 'fewest-moves' &&
    !outcome.working &&
    gainOf(result.report).kind === 'none' &&
    hoursStep === null &&
    queueStep === null
  const ready = rebalancing
    ? request !== null &&
      !outcome.working &&
      result?.report.unplaced === 0 &&
      (moves !== null || deadlineSteps.length > 0 || hoursStep !== null || queueStep !== null)
    : shifting || deadlineSteps.length > 0

  function chooseCalendars(next: string[]) {
    const [only] = next.length === 1 ? next : []
    setCalendars(next)
    setAside(null)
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
    [hoursStep, queueStep, ...deadlineSteps, rebalancing ? moves : shifting ? shift : null].filter(
      (change) => change !== null,
    )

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

  /** The study days and hours of the re-balance, and whether weeks may go over the budget: one course or several */
  const room = (
    <>
      <details className="rounded-xl border border-line-soft px-3 py-2">
        <summary className="cursor-pointer text-[0.84375rem] font-medium">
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
        <p className="text-[0.8125rem] text-today-ink" role="alert">
          {studyTimeProblem(windows)}
        </p>
      )}
      <label className={CHECK}>
        <input type="checkbox" checked={overBudget} onChange={(e) => setOverBudget(e.target.checked)} />
        {m.reschedule_over_budget({ hours: plan.meta.weeklyBudgetHours })}
      </label>
      {slide && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.84375rem] text-ink" data-how>
          <span>{m.reschedule_how()}</span>
          <Segmented
            label={m.reschedule_how()}
            value={how === 'slide' ? 'slide' : 'search'}
            options={[
              { value: 'search', label: m.reschedule_rebalance() },
              { value: 'slide', label: m.reschedule_how_slide() },
            ]}
            onChange={setHow}
          />
          <span className="basis-full text-[0.8125rem] text-muted">
            {how === 'slide' || !slide.report.finish
              ? m.reschedule_slide_hint()
              : m.reschedule_slide_offer({ day: fmtDay(dayOf(slide.report.finish)) })}
          </span>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.84375rem] text-ink" data-freeze>
        <span>{m.reschedule_freeze()}</span>
        <Segmented
          label={m.reschedule_freeze()}
          value={freeze}
          options={[
            { value: 'none', label: m.reschedule_freeze_none() },
            { value: 'today', label: m.reschedule_freeze_today() },
            { value: 'week', label: m.reschedule_freeze_week() },
          ]}
          onChange={chooseFreeze}
        />
        {result?.report.kept !== undefined && (
          <span className="text-[0.8125rem] text-muted">{m.reschedule_freeze_kept({ count: result.report.kept })}</span>
        )}
        {result?.report.loose !== undefined && (
          <span className="basis-full text-[0.8125rem] text-muted">
            {m.reschedule_freeze_loose({ count: result.report.loose })}
          </span>
        )}
      </div>
    </>
  )

  return (
    <Modal
      open={open && !parked}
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
              onClick={() => onShow(changesNow(), rebalancing && result ? priceOfAnswer(result, lead) : null)}
            >
              {m.reschedule_show()}
            </Button>
          )}
          <Button primary={!gainless} type="submit" form={formId} disabled={busy || !ready}>
            {m.reschedule_apply()}
          </Button>
        </>
      }
      // Parking closes the native dialog too, and its close event must not end the form.
      onClose={parked ? () => undefined : onClose}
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
        <CalendarPicker
          calendars={plan.calendars}
          value={calendars}
          single={false}
          all={!rebalancing}
          onChange={chooseCalendars}
        />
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
                <div className="grid gap-1 text-[0.8125rem] text-muted">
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
                  {result?.paces && (
                    <PaceTable paces={result.paces} dated={due !== ''} rhythm={rhythm} onPick={setRhythm} />
                  )}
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
              {room}
              {cards}
              {request && <Summary {...outcome} result={result} repairing={taken?.kind === 'fewest-moves'} />}
              {compare}
              {held > 0 && <Held count={held} onMove={() => setFreeze('none')} />}
              {request && result && !taken && !outcome.working && (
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
          ) : several ? (
            <>
              <CourseOrder
                plan={plan}
                order={order}
                deadlineOf={courseDeadline}
                from={from}
                rhythms={RHYTHM_OPTIONS}
                paceOf={(id) => paces[id]}
                follows={arranged ? null : order.some((id) => deadlineOf(plan, id) !== null) ? 'deadlines' : 'queue'}
                onMove={(id, by) => {
                  const next = moveCourse(order, id, by)
                  setOwnOrder(next.join() === byDefault.join() ? null : next)
                }}
                onDeadline={(id, value) => setDeadlines({ ...deadlines, [id]: value })}
                onPace={(id, picked) => {
                  const { [id]: _left, ...rest } = paces
                  setPaces(picked === undefined ? rest : { ...rest, [id]: picked })
                }}
                onOpenQueue={onOpenQueue}
              />
              {offerQueue && (
                <label className={CHECK}>
                  <input type="checkbox" checked={saveQueue} onChange={(e) => setSaveQueue(e.target.checked)} />
                  {m.reschedule_save_queue()}
                </label>
              )}
              {room}
              {cards}
              {request && (
                <CourseCards
                  plan={plan}
                  {...outcome}
                  result={result}
                  repairing={taken?.kind === 'fewest-moves'}
                  steady={steady}
                  queueSaved={queueStep !== null}
                />
              )}
              {compare}
              {held > 0 && <Held count={held} onMove={() => setFreeze('none')} />}
              {request && result && !taken && !outcome.working && (
                <Options
                  answer={comparing ? more.result : null}
                  working={comparing && more.working}
                  base={result.report}
                  budget={plan.meta.weeklyBudgetHours}
                  canAsk
                  onAsk={() => setCompared(JSON.stringify(request))}
                  onUse={use}
                />
              )}
              {moved}
              <RuleWarningList warnings={warnings} />
            </>
          ) : (
            <p className="text-[0.84375rem] text-muted" role="status">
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
              <label className="flex items-center gap-2 text-[0.84375rem]">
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
            <p className="text-[0.84375rem] text-muted" role="status">
              {follows ? m.shift_count_deadline({ count }) : m.shift_count({ count })}
            </p>
            {moved}
            <RuleWarningList warnings={warnings} />
          </>
        )}
        {error && (
          <p className="text-[0.8125rem] text-today-ink" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  )
}

/** When the course ends then, how heavy it gets, and why nothing better exists. */
/** Nothing moves because the part left as it is holds the sessions: says so and lets them move in one press. */
function Held({ count, onMove }: { count: number; onMove: () => void }) {
  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-line bg-surface-2 px-3 py-2 text-[0.84375rem] text-ink"
      data-held
    >
      <span role="status" className="min-w-0 flex-1 basis-full md:basis-0">
        {m.reschedule_held({ count })}
      </span>
      <Button type="button" onClick={onMove}>
        {m.reschedule_held_move()}
      </Button>
    </div>
  )
}

function Summary({
  result,
  working,
  error,
  repairing,
}: {
  result: RebalanceAnswer | null
  working: boolean
  error: string
  /** The answer sets right what is out of place, so the same finish is what was asked of it */
  repairing: boolean
}) {
  if (error) {
    return (
      <p className="text-[0.8125rem] text-today-ink" role="alert">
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
      <p className={`text-[0.90625rem]/[1.45] font-medium text-ink ${working ? 'opacity-60' : ''}`}>
        {gainText(report, repairing)}
      </p>
      <p className={`flex flex-wrap gap-x-1.5 text-[0.8125rem] text-muted ${working ? 'opacity-60' : ''}`}>
        {parts.map((part, i) => (
          <span key={part}>
            {i > 0 && <span className="mr-1.5 text-muted">·</span>}
            <span>{part}</span>
          </span>
        ))}
      </p>
      {working && <p className="text-[0.8125rem] text-muted">{m.reschedule_working()}</p>}
      {report.reasons.length > 0 && (
        <ul className="grid list-disc gap-0.5 pl-5 text-[0.8125rem]/[1.45] text-muted">
          {report.reasons.map((reason) => (
            <li key={JSON.stringify(reason)}>{reasonText(reason)}</li>
          ))}
        </ul>
      )}
    </div>
  )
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
      <p className="text-[0.8125rem] text-muted" role="status">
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
  if (!answer.options.length) return <p className="text-[0.8125rem] text-muted">{m.reschedule_options_none()}</p>
  const label = ({ kind, ways = [] }: Pick<RebalanceOption, 'kind' | 'ways'>): string => {
    switch (kind) {
      case 'over-budget':
        return m.reschedule_option_over_budget({ hours: budget })
      case 'saturday':
        return m.reschedule_option_saturday()
      case 'weekend':
        return m.reschedule_option_weekend()
      case 'longer-days':
        return m.reschedule_option_longer_days()
      case 'unfrozen':
        return m.reschedule_option_unfrozen()
      case 'together':
        return m.reschedule_option_together({ ways: ways.map((way) => label({ kind: way })).join(' + ') })
      default:
        return kind satisfies never
    }
  }
  return (
    <section className="grid gap-1.5 rounded-xl border border-line-soft px-3 py-2">
      <h3 className="text-[0.84375rem] font-medium">{m.reschedule_options()}</h3>
      <ul className="grid gap-1.5">
        {answer.options.map((option) => (
          <li key={option.kind} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem]">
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
