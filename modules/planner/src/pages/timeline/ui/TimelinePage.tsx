import { m } from '@lc/i18n/messages'
import {
  awayDays,
  DAY,
  hiddenCalendarIds,
  weekBudget,
  ymd,
  type Plan,
  type PlanChange,
  type PlanView,
} from '@lc/plan-domain'
import {
  calendarLanes,
  clampLaneMove,
  compareLanes,
  laneMoveBounds,
  laneStartDay,
  laneStartMove,
  lanesRange,
  weekLoads,
  movedSessions,
  WHAT_IF_LEVERS_MOST,
  type WhatIfLever,
} from '@lc/plan-domain/insights'
import { Button, Hint, PAGE_TITLE, PAGE_WIDTH, PageHeading, Plus, useFullscreen, useShortcuts } from '@lc/ui'
import { useEffect, useEffectEvent, useMemo, useRef, useState, type ComponentProps } from 'react'

import type { BusySource, OthersSource } from '../../../features/busy-overlay'
import { describeWhole } from '../../../features/history'
import { CalendarsDialog, CourseLife, CourseQueue, NewCourseDialog } from '../../../features/manage-calendars'
import { RescheduleDialog, type Rebalance } from '../../../features/reschedule'
import { planSummary, useFillHeight, useNow } from '../../../shared/lib'
import { awayColor, awayRuns, ScreenButtons } from '../../../shared/ui'
import { TimelineChart, type LaneEditing } from '../../../widgets/timeline-lanes'
import { deadlineEdit, fixedDeadlines, type CourseEdit } from '../model/course-steps'
import { useDeadlineBusy } from '../model/use-deadline-busy'
import { useTimelineDraft } from '../model/use-timeline-draft'
import { newLever, saveLevers, savedLevers, type WhatIfSource } from '../model/what-if'
import { CoursePanel } from './CoursePanel'
import { CushionCard } from './CushionCard'
import { AppliedBar, DraftBar } from './DraftBar'
import { DraftReview } from './DraftReview'
import { LeaveDraftDialog } from './LeaveDraftDialog'
import { ReplayPanel } from './ReplayPanel'
import { WhatIfPanel } from './WhatIfPanel'

interface Props {
  /** The plan as the host holds it. Editing controls show only to its owner: courses can otherwise be picked and read */
  view: PlanView
  /** Stores the changes in order, each as its own step of the history. Resolves once `view` is fresh */
  onChangeAll: (changes: PlanChange[]) => Promise<void>
  /** The person's own calendars: a new course and the room before a deadline go around them */
  busy?: BusySource | undefined
  others?: OthersSource | undefined
  /** Reads a course's address into a draft, for New course */
  intake?: ComponentProps<typeof NewCourseDialog>['intake']
  /** Moves the plan to a point of its history. Resolves once `view` is fresh */
  onTravel: (cursor: number) => Promise<void>
  /** The plan at a point of the history, worked out without storing anything: present, the page offers Replay */
  planAt?: ((point: number) => Promise<Plan>) | undefined
  /** Present when the host can work a what-if out and keep one: the page then offers What if */
  whatIf?: WhatIfSource | undefined
  /** A lever a link asks What if to open with (the forecast's advice), and told once the page has taken it */
  whatIfHandOver?: WhatIfLever | undefined
  /** Another lever to set beside it as the first option (WIF-compare) */
  whatIfAgainst?: WhatIfLever | undefined
  onWhatIfHandOverTaken?: (() => void) | undefined
  /** Present when the host can work out a re-balance: a course can then be given a new finish */
  rebalance?: Rebalance | undefined
  /** Told whenever the page gets or loses a draft, so the host can hold its own navigation while there is one */
  onDraftChange?: ((dirty: boolean) => void) | undefined
  /** A navigation the host holds for the draft: the page asks whether to stay or drop the draft and go */
  leaving?: { onStay: () => void; onLeave: () => void } | undefined
  /** Opens the session notes, which the logbook of finished courses points at */
  onOpenNotes?: (() => void) | undefined
  /** The timeline takes the whole window, and the course panel shows only while a course is picked */
  expanded?: boolean | undefined
  /** Present when the host keeps `expanded`: the page then offers Expand */
  onExpandedChange?: ((expanded: boolean) => void) | undefined
}

const NONE: ReadonlySet<string> = new Set()
const ask = (e: Event) => e.preventDefault()
const reasonOf = (err: unknown) => (err instanceof Error ? err.message : String(err))

/**
 * Every course on its lane, changed as a draft: a drag or the panel asks something of a course, the draft works out
 * the changes that would do it and draws them over the plan as it is, and only Apply stores them, in one go.
 */
export function TimelinePage(props: Props) {
  const { view, onChangeAll, onTravel, rebalance, onDraftChange, leaving, expanded = false } = props
  const { onExpandedChange } = props
  const { plan } = view
  const canEdit = view.access === 'owner'
  const now = useNow()
  const today = now === null ? null : ymd(now)
  const draft = useTimelineDraft({ plan, today, rebalance })
  const [selected, setSelected] = useState<string | null>(null)
  const [reviewing, setReviewing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // What the last Apply stored: its changes as the bar counts them, the history steps Undo takes back (a kept
  // what-if folds its changes into one step), and the words when the count alone does not say it.
  const [applied, setApplied] = useState<{ count: number; steps: number; text?: string } | null>(null)
  const [more, setMore] = useState<string | null>(null)
  const [dialog, setDialog] = useState<'course' | 'calendars' | null>(null)
  // Whether the plan's last step was made in the dialog, which can then take it back.
  const [stepHere, setStepHere] = useState(false)
  const [replaying, setReplaying] = useState(false)
  // The levers of an open What if, null while it is closed; a tab keeps them across a reload (WIF-session).
  const [levers, setLevers] = useState<WhatIfLever[] | null>(null)
  const [autoShow, setAutoShow] = useState(false)
  const [against, setAgainst] = useState<WhatIfLever>()
  const around = useDeadlineBusy(plan, now, props.busy, props.others)

  const { whatIf: whatIfSource } = props
  const restoreWhatIf = useEffectEvent(() => {
    if (!whatIfSource) return
    const saved = savedLevers() ?? []
    const handed = props.whatIfHandOver
    if (handed && props.whatIfAgainst) {
      // Two options are compared as the link names them: a lever kept from before would stand in one of them alone.
      setLevers([handed])
      setAgainst(props.whatIfAgainst)
      setAutoShow(true)
      props.onWhatIfHandOverTaken?.()
    } else if (handed) {
      // Hours and the order of the courses are said once: the link's word stands in for the one kept.
      const once = handed.kind === 'hours' || handed.kind === 'queue'
      const kept = once ? saved.filter((lever) => lever.kind !== handed.kind) : saved
      setLevers([...kept, handed].slice(-WHAT_IF_LEVERS_MOST))
      setAutoShow(true)
      props.onWhatIfHandOverTaken?.()
    } else if (saved.length) setLevers(saved)
  })
  useEffect(() => restoreWhatIf(), [])

  function changeLevers(next: WhatIfLever[] | null) {
    setLevers(next)
    saveLevers(next)
    if (next === null) {
      setAgainst(undefined)
      setAutoShow(false)
    }
  }

  const { preview } = draft
  // A calendar hidden from the list has no lane; the draft still works on the whole plan.
  const parked = useMemo(() => hiddenCalendarIds(plan), [plan])
  const before = useMemo(() => calendarLanes(plan, now, parked), [plan, now, parked])
  const after = useMemo(
    () => (preview ? calendarLanes(preview.after, now, parked) : before),
    [preview, now, parked, before],
  )
  const moved = useMemo(() => (preview ? movedSessions(preview.diff) : NONE), [preview])
  const changes = useMemo(() => compareLanes(before, after, moved), [before, after, moved])
  const range = useMemo(() => lanesRange([...before, ...after], now), [before, after, now])
  const away = useMemo(
    () =>
      range
        ? { runs: awayRuns(awayDays(plan, ymd(range.start), ymd(range.end - DAY))), color: awayColor(plan) }
        : undefined,
    [plan, range],
  )
  const load = useMemo(
    () => ({
      weeks: weekLoads(plan, preview?.after ?? null),
      budget: (preview?.after ?? plan).meta.weeklyBudgetHours,
      budgetOf: (monday: number) => weekBudget(preview?.after ?? plan, monday),
    }),
    [plan, preview],
  )
  const dirty = draft.courses.size > 0
  const fixed = fixedDeadlines(draft.courses)
  const fullscreen = useFullscreen()
  // The whole screen is for the timeline: it is laid out as Expand lays it out.
  const wide = expanded || fullscreen.on
  const toggleExpanded = onExpandedChange && (() => onExpandedChange(!expanded))
  const chartBox = useRef<HTMLDivElement>(null)
  // Clear of the bar that floats at the bottom while there is a draft or a word about the last Apply.
  const fill = useFillHeight(chartBox, wide, { minWidth: 701, bottomGap: dirty || applied !== null ? 88 : 16 })

  useShortcuts({
    ...(toggleExpanded && { e: toggleExpanded }),
    ...(fullscreen.supported && { 'shift+f': fullscreen.toggle }),
  })

  useEffect(() => {
    if (!dirty) return undefined
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [dirty])

  useEffect(() => onDraftChange?.(dirty), [dirty, onDraftChange])

  const editable = canEdit && today !== null
  const laneOf = (calendar: string | null) =>
    before.find((lane) => lane.calendar.id === calendar) ?? after.find((lane) => lane.calendar.id === calendar) ?? null
  const boundsOf = (calendar: string | null) => {
    const course = laneOf(calendar)
    // A course the draft lays out again to a finish may start on any day.
    const exact = calendar !== null && Boolean(draft.courses.get(calendar)?.finishBy)
    return course && today !== null ? laneMoveBounds(course, today, exact) : null
  }

  /** Adds to the course's move, kept within its bounds: drags add up, and no shift may pass them. */
  function moveBy(calendar: string, days: number) {
    const bounds = boundsOf(calendar)
    if (!bounds) return
    const move = (draft.courses.get(calendar)?.move ?? 0) + days
    change(calendar, { move: clampLaneMove(bounds, move) })
  }

  /**
   * Has the course go on from the day, the move counted from where the plan has it: the very day when it is laid
   * out again to a finish, `finishBy` or the one the draft already has; else that day's week, so weekdays stay.
   */
  function startOn(calendar: string, day: string, finishBy = draft.courses.get(calendar)?.finishBy) {
    const course = before.find((lane) => lane.calendar.id === calendar)
    if (!course || today === null) return
    const move = finishBy ? laneStartDay(course, day, today) : laneStartMove(course, day, today)
    if (move !== null) change(calendar, finishBy ? { move, finishBy } : { move })
  }

  function change(calendar: string, patch: CourseEdit | null) {
    draft.set(calendar, patch)
    setSelected(calendar)
    setApplied(null)
    setError(null)
  }

  const edit: LaneEditing = {
    onSelect: setSelected,
    ...(editable && {
      onMove: moveBy,
      onDeadline: (calendar: string, day: string) =>
        change(calendar, deadlineEdit(laneOf(calendar)?.deadline ?? null, draft.courses.get(calendar), day)),
      ...(rebalance && {
        onFinish: (calendar: string, day: string) => change(calendar, { finishBy: day }),
        // The finish stays: the one the draft asks for, or the day the course ends on as it is drawn.
        onStart: (calendar: string, day: string) =>
          startOn(
            calendar,
            day,
            draft.courses.get(calendar)?.finishBy ?? after.find((lane) => lane.calendar.id === calendar)?.last,
          ),
      }),
    }),
  }

  async function apply() {
    if (!draft.ready) return
    const count = draft.changes.length
    setSaving(true)
    setError(null)
    try {
      await onChangeAll(draft.changes)
      draft.discard()
      setReviewing(false)
      setApplied({ count, steps: count })
    } catch (err) {
      setError(m.save_failed({ reason: reasonOf(err) }))
    } finally {
      setSaving(false)
    }
  }

  async function undo(count: number) {
    setApplied(null)
    try {
      await onTravel(view.history.cursor - count)
    } catch (err) {
      setError(m.save_failed({ reason: reasonOf(err) }))
    }
  }

  /** A press of the page itself, stored at once: only a course's dates go through the draft. */
  async function store(one: PlanChange, text?: string): Promise<boolean> {
    setError(null)
    try {
      await onChangeAll([one])
      setApplied({ count: 1, steps: 1, ...(text === undefined ? {} : { text }) })
      return true
    } catch (err) {
      setError(m.save_failed({ reason: reasonOf(err) }))
      return false
    }
  }

  async function setAside(calendar: string) {
    const name = plan.calendars.find((c) => c.id === calendar)?.name ?? calendar
    if (await store({ type: 'calendar.aside', id: calendar, aside: true }, m.aside_done({ name }))) setSelected(null)
  }

  const step = view.history.steps[view.history.cursor - 1]
  const lane = laneOf(selected)
  const course = selected === null ? undefined : draft.courses.get(selected)

  return (
    <div
      className={`grid grid-cols-[minmax(0,1fr)] gap-4 px-3 md:px-5 ${wide ? 'pt-3 pb-4' : `${PAGE_WIDTH} pt-3.5 md:pt-5 ${dirty || applied !== null ? 'pb-32' : 'pb-10 lg:pb-4'}`}`}
    >
      {/* The app's bar names the page on screen. */}
      <h1 className="sr-only">{m.nav_courses()}</h1>

      {!wide && (
        <PageHeading
          title={<h2 className={PAGE_TITLE}>{plan.meta.title}</h2>}
          summary={planSummary(plan)}
          actions={
            // A draft is drawn over the plan as it was: what would change the plan under it waits.
            <>
              {whatIfSource && canEdit && (
                <Button
                  disabled={dirty || replaying || levers !== null || now === null}
                  onClick={() => now !== null && changeLevers([newLever('hours', plan, now)])}
                >
                  {m.whatif_open()}
                </Button>
              )}
              {props.planAt && (
                <Button disabled={dirty || replaying || levers !== null} onClick={() => setReplaying(true)}>
                  {m.replay_open()}
                </Button>
              )}
              {canEdit && (
                <>
                  <Button disabled={dirty} onClick={() => setDialog('calendars')}>
                    {m.courses_manage()}
                  </Button>
                  <Button
                    primary
                    className="flex items-center gap-1.5"
                    icon={<Plus size={15} aria-hidden />}
                    label={m.new_course()}
                    disabled={dirty}
                    onClick={() => setDialog('course')}
                  />
                </>
              )}
            </>
          }
        />
      )}

      {error !== null && !dirty && (
        <p className="text-[0.84375rem] text-today-ink" role="alert">
          {error}
        </p>
      )}

      {levers !== null && whatIfSource ? (
        <WhatIfPanel
          plan={plan}
          now={now}
          source={whatIfSource}
          initial={levers}
          onLevers={changeLevers}
          autoShow={autoShow}
          against={against}
          onKept={(count) => {
            changeLevers(null)
            setApplied({ count, steps: 1 })
          }}
          onLeave={() => changeLevers(null)}
        />
      ) : replaying && props.planAt ? (
        <ReplayPanel
          present={plan}
          history={view.history}
          planAt={props.planAt}
          now={now}
          onClose={() => setReplaying(false)}
        />
      ) : range ? (
        <div className={`grid grid-cols-1 items-start gap-4 ${lane ? 'lg:grid-cols-[minmax(0,1fr)_21.25rem]' : ''}`}>
          <div ref={chartBox} className="min-w-0">
            <TimelineChart
              height={fill}
              note={lane ? undefined : m.timeline_pick()}
              tools={
                <>
                  <Hint title={m.help_timeline_title()} text={m.help_timeline()} className="self-center" />
                  {/* Expand and Full screen are in the app's bar, which the wide layout leaves out. */}
                  {wide && toggleExpanded && (
                    <ScreenButtons
                      expanded={expanded}
                      expandHint={m.timeline_expand_hint()}
                      onToggleExpanded={toggleExpanded}
                      fullscreen={fullscreen.supported ? fullscreen : undefined}
                      className="py-1! text-[0.8125rem]"
                    />
                  )}
                </>
              }
              lanes={after}
              changes={changes}
              moved={moved}
              range={range}
              now={now}
              selected={selected}
              working={draft.working}
              edit={edit}
              fixedDeadlines={fixed}
              load={load}
              away={away}
            />
          </div>
          {lane && (
            <div className="min-w-0 overflow-y-auto" style={fill === undefined ? undefined : { maxHeight: fill }}>
              <CoursePanel
                lane={lane}
                change={selected === null ? undefined : changes.get(selected)}
                edit={course}
                warnings={preview?.warnings.filter((w) => w.event.calendar === selected) ?? []}
                working={selected !== null && draft.working.has(selected)}
                failed={selected === null ? undefined : draft.failed.get(selected)}
                today={today}
                bounds={boundsOf(selected)}
                onEdit={editable && selected !== null ? (patch) => change(selected, patch) : undefined}
                onStartOn={editable && selected !== null ? (day) => startOn(selected, day) : undefined}
                canRebalance={rebalance !== undefined}
                onMore={editable && selected !== null ? () => setMore(selected) : undefined}
                onAside={editable && !dirty && selected !== null ? () => void setAside(selected) : undefined}
                onClose={() => setSelected(null)}
              />
            </div>
          )}
        </div>
      ) : (
        <p className="rounded-2xl border border-line bg-surface px-5 py-10 text-center text-[0.875rem] text-muted">
          {m.timeline_empty()}
        </p>
      )}

      {!wide && (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2 lg:grid-rows-[auto_1fr]">
          {now !== null && (
            <CushionCard
              plan={plan}
              now={now}
              busy={around.blocks}
              onReschedule={editable && rebalance && !dirty ? setMore : undefined}
            />
          )}
          {canEdit && now !== null && (
            <div className="min-w-0 rounded-2xl border border-line bg-surface p-4 *:mt-0! empty:hidden md:p-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
              <CourseQueue plan={plan} onChange={store} />
            </div>
          )}
          <div className="min-w-0 lg:col-start-1">
            <CourseLife plan={plan} onChange={canEdit ? store : undefined} onOpenNotes={props.onOpenNotes} />
          </div>
        </div>
      )}

      {dirty ? (
        <DraftBar
          courses={draft.courses.size}
          sessions={moved.size}
          warnings={preview?.warnings.length ?? 0}
          problem={error ?? (preview?.problem ? m.timeline_problem({ reason: preview.problem.message }) : null)}
          working={draft.working.size > 0}
          ready={draft.ready}
          saving={saving}
          onReview={() => setReviewing(true)}
          onDiscard={() => {
            draft.discard()
            setError(null)
          }}
          onApply={() => void apply()}
        />
      ) : (
        applied !== null && (
          <AppliedBar
            count={applied.count}
            text={applied.text}
            onUndo={() => void undo(applied.steps)}
            onDismiss={() => setApplied(null)}
          />
        )
      )}

      <DraftReview
        open={reviewing && dirty}
        plan={plan}
        preview={preview}
        ready={draft.ready}
        saving={saving}
        onApply={() => void apply()}
        onClose={() => setReviewing(false)}
      />

      <LeaveDraftDialog
        open={leaving !== undefined}
        onStay={() => leaving?.onStay()}
        onLeave={() => leaving?.onLeave()}
      />

      {canEdit && (
        <>
          <CalendarsDialog
            plan={plan}
            open={dialog === 'calendars'}
            onChange={async (one) => {
              await onChangeAll([one])
              setStepHere(true)
            }}
            undo={
              stepHere &&
              step !== undefined && {
                label: describeWhole(step),
                run: async () => {
                  await onTravel(view.history.cursor - 1)
                  setStepHere(false)
                },
              }
            }
            trashCount={0}
            onNewCourse={() => setDialog('course')}
            onClose={() => {
              setDialog(null)
              setStepHere(false)
            }}
          />
          <NewCourseDialog
            plan={plan}
            now={now}
            open={dialog === 'course'}
            onApply={async (stored) => {
              await onChangeAll(stored)
              setApplied({ count: stored.length, steps: stored.length })
            }}
            onClose={() => setDialog(null)}
            intake={props.intake}
            around={around.read}
          />
        </>
      )}

      {today !== null && (
        <RescheduleDialog
          plan={plan}
          from={more === null ? null : today}
          preset={more === null ? undefined : { calendar: more, mode: 'move' }}
          rebalance={rebalance}
          onApply={async (stored) => {
            await onChangeAll(stored)
            if (more !== null) draft.set(more, null)
            setApplied({ count: stored.length, steps: stored.length })
          }}
          onClose={() => setMore(null)}
        />
      )}
    </div>
  )
}
