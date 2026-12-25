import { fmtDay, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  DAY,
  HOUR,
  addDays,
  awayOffers,
  deadlineOf,
  doneWithoutTime,
  hiddenCalendarIds,
  isMissed,
  isSession,
  keptAway,
  mondayOf,
  moduleOverruns,
  moveOccurrence,
  moveRepeats,
  FREE_SLOT_DAYS,
  ONWARD_DAYS,
  nearestFreeSlot,
  nowMinsk,
  occurrences,
  overCourseIds,
  offerChange,
  parseLocal,
  planLabels,
  planStart,
  removeOccurrence,
  removeRepeats,
  sessionMoves,
  sessionTrail,
  shownPlan,
  startOfDay,
  startOfMonth,
  toLocalString,
  ymd,
  zoneShift,
  providerOfConnection,
  type BusyBlock,
  type HistoryStep,
  type Occurrence,
  type Plan,
  type PlanChange,
  type PlanEvent,
  type RepeatScope,
  type DayKind,
} from '@lc/plan-domain'
import { planFileName } from '@lc/plan-domain/ics'
import {
  answeredBy,
  conflictMove,
  courseFinishes,
  dayClose,
  easeWeeks,
  hourPreference,
  returnOffer,
  reviewOffers,
  wayBack,
  intoHours,
  leverHandOver,
  outsideHours,
  startCheck,
} from '@lc/plan-domain/insights'
import type { IntakeAnswer } from '@lc/plan-domain/intake'
import { previewUpdate, type UpdatePreview } from '@lc/plan-domain/protocol'
import type { RebalanceAnswer, RebalanceRequest } from '@lc/plan-domain/rebalance'
import { blocksOf, type OtherEvent } from '@lc/plan-domain/sync'
import { Hint, motionDuration, PAGE_WIDTH, useFullscreen, useHelpMode, useIconsOnly, useShortcuts } from '@lc/ui'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { Backlog, UnfinishedRow, useUnfinished } from '../../../features/backlog'
import {
  BusyFeedDialog,
  OtherCalendarRows,
  OtherEventCard,
  placeBusyOf,
  useBusy,
  useHiddenOthers,
  useOthers,
  type BusySource,
  type OthersSource,
} from '../../../features/busy-overlay'
import {
  attentionOf,
  CalendarReviewBar,
  CalendarReviewDialog,
  CalendarSyncDialog,
  IntegrationsDialog,
  takenFromApps,
  useCalendarSync,
  useSeenFromApps,
  type CalendarSyncSource,
  type CalendarSyncStatus,
} from '../../../features/calendar-sync'
import { CatchUpDialog } from '../../../features/catch-up'
import { CommandPalette, type Command } from '../../../features/command-palette'
import { EventDialog } from '../../../features/edit-event'
import { CalendarsButton, useHiddenCalendars } from '../../../features/filter-calendars'
import { GoalDraftsBar, GoalDraftsDialog, draftedSessions, draftsText } from '../../../features/goals/drafts'
import { describeStep, HistoryDialog } from '../../../features/history'
import { ShortcutsDialog } from '../../../features/keyboard-shortcuts'
import { LogDoneDialog, ResizedDoneDialog, UnloggedBar, type ResizedDone } from '../../../features/log-done'
import { CalendarsDialog, NewCourseDialog, RoutineDialog } from '../../../features/manage-calendars'
import { FileBanner, PlanFileReader, type PlanLibrary } from '../../../features/open-plan-file'
import { ModuleResult, useDismissedReviews } from '../../../features/plan-reviews'
import { CountdownDialog, DaysOffDialog, ImportAwayDialog, SettingsDialog } from '../../../features/plan-settings'
import { useReminders } from '../../../features/reminders'
import {
  OpenedOfferBar,
  pullOffer,
  PullOfferBar,
  RescheduleDialog,
  type ReschedulePreset,
  ConflictBar,
  useConflicts,
  type ConflictsSource,
} from '../../../features/reschedule'
import { FinishCards, useCourseFinish } from '../../../features/results/course-finish'
import { SecondZoneDialog, useSecondZone } from '../../../features/second-zone'
import { TrashDialog } from '../../../features/trash'
import { useSeenWeeks, WeekResult, WeekReviewDialog } from '../../../features/week-review'
import {
  connectionName,
  eventKey,
  type SessionActions,
  uniqueBlocks,
  useModKey,
  useNow,
  usePlaceBusy,
  useAnswered,
} from '../../../shared/lib'
import {
  daysText,
  DayOffAskDialog,
  OTHER_GREY,
  RepeatScopeDialog,
  askedChanges,
  changeGroups,
  changeStart,
  dayKindName,
  type AskedChanges,
  type ChangePrice,
  type ChangeRow,
  type ShownSource,
  ReturnCard,
  WayBackCard,
  IntoHoursCard,
  StartCheckCard,
  UndoBar,
} from '../../../shared/ui'
import { AgendaList } from '../../../widgets/agenda-list'
import { BudgetLine } from '../../../widgets/budget-panel'
import { ChangePreview } from '../../../widgets/change-preview'
import { FreeWindows } from '../../../widgets/free-windows'
import { MonthGrid } from '../../../widgets/month-grid'
import { closeLine, NowNext } from '../../../widgets/now-next'
import { Runway } from '../../../widgets/runway'
import {
  DebriefPrompt,
  NotesDialog,
  SessionNotes,
  SessionPrepPanel,
  useNotes,
  type NotesSource,
} from '../../../widgets/session-notes'
import { WeekGrid, type Landing } from '../../../widgets/week-grid'
import { YearGrid } from '../../../widgets/year-grid'
import { buildActions, type DialogName } from '../model/build-actions'
import {
  toCommands,
  toDisplayItems,
  toMenuItem,
  toMenuItems,
  toShortcutRows,
  toShortcuts,
} from '../model/planner-actions'
import type { PlannerSearch } from '../model/search'
import type { SlideHint } from '../model/slide'
import { useAwayElsewhere } from '../model/use-away-elsewhere'
import { useDialogFlags } from '../model/use-dialog-flags'
import { useEventDraft } from '../model/use-event-draft'
import { useFreeWindows } from '../model/use-free-windows'
import { useGridSelection } from '../model/use-grid-selection'
import { useOpenedDays } from '../model/use-opened-days'
import { usePlanSession, type PlannerPlan, type PlanSession } from '../model/use-plan-session'
import { usePlannerView } from '../model/use-planner-view'
import { useQuietChange } from '../model/use-quiet-change'
import { useRunwayOpen } from '../model/use-runway-open'
import { useShownChange } from '../model/use-shown-change'
import { useSickLeave } from '../model/use-sick-leave'
import { useWidePanels, type WidePanels } from '../model/use-wide-panels'
import { AttentionRow, type Notice } from './AttentionRow'
import { AwayElsewhereBar } from './AwayElsewhereBar'
import { InsightTabs } from './InsightTabs'
import { PlanHeading } from './PlanHeading'
import { PlannerToolbar } from './PlannerToolbar'
import { RuleWarningBar } from './RuleWarningBar'
import { SelectionBar } from './SelectionBar'
import { SickBar } from './SickBar'

/** The part of the view kept in the URL, and how to change it */
export interface PlannerUrl {
  /** The week, the view, the open event */
  search: PlannerSearch
  /**
   * Merges the given keys into the URL; `undefined` removes a key. `hint` says which way the period goes, for a
   * host that animates the change.
   */
  onSearchChange: (patch: PlannerSearch, hint?: SlideHint) => void
}

/** What the host may be able to do beyond the plan itself; each one the host lacks is left out and its controls hide */
export interface PlannerAbilities {
  /** Present when the host keeps plan files with versions: the plan file reader lists them */
  library?: PlanLibrary | undefined
  /** Present when the host can read the person's own calendar: its busy time is drawn behind the plan */
  busy?: BusySource | undefined
  /**
   * Present where the owner can show account calendars beside the plan: their events are drawn read-only and study is
   * placed around their busy time. Absent where the plan is read-only
   */
  others?: OthersSource | undefined
  /**
   * Present where the owner can show account calendars: the sessions an event of theirs sits on are offered a new place,
   * moved only when the person accepts. Absent where the plan is read-only
   */
  conflicts?: ConflictsSource | undefined
  /** The calendar apps the host can keep the plan in and read edits made there back from; absent where it cannot */
  sync?: readonly CalendarSyncSource[] | undefined
  /** Present when the host can work out a re-balance of a calendar: the Reschedule dialog then offers it */
  rebalance?: ((plan: Plan, request: RebalanceRequest, options?: boolean) => Promise<RebalanceAnswer>) | undefined
  /**
   * Present when the host has a focus page: called with the uid of the session to time there, and `start` when the
   * page is to start its stopwatch as it opens, as Continue now does
   */
  focus?: ((uid: string, start?: boolean | 'reopen') => void) | undefined
  /**
   * Present when the host has the Courses page: opens What if there with the lever this word names (`leverHandOver`),
   * beside another as the first option when given
   */
  whatIf?: ((lever: string, against?: string) => void) | undefined
  /** Present when the host keeps the person's notes on their sessions: the card of a session shows and edits them */
  notes?: NotesSource | undefined
  /**
   * Present when the host reads course pages for their owner: New course then fills its module list from a course's
   * address. It stores nothing.
   */
  intake?: ((url: string) => Promise<IntakeAnswer>) | undefined
}

/** What other modules and the host put into the page: their own controls and dialogs */
export interface PlannerSlots {
  /** More actions that work on the plan as it is shown now, such as export: at the end of the plan's name row */
  renderActions?: ((shown: { plan: Plan; hidden: ReadonlySet<string> }) => ReactNode) | undefined
  /** The export dialog, from the module that writes the files: the calendar integrations offer it when present */
  renderExport?:
    | ((dialog: { plan: Plan; hidden: ReadonlySet<string>; open: boolean; onClose: () => void }) => ReactNode)
    | undefined
  /** The dialog of the addresses given to others, from the module that writes the files; offered when present */
  renderShare?: ((dialog: { plan: Plan; open: boolean; onClose: () => void }) => ReactNode) | undefined
  /** What comes next, shown in the calendar's own bar where the app's bar is gone */
  next?: ReactNode
  /** Host actions listed in the command palette, such as the theme */
  commands?: readonly Command[] | undefined
}

/** What the planner page takes from its host */
export interface PlannerPageProps {
  /** The plan on screen and how it is changed */
  plan: PlannerPlan
  /** The part of the view kept in the URL */
  url: PlannerUrl
  /** What the host can do besides; absent, the page offers none of it */
  abilities?: PlannerAbilities | undefined
  /** The controls and dialogs the host adds to the page */
  slots?: PlannerSlots | undefined
}

const NO_CALENDARS: ReadonlySet<string> = new Set()
const NO_APPS: readonly CalendarSyncSource[] = []

/**
 * What the notice says about the latest edits taken from calendar connections, oldest first. A step names its
 * connection by id; `statuses` tell its account.
 */
function takenLabel(steps: HistoryStep[], statuses: readonly CalendarSyncStatus[]): string {
  const [first] = steps
  const apps = new Set(steps.map((step) => step.source))
  const [source] = apps
  if (!first || apps.size > 1 || !source) return m.sync_took_apps({ count: steps.length })
  const status = statuses.find((s) => s.connection === source)
  const provider = status?.provider ?? providerOfConnection(source)
  if (!provider) return m.sync_took_apps({ count: steps.length })
  const app = connectionName({ provider, account: status?.account ?? null })
  return steps.length > 1
    ? m.sync_took_many({ app, count: steps.length })
    : m.sync_took_one({ app, what: describeStep(first) })
}

/** Where the phone's home links to: the calendar's controls */
const CALENDAR_ID = 'plan-calendar'
/** Fewer sessions outside the study hours are taken as placed there on purpose (PL-hours-card) */
const OUTSIDE_LEAST = 3
/** Where the preview stands beside the grid rather than in a sheet below it: Tailwind's `lg` */
const SIDE_COLUMN = '(min-width: 64rem)'

/**
 * The whole planner: the toolbar, the calendar in one of its views, the side panel and every dialog. It loads and
 * saves nothing itself. The host passes the plan and the URL state in and receives each edit as one `PlanChange`
 * and each undo or redo as a position in the history.
 */
export function PlannerPage({ plan: hostPlan, url, abilities, slots }: PlannerPageProps) {
  const { search, onSearchChange } = url
  const {
    library,
    busy,
    others: othersSource,
    conflicts: conflictsSource,
    sync,
    rebalance,
    focus: onFocus,
    notes: notesSource,
    whatIf: openWhatIf,
  } = abilities ?? {}
  const { renderActions, renderExport, renderShare, commands, next: nextUp } = slots ?? {}
  const now = useNow()
  const mod = useModKey()
  const { hidden, toggle, solo, showOnly, showAll, reset } = useHiddenCalendars()
  const stored = usePlanSession(hostPlan)
  const { plan: wholePlan } = stored
  const notes = useNotes(notesSource)
  // A change shown on the calendar before it is stored: every view draws the plan as it would be, and nothing can be
  // edited until it is stored or dropped, so that no edit is made to sessions that are not where they look.
  const shownChange = useShownChange(wholePlan, stored.revision)
  const { preview: proposedPlan, proposed, shown } = shownChange
  const canEdit = stored.canEdit && !proposedPlan
  // The bars that wait for an answer stay while a change is shown, out of reach: the calendar must not move under it.
  const noticing = stored.canEdit
  // Calendars hidden from the list are out of every view; what saves, exports or re-plans still gets the whole plan.
  const storedPlan = useMemo(() => shownPlan(wholePlan), [wholePlan])
  const plan = useMemo(() => (proposedPlan ? shownPlan(proposedPlan.after) : storedPlan), [proposedPlan, storedPlan])
  const nav = usePlannerView(plan, search, onSearchChange)
  const { view, weekStart } = nav
  const fullscreen = useFullscreen()
  // The whole screen is for the calendar: it is laid out as Expand lays it out.
  const expanded = nav.expanded || fullscreen.on
  const widePanels = useWidePanels()
  const runway = useRunwayOpen()
  // What is remembered for the wide layout never hides a panel of the regular one.
  const side: WidePanels = expanded ? widePanels.shown : { next: true, insights: true }
  const timeGrid = view === 'week' || view === 'day'
  // The side column takes the width a wide window has to spare: from 1800px two panels stand side by side.
  const bothPanels = side.next && side.insights
  // Beside a shown change the week narrows rather than scroll: the panel is narrower until 1280px.
  const sideColumn = shown
    ? 'lg:grid-cols-[minmax(0,1fr)_18.75rem] xl:grid-cols-[minmax(0,1fr)_23.75rem]'
    : bothPanels
      ? 'lg:grid-cols-[minmax(0,1fr)_17.5rem] xl:grid-cols-[minmax(0,1fr)_21.25rem] 2xl:grid-cols-[minmax(0,1fr)_42.5rem]'
      : side.next || side.insights
        ? 'lg:grid-cols-[minmax(0,1fr)_17.5rem] xl:grid-cols-[minmax(0,1fr)_21.25rem]'
        : ''
  const kept = useCallback((o: Occurrence) => !(nav.hideDone && o.done), [nav.hideDone])
  const selection = useGridSelection({
    plan,
    hidden,
    kept,
    nav,
    canEdit,
    saved: stored.saved,
    change: (next) => quiet.change(next),
  })
  // The stored plan, not a proposal's preview: a preview that finishes a course is not a finish (REW-finish-burst). A
  // library file open is a copy to try things on: what it finishes is not the owner's finish.
  const finishes = useCourseFinish(wholePlan, now, { arrived: stored.canEdit && !stored.file })
  const answering = (changes: readonly PlanChange[]) => {
    if (!stored.file) finishes.answering(changes.flatMap(answeredBy))
  }
  // Undo, redo and every jump along the history come through here: the group goes back to where it was, and a
  // selection kept would point at slots its events have left.
  const session: PlanSession = {
    ...stored,
    change: (next) => {
      answering([next])
      return stored.change(next)
    },
    changeAll: (list) => {
      answering(list)
      return stored.changeAll(list)
    },
    travel: (cursor) => {
      selection.clear()
      return stored.travel(cursor)
    },
    travelOver: (cursor, over) => {
      selection.clear()
      return stored.travelOver(cursor, over)
    },
  }
  const quiet = useQuietChange(session)
  // A sign-in to a calendar app comes back to the page with its outcome: that app's dialog shows how it went.
  const dialogs = useDialogFlags<DialogName>([
    ...(search.link ? (['sync'] as const) : []),
    ...(search.open ? [search.open] : []),
  ])
  // The app's settings ask for a dialog of this page while it is open too, not only on the way to it.
  const [askedOpen, setAskedOpen] = useState(search.open)
  if (askedOpen !== search.open) {
    setAskedOpen(search.open)
    if (search.open) dialogs.show(search.open)
  }
  /** Closes a dialog another page may have asked for, and forgets that it was asked */
  const closeAsked = (name: NonNullable<PlannerSearch['open']>) => {
    dialogs.hide(name)
    if (search.open) onSearchChange({ open: undefined })
  }
  // Where Calendars opens: at the course priority when Reschedule's hint links to it.
  const [calendarsAt, setCalendarsAt] = useState<'queue' | undefined>(undefined)
  const showCalendars = (at?: 'queue') => {
    setCalendarsAt(at)
    dialogs.show('calendars')
  }
  const [shownApp, setShownApp] = useState<string | null>(search.link ?? null)
  const apps = useCalendarSync(sync ?? NO_APPS)
  const shownSource = sync?.find((source) => source.status.connection === shownApp)
  const shownStatus = apps.statuses.find((status) => status.connection === shownApp)
  const attention = apps.statuses.some((status) => attentionOf(status) !== null)
  // Edits from the apps come in by themselves; the latest ones get the same bar as a change made here.
  const fromApps = takenFromApps(session.history)
  const seenApps = useSeenFromApps(fromApps)
  const drafting = useEventDraft({ plan, hidden, now, first: nav.grid.start, days: nav.grid.days, canEdit })

  const [zone, setZone] = useSecondZone()
  const zoneAhead = zone ? zoneShift(zone, nav.grid.start + 12 * HOUR) : null
  // The city is enough to tell the clocks apart: `Europe/Warsaw` reads as Warsaw.
  const secondZone =
    zone && zoneAhead !== null
      ? { label: zone.slice(zone.lastIndexOf('/') + 1).replaceAll('_', ' '), shift: zoneAhead }
      : null

  // What the calendar shows: a week, or the weeks of the month grid.
  const shownFrom = view === 'month' ? nav.monthGridStart : weekStart
  const shownTo = shownFrom + (view === 'month' ? nav.monthWeeks : 1) * 7 * DAY
  const taken = useBusy(busy, shownFrom, shownTo)
  // A server read changes some connection's read time: the other calendars are read again then.
  const readKey = apps.statuses.map((status) => `${status.connection}:${status.readAt ?? ''}`).join(' ')
  const others = useOthers(othersSource, shownFrom, shownTo, readKey)
  // A meeting that landed, or a session moved, is a new read: the plan's steps and the calendars' reads name it.
  const conflicts = useConflicts(
    canEdit ? conflictsSource : undefined,
    `${session.history.cursor} ${session.history.steps.length} ${readKey}`,
  )
  // The placers look ahead from today whatever is on screen: what they go around, the own calendar's busy time and
  // the other calendars' busy events, is read for their own stretch.
  const placeBusy = placeBusyOf(busy, othersSource)
  const placeFrom = startOfDay(now ?? nowMinsk())
  const placeTo = placeFrom + (FREE_SLOT_DAYS + 1) * DAY
  const placing = usePlaceBusy(placeBusy, placeFrom, placeTo, readKey)
  // The free slot of a session open in its card looks four weeks on from its start, past that stretch too.
  const opened = wholePlan.events.find((e) => e.uid === search.event)
  const openedFrom = opened ? startOfDay(Math.max(placeFrom, parseLocal(opened.start))) : placeFrom
  const placingOpened = usePlaceBusy(
    placeBusy,
    Math.max(placeTo, openedFrom),
    openedFrom + (FREE_SLOT_DAYS + 1) * DAY,
    readKey,
  )
  const hiddenOthers = useHiddenOthers()
  const otherCalendarsOn = others.calendars.filter((c) => !hiddenOthers.hidden.has(c.key)).length
  // Show all means every calendar of the list, another app's too.
  const showEverything = () => {
    showAll()
    hiddenOthers.showAll()
  }
  const [openOther, setOpenOther] = useState<OtherEvent | null>(null)
  // A whole busy day of a connected calendar is drawn until it is kept as time away; then «Личное» shows it.
  const busyShown = useMemo(
    () => taken.blocks.filter((b) => !b.allDay || !keptAway(wholePlan, b)),
    [taken.blocks, wholePlan],
  )
  // The same for a whole day of an other calendar; one hidden from the grids still takes its time.
  const othersShown = useMemo(
    () =>
      others.events.filter(
        (o) =>
          !hiddenOthers.hidden.has(o.calendar) &&
          (!o.allDay ||
            o.free ||
            // One kept under its kind's name cannot be told from another kept so that day; the day is away either way.
            ![o.title, ''].some((title) => keptAway(wholePlan, { title, s: o.s, e: o.e, allDay: true }))),
      ),
    [others.events, hiddenOthers.hidden, wholePlan],
  )
  const otherLayer = useMemo(() => {
    const byKey = new Map(others.calendars.map((c) => [c.key, c]))
    return {
      events: othersShown,
      colorOf: (key: string) => byKey.get(key)?.color ?? OTHER_GREY,
      nameOf: (key: string) => byKey.get(key)?.name ?? '',
      onOpen: setOpenOther,
    }
  }, [others.calendars, othersShown])
  // What every placer on this page goes around: the busy calendar's time and the other calendars' busy events.
  const occupied = useMemo(
    () =>
      // A block read for the screen and for the placers counts once.
      uniqueBlocks([
        ...taken.blocks,
        ...blocksOf(others.events, true),
        ...placing.blocks,
        ...placingOpened.blocks,
      ]).toSorted((a, b) => a.s - b.s),
    [taken.blocks, others.events, placing.blocks, placingOpened.blocks],
  )
  // A change made without a form that newly keeps study off days with open sessions waits for the ask; a drop opens
  // it after the click that ends the drag, as the repeat prompt does.
  const [dayOffAsked, setDayOffAsked] = useState<AskedChanges | null>(null)
  const askFirst = (changes: PlanChange[]): boolean => {
    const waiting = canEdit ? askedChanges(wholePlan, changes) : null
    if (waiting) window.setTimeout(() => setDayOffAsked(waiting))
    return waiting !== null
  }
  const changeAsking = (changes: PlanChange[]) => (askFirst(changes) ? Promise.resolve() : session.changeAll(changes))
  // Kept over open sessions, a day of the connected calendar opens its form filled in, with the ask.
  const keepAway = (block: BusyBlock) => {
    const [offer] = awayOffers(wholePlan, [block])
    if (!offer) return
    const change = offerChange(offer)
    if (!askedChanges(wholePlan, [change])) void session.changeAll([change])
    else if (change.type === 'event.add') drafting.open(change.event)
    else if (change.type === 'day.save') {
      const { kind, from, to, name } = change.entry
      setDaysOffStart({ day: from, preset: { kind, to: to ?? from, name } })
      dialogs.show('daysOff')
    }
  }
  const [importingAway, setImportingAway] = useState(false)
  // A calendar that is connected but cannot be changed here has nothing to open.
  const busyAction = busy && (busy.save || busy.host) ? { host: busy.host } : undefined

  // The day Reschedule opens from, and the calendar it opens with; null while it is closed.
  /** Re-balances one calendar from a day: to finish before its deadline while that is still ahead. */
  const rebalanceFrom = (from: string, calendar: string) => {
    const deadline = deadlineOf(wholePlan, calendar)
    return {
      calendar,
      mode: 'rebalance',
      finishBy: deadline && deadline > from ? addDays(deadline, -1) : undefined,
    } satisfies ReschedulePreset
  }
  const [reschedule, setReschedule] = useState<{ from: string; preset?: ReschedulePreset | undefined } | null>(() => {
    if (!search.reschedule) return null
    const linked = wholePlan.calendars.find((c) => c.id === search.calendar)
    return { from: search.reschedule, preset: linked ? rebalanceFrom(search.reschedule, linked.id) : undefined }
  })
  const [overdueHidden, setOverdueHidden] = useState(false)
  // The take ahead whose offer was let go: the offer is for that step alone.
  const [pullDismissed, setPullDismissed] = useState<string | null>(null)
  // The week the review dialog shows when it is opened for one other than the week on screen.
  const [reviewMonday, setReviewMonday] = useState<number | null>(() =>
    search.review ? mondayOf(parseLocal(`${search.review}T00:00`)) : null,
  )
  const seenWeeks = useSeenWeeks()
  const finishCards = (home: boolean, className = 'mt-3') => (
    <FinishCards plan={wholePlan} shown={finishes.shown} onClose={finishes.close} home={home} className={className} />
  )
  // The session a tick just marked done, while the one question its end asks waits; skipped, it is gone for good.
  const [debrief, setDebrief] = useState<string | null>(null)
  const prep = (uid: string) => {
    const event = wholePlan.events.find((e) => e.uid === uid)
    return event ? (
      <SessionPrepPanel
        className="mt-1"
        plan={wholePlan}
        event={event}
        notes={notes}
        density="compact"
        links
        onDecide={canEdit ? session.change : undefined}
      />
    ) : null
  }
  const debriefCard = notes?.canWrite && debrief && (
    <div className="mt-3 empty:hidden">
      <DebriefPrompt key={debrief} notes={notes} plan={wholePlan} uid={debrief} onClose={() => setDebrief(null)} />
    </div>
  )
  const [unloggedHidden, setUnloggedHidden] = useState(false)
  // Done sessions without a time, in date order: the pace cannot count them until their time is filled in.
  const unlogged = useMemo(
    () =>
      plan.events
        .filter(doneWithoutTime)
        .toSorted((a, b) => a.start.localeCompare(b.start))
        .map((e) => e.uid),
    [plan],
  )
  /**
   * Sessions waiting for their times: marked done in bulk, or done without one. Kept as they were when the list
   * opened, so saving does not change its rows under it.
   */
  const [logDone, setLogDone] = useState<string[]>(() => (search.fill ? unlogged : []))
  const [resized, setResized] = useState<ResizedDone | null>(null)
  // A done session made longer or shorter may mean the time it took rather than a new plan: the page asks which.
  const moveInGrid = (o: Occurrence, slot: { s: number; e: number }) => {
    if (!selection.keys.has(eventKey(o))) selection.clear()
    if (o.done && isSession(o) && slot.e - slot.s !== o.e - o.s) setResized({ event: o, slot })
    else if (o.rrule) askScope({ o, slot })
    else {
      const change = moveOccurrence(o, slot)
      if (!askFirst([change])) quiet.change(change)
    }
  }
  // A repeat moved or removed in a calendar waits for the answer: this one, this and the following, or all.
  const [scoped, setScoped] = useState<{ o: Occurrence; slot: { s: number; e: number } | null } | null>(null)
  const [scoping, setScoping] = useState(false)
  const askScope = (asked: { o: Occurrence; slot: { s: number; e: number } | null }) => {
    setScoped(asked)
    // After the click that ends the drag: it would land on the dialog's backdrop and close it at once.
    window.setTimeout(() => setScoping(true))
  }
  const removeInGrid = (o: Occurrence) => {
    if (o.rrule) askScope({ o, slot: null })
    else quiet.change(removeOccurrence(o))
  }
  const pickScope = (scope: RepeatScope) => {
    setScoping(false)
    if (!scoped) return
    const { o, slot } = scoped
    const change = slot ? moveRepeats(o, slot, scope) : removeRepeats(o, ymd(o.s), scope)
    if (!askFirst([change])) quiet.change(change)
  }
  // An event moved from its card to a day that is not on screen takes the calendar along.
  const follow = (day: number) => {
    if (nav.hintTo(day)) nav.goTo(day)
  }
  // A date typed by hand passes through other dates, and the title is typed in the same form: the calendar goes
  // to the draft's day once it has stayed the same for a moment.
  const draftDay = useRef<{ day: number; timer: number } | null>(null)
  const followSoon = (day: number) => {
    if (draftDay.current?.day === day) return
    window.clearTimeout(draftDay.current?.timer)
    draftDay.current = { day, timer: window.setTimeout(() => latestFollow.current(day), 700) }
  }
  const latestFollow = useRef(follow)
  useEffect(() => {
    latestFollow.current = follow
  })
  useEffect(() => () => window.clearTimeout(draftDay.current?.timer), [])
  // Which repeat of a repeating event was opened, `YYYY-MM-DD`: the URL only names the series.
  const [pickedDay, setPickedDay] = useState<string | null>(null)

  const selected = plan.events.find((e) => e.uid === search.event) ?? null
  const select = (e: PlanEvent | Occurrence) => {
    setPickedDay('s' in e ? ymd(e.s) : null)
    onSearchChange({ event: e.uid })
  }
  // A plain click on an event in a grid: that event alone is wanted now.
  const openInGrid = (e: PlanEvent) => {
    selection.clear()
    select(e)
  }
  // A sitting of the unfinished row may be in any week: the grid goes there as it opens.
  const selectSitting = (e: PlanEvent) => {
    setPickedDay(null)
    onSearchChange({ ...nav.periodOf(parseLocal(e.start)), event: e.uid })
  }
  const trashCount = session.trash.events.length + session.trash.calendars.length
  const exportHidden = useMemo(() => new Set([...hidden, ...hiddenCalendarIds(wholePlan)]), [hidden, wholePlan])
  // Tidy's Finished courses takes the steps of these calendars, as the service's tidy does.
  const finishedCourses = useMemo(() => courseFinishes(wholePlan).map((finish) => finish.calendar), [wholePlan])
  const calendarNames = useMemo(() => new Map(wholePlan.calendars.map((c) => [c.id, c.name])), [wholePlan])

  const weekItems = useMemo(() => occurrences(plan, weekStart, weekStart + 7 * DAY, hidden), [plan, weekStart, hidden])
  const monthItems =
    view === 'month'
      ? occurrences(plan, nav.monthGridStart, nav.monthGridStart + nav.monthWeeks * 7 * DAY, hidden).filter(kept)
      : []
  const gridItems = weekItems.filter(
    // What began before these days and reaches into them is shown too.
    (o) => o.e > nav.grid.start && o.s < nav.grid.start + nav.grid.days * DAY && kept(o),
  )
  const yearItems = useMemo(
    () => (view === 'year' ? occurrences(plan, nav.yearStart, startOfMonth(nav.yearStart, 12), hidden) : []),
    [plan, hidden, view, nav.yearStart],
  )
  const allItems = useMemo(
    () => (view === 'list' ? occurrences(plan, planStart(plan), parseLocal(plan.meta.planEnd) + 8 * DAY, hidden) : []),
    [plan, hidden, view],
  )
  const today = now === null ? null : startOfDay(now)
  /** Reschedule from today, set to re-balance one course */
  const rescheduleCourse = (calendar: string) => {
    const from = ymd(today ?? weekStart)
    setReschedule({ from, preset: rebalanceFrom(from, calendar) })
  }
  // The day as stored, never as a shown change would make it: reminders keep their times, and the day at the top
  // neither moves what is next nor closes (REW-close-when) before the change is kept.
  const upcoming = useMemo(
    () =>
      today === null ? [] : occurrences(storedPlan, today, today + 21 * DAY, NO_CALENDARS).filter((o) => !o.allDay),
    [storedPlan, today],
  )

  const reminders = useReminders(upcoming)
  const [helpOn, toggleHelp] = useHelpMode()
  const [iconsOnly, toggleIconsOnly] = useIconsOnly()

  // Sessions that should be over and are not marked done: the plan and the reality have drifted apart.
  const overdue = useMemo(
    () =>
      now === null
        ? []
        : plan.events
            // A session ended on the study day still under way waits for its mark and is not overdue yet.
            .filter((e) => isMissed(e, now, plan.meta.studyTime))
            .toSorted((a, b) => a.start.localeCompare(b.start)),
    [plan, now],
  )
  // The sessions missed get one answer (PL-back-which).
  const again = useMemo(
    () => (now === null || !noticing || !canEdit ? null : wayBack(wholePlan, now)),
    [wholePlan, now, noticing, canEdit],
  )
  // Back from sick leave: the first weeks at a lowered share, offered once and never stored unseen (CAP-return-offer).
  const backFromLeave = useAnswered('learning-curve:return-offer')
  const comeBack = useMemo(
    () => (now === null || !noticing || !canEdit ? null : returnOffer(wholePlan, now)),
    [wholePlan, now, noticing, canEdit],
  )
  // Study hours set after the sessions leave them where they stood: one offer brings them in (PL-hours-card).
  const hoursAnswered = useAnswered('learning-curve:into-hours')
  const hoursKey = JSON.stringify(wholePlan.meta.studyTime ?? [])
  const outside = useMemo(
    () => (now === null || !noticing || !canEdit ? 0 : outsideHours(wholePlan, now).length),
    [wholePlan, now, noticing, canEdit],
  )
  const [hoursFull, setHoursFull] = useState('')
  // Courses about to start against the weeks really done: asked once for each start (WIF-start-check).
  const startAnswered = useAnswered('learning-curve:start-check')
  const starting = useMemo(
    () => (now === null || !noticing || !canEdit || !openWhatIf ? null : startCheck(wholePlan, now)),
    [wholePlan, now, noticing, canEdit, openWhatIf],
  )
  // Last week, while it had sessions and has no review kept yet.
  const lastMonday = today === null ? null : mondayOf(today) - 7 * DAY
  const lastWeekOpen = useMemo(
    () =>
      lastMonday !== null &&
      !wholePlan.weekNotes?.some((note) => note.week === ymd(lastMonday)) &&
      plan.events.some((e) => {
        const start = parseLocal(e.start)
        return isSession(e) && start >= lastMonday && start < lastMonday + 7 * DAY
      }),
    [plan, wholePlan.weekNotes, lastMonday],
  )
  // A session taken ahead, from the Mac or any client: the rest of its course may want a re-balance (PL-pull-offer).
  const pulled = useMemo(
    () => (now === null || !noticing || !rebalance ? null : pullOffer(wholePlan, session.history, now)),
    [wholePlan, session.history, now, noticing, rebalance],
  )
  // Days a change opened for study: nothing moves onto them by itself, so the re-balance that can is offered
  // (TA-opened-offer), here and in Days off, where the change is usually made.
  const freed = useOpenedDays(wholePlan, session.history, today, noticing && rebalance !== undefined)
  const openedOffer = freed.offer
  const openedDays = useMemo(() => {
    const offer = openedOffer
    if (!offer) return null
    return { count: offer.days.length, days: daysText(offer.days), calendar: offer.calendar }
  }, [openedOffer])
  const rescheduleOpened = () => {
    if (!openedDays || today === null) return
    dialogs.hide('daysOff')
    // From today, with nothing left as it is: the sessions that want the days are mostly the ones crowded before
    // them, and the person asked for these days whatever the browser remembers.
    const from = ymd(today)
    setReschedule({ from, preset: { ...rebalanceFrom(from, openedDays.calendar), freeze: 'none' } })
  }
  const dayActions: SessionActions | undefined = noticing
    ? {
        done: (uid) => setLogDone([uid]),
        skip: (uid) => quiet.change({ type: 'event.patch', uid, patch: { done: true, skipped: true } }),
        unskip: (uid) => quiet.change({ type: 'event.patch', uid, patch: { done: false } }),
        move: (o) => {
          // The whole plan: a hidden calendar's sessions still take their slots.
          const slot = nearestFreeSlot(wholePlan, {
            from: nowMinsk(),
            length: o.e - o.s,
            preferHour: new Date(o.s).getUTCHours(),
            except: { uid: o.uid, s: o.s, e: o.e, study: o.calendar !== 'personal' },
            busy: occupied,
            calendar: o.calendar,
            hours: hourPreference(wholePlan, nowMinsk()),
          })
          if (!slot) return null
          quiet.change({
            type: 'event.patch',
            uid: o.uid,
            patch: { start: toLocalString(slot.s), end: toLocalString(slot.e) },
          })
          return slot
        },
      }
    : undefined
  const sessionActions = canEdit ? dayActions : undefined

  const unfinished = useUnfinished({
    plan,
    hidden,
    wholePlan,
    busy: occupied,
    change: session.change,
    focus: onFocus,
    select: selectSitting,
  })

  // A missed session, or a sitting of the unfinished row, being dragged onto the grid.
  const [carried, setCarried] = useState<PlanEvent | null>(null)
  const dropCarried = (start: number) => {
    if (!carried) return
    // Not left to the end of the drag: the chip may be gone before it, and the grid would go on taking drops.
    setCarried(null)
    if (unfinished.drop(carried, start)) return
    const length = parseLocal(carried.end) - parseLocal(carried.start)
    quiet.change({
      type: 'event.patch',
      uid: carried.uid,
      patch: { start: toLocalString(start), end: toLocalString(start + length) },
    })
  }

  const free = useFreeWindows({ plan: wholePlan, weekStart, now, busy: occupied, carried })
  const freeWindows = free.windows && (
    <FreeWindows
      windows={free.windows}
      fits={free.fits}
      aimed={free.aimed}
      onPick={canEdit ? (w) => drafting.begin(toLocalString(w.s), toLocalString(Math.min(w.e, w.s + HOUR))) : undefined}
      carry={
        canEdit && free.carry
          ? {
              over: free.carry.over,
              drop: (w) => {
                const slot = free.carry?.landing(w)
                if (slot) dropCarried(slot.s)
              },
            }
          : undefined
      }
    />
  )

  // Finished modules that have no reviews yet; one is offered at a time.
  const declined = useDismissedReviews()
  const reviews = useMemo(() => (now === null || !noticing ? [] : reviewOffers(plan, now)), [plan, now, noticing])
  const waiting = reviews.filter((offer) => !declined.dismissed.includes(offer.key))
  const [offer] = waiting
  const offerNumbers = useMemo(
    () => offer && moduleOverruns(plan).find((o) => o.calendar === offer.calendar && o.title === offer.title),
    [plan, offer],
  )

  // One repeat of a series, not all of them: the one that was opened, or the first on screen after a reload.
  const selectedShown = selected
    ? (view === 'month' ? monthItems : gridItems).find(
        (o) => o.uid === selected.uid && (!pickedDay || ymd(o.s) === pickedDay),
      )
    : undefined
  const selectedKey = selectedShown ? eventKey(selectedShown) : null
  const dialogAnchor = () =>
    drafting.draft
      ? document.querySelector('[data-draft]')
      : selectedKey
        ? document.querySelector(`[data-key="${CSS.escape(selectedKey)}"]`)
        : null

  const allIds = plan.calendars.map((c) => c.id)
  const only = (id: string) => solo([id], allIds)
  const shift = () => setReschedule({ from: ymd(today ?? weekStart) })

  const { cursor, steps } = session.history
  const actions = buildActions({
    nav,
    canEdit,
    calendars: plan.calendars,
    // Ids of calendars gone from the plan may linger in the browser's memory: they hide nothing.
    hiddenCount: plan.calendars.filter((c) => hidden.has(c.id)).length + others.calendars.length - otherCalendarsOn,
    history: { cursor, total: steps.length, ...quiet },
    secondZone: secondZone?.label,
    integrations: { waiting: apps.held.length, attention },
    canShare: renderShare !== undefined,
    reminders: reminders.supported ? reminders : undefined,
    fullscreen: fullscreen.supported ? fullscreen : undefined,
    panels: expanded ? widePanels : undefined,
    help: { on: helpOn, toggle: toggleHelp },
    iconsOnly: { on: iconsOnly, toggle: toggleIconsOnly },
    trashCount,
    notesCount: notes ? [...notes.byKey.values()].filter((n) => n.markdown.trim()).length : undefined,
    overdueCount: overdue.length,
    open: dialogs.show,
    newEvent: () => drafting.begin(),
    shift,
    only,
    showAll: showEverything,
  })
  const palette: Command[] = [
    ...toCommands(actions),
    ...planLabels(plan).map((label): Command => ({
      id: `label:${label.name}`,
      label: m.palette_only_label({ label: label.name }),
      group: m.labels(),
      pinned: true,
      run: () => showOnly(label.calendars, allIds),
    })),
    ...(commands ?? []),
  ]

  useShortcuts({
    'mod+k': () => dialogs.show('palette'),
    '/': () => dialogs.show('palette'),
    ...toShortcuts(actions),
    'mod+z': quiet.undo,
    'mod+shift+z': quiet.redo,
    // The same key as `+` without Shift.
    '=': nav.zoomIn,
    arrowleft: () => nav.step(-1),
    arrowright: () => nav.step(1),
  })

  const appsNotice = noticing && fromApps.length > 0 && seenApps.unseen
  // What waits for an answer, in the order it is shown: folded into one line when there is more than one.
  const [daysOffStart, setDaysOffStart] = useState<{
    day: string
    preset?: { kind: DayKind; to: string; name?: string | undefined }
  } | null>(null)
  const openDaysOff = (day: string) => {
    setDaysOffStart({ day })
    dialogs.show('daysOff')
  }
  // A day set apart opens where it is changed, with its kind, its repeat and the sessions it leaves.
  const pick = (e: PlanEvent | Occurrence) =>
    e.away !== undefined && canEdit ? openDaysOff('s' in e ? ymd(e.s) : e.start.slice(0, 10)) : select(e)

  // The form a shown change came from stays parked until the change is kept, dropped or taken back to be edited.
  const endForm = (source: ShownSource | undefined) => {
    if (source === 'reschedule') setReschedule(null)
    if (source === 'day-off-ask') setDayOffAsked(null)
    if (source === 'days-off') dialogs.hide('daysOff')
    if (source === 'history') dialogs.hide('history')
  }
  const [travelShown, setTravelShown] = useState<number | null>(null)
  // Where the person was before a form opened, outside it and the preview: a dropped change gives the focus back.
  const lastOutside = useRef<HTMLElement | null>(null)
  const startedAt = useRef<HTMLElement | null>(null)
  useEffect(() => {
    const note = (e: FocusEvent) => {
      if (e.target instanceof HTMLElement && !e.target.closest('dialog, [data-preview], [role="menu"]')) {
        lastOutside.current = e.target
      }
    }
    document.addEventListener('focusin', note)
    return () => document.removeEventListener('focusin', note)
  }, [])
  const [said, setSaid] = useState('')
  // The way back has no form of its own: Edit opens the compared options it stands in front of.
  const editShown = () => {
    const source = shown?.source
    shownChange.drop()
    if (source === 'start-again') dialogs.show('catchUp')
    if (source === 'into-hours') dialogs.show('settings')
  }
  const endShown = () => {
    const source = shown?.source
    shownChange.drop()
    setSaid(m.preview_said_dropped())
    // A move along the history goes back to its window, where the point stays picked to choose again.
    if (source === 'history') {
      setTravelShown(null)
      return
    }
    endForm(source)
    const back = startedAt.current
    requestAnimationFrame(() => {
      if (back?.isConnected) back.focus({ preventScroll: true })
    })
  }
  // Below the side column the phone's home card stands above the calendar: a change shown in the sheet would be drawn
  // out of sight.
  useEffect(() => {
    if (!proposedPlan || window.matchMedia(SIDE_COLUMN).matches) return undefined
    const frame = requestAnimationFrame(() => document.getElementById(CALENDAR_ID)?.scrollIntoView({ block: 'start' }))
    return () => cancelAnimationFrame(frame)
  }, [proposedPlan])
  // A re-plan just stored lands in the week on screen: from the preview its old slots fade out, from its form its
  // sessions travel in from them.
  const [landing, setLanding] = useState<Landing | null>(null)
  useEffect(() => {
    if (!landing) return undefined
    const timer = setTimeout(() => setLanding(null), motionDuration('glow') + 200)
    return () => clearTimeout(timer)
  }, [landing])
  const land = (left: ReadonlyMap<string, { s: number; e: number }>, travel: boolean) =>
    setLanding(left.size ? { slots: left, travel, id: Date.now() } : null)
  async function storeShown() {
    const source = shown?.source
    const left = proposed
    const count = shown ? changeGroups(shown.preview.diff).reduce((sum, g) => sum + g.rows.length, 0) : 0
    const landed = () => {
      if (left) land(left, false)
      setSaid(m.preview_said_stored({ count }))
      focusLanded.current = true
    }
    if (!(await shownChange.store(source === 'history' ? travelThere : session.changeOver, landed))) return
    endForm(source)
    setTravelShown(null)
  }
  /** Moves the plan to the shown point over the revision the move was worked out on: a step's place moves with it */
  const travelThere = async (_changes: readonly PlanChange[], over: string | undefined): Promise<'stored' | 'stale'> =>
    travelShown === null ? 'stale' : session.travelOver(travelShown, over)
  /**
   * Shows on the calendar what moving the plan to a point of the history would do, worked out by the host; false,
   * showing nothing, when no event changes its time. Rejects with the reason when the move does not fit the plan.
   */
  async function showTravel(to: number): Promise<boolean> {
    const worked = await session.previewTravel(to)
    if (worked.preview.problem) throw new Error(worked.preview.problem.message)
    const moves = worked.preview.diff.changed.some(
      ({ before, after }) => before.start !== after.start || before.end !== after.end,
    )
    if (!moves) return false
    showChange([], null, 'history', worked)
    setTravelShown(to)
    return true
  }
  // After Apply the panel is gone: the first block that moved in the week on screen takes the focus, or where the
  // person started when none did.
  const focusLanded = useRef(false)
  useEffect(() => {
    if (!focusLanded.current || shown) return undefined
    focusLanded.current = false
    const frame = requestAnimationFrame(() => {
      const first = document.querySelector<HTMLElement>('[data-landed]') ?? startedAt.current
      if (first?.isConnected) first.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [shown, landing])
  async function changeAllLanding(changes: PlanChange[]) {
    const before = previewUpdate(wholePlan, changes).diff.changed.filter((c) => c.before.start !== c.after.start)
    await session.changeAll(changes)
    land(
      new Map(before.map((c) => [c.before.uid, { s: parseLocal(c.before.start), e: parseLocal(c.before.end) }])),
      true,
    )
  }
  // A change is shown from the week it starts in, on a grid that can show the week.
  function showChange(
    changes: PlanChange[],
    price: ChangePrice | null,
    source: ShownSource,
    worked?: { preview: UpdatePreview; over?: string | undefined },
  ) {
    if (!shownChange.show(changes, price, source, worked)) return
    startedAt.current = lastOutside.current
    const groups = changeGroups((worked?.preview ?? previewUpdate(wholePlan, changes)).diff)
    setSaid(m.preview_said_shown({ count: groups.reduce((sum, g) => sum + g.rows.length, 0) }))
    const start = changeStart(groups)
    if (start) turnTo(parseLocal(start))
  }
  function startAgain() {
    if (again?.way) showChange(again.changes, null, 'start-again')
  }
  async function showInHours() {
    const from = nowMinsk()
    const around = (await placeBusy?.(startOfDay(from), startOfDay(from) + (ONWARD_DAYS + 1) * DAY)) ?? []
    const { changes } = intoHours(wholePlan, from, around)
    setHoursFull(changes.length ? '' : hoursKey)
    if (changes.length) showChange(changes, null, 'into-hours')
  }
  // Settings asks for the sessions to be shown in the hours it keeps, once.
  useEffect(() => {
    if (!search.intoHours || now === null) return
    if (canEdit) void showInHours()
    onSearchChange({ intoHours: undefined })
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- one show per arrival
  }, [search.intoHours, now === null])
  function easeBack(weeks: { monday: number; share: number }[]) {
    if (!comeBack || now === null) return
    backFromLeave.add(comeBack.key)
    const eased = easeWeeks(
      wholePlan,
      weeks.map(({ monday, share }) => ({ monday, capacity: { share } })),
      now,
    )
    showChange(eased.changes, null, 'return')
  }
  // Today hands over the shares it chose for the weeks back from sick leave: the plan is shown on arrival, once.
  useEffect(() => {
    if (!search.returnWeeks || now === null) return
    const shares = search.returnWeeks.split(',').map(Number)
    if (comeBack) {
      easeBack(
        comeBack.weeks.map(({ monday }, i) => ({ monday, share: shares[i] ?? 1 })).filter(({ share }) => share < 1),
      )
    }
    onSearchChange({ returnWeeks: undefined })
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- one show per arrival
  }, [search.returnWeeks, now === null])
  // The Today page asks for the new plan to be shown on arrival, once.
  useEffect(() => {
    if (!search.startAgain || now === null) return
    if (again) startAgain()
    onSearchChange({ startAgain: undefined })
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- one show per arrival
  }, [search.startAgain, now === null])
  const turnTo = (at: number) => (view === 'week' || view === 'day' ? nav.goTo(at) : nav.showWeek(at))
  // The block of a row chosen in the list: scrolled into view once its week is on screen.
  const [chosen, setChosen] = useState<{ uid: string } | null>(null)
  useEffect(() => {
    if (!chosen) return undefined
    const frame = requestAnimationFrame(() =>
      document
        .querySelector(`[data-proposed="${CSS.escape(chosen.uid)}"]`)
        ?.scrollIntoView({ block: 'center', inline: 'nearest' }),
    )
    return () => cancelAnimationFrame(frame)
  }, [chosen, nav.grid.start])
  const chooseRow = (row: ChangeRow) => {
    shownChange.choose(row.uid)
    turnTo(parseLocal(row.event.start))
    setChosen({ uid: row.uid })
  }

  const sick = useSickLeave(wholePlan, today, noticing ? changeAsking : undefined)
  const sickName = sick.entry ? (sick.entry.name ?? dayKindName(sick.entry.kind)) : ''

  const elsewhere = useAwayElsewhere(wholePlan, noticing ? session.changeAll : undefined)
  const oneConflict = conflicts.offers.length === 1 ? conflicts.offers[0] : undefined
  const drafts = useMemo(() => (canEdit ? draftedSessions(wholePlan) : []), [canEdit, wholePlan])
  const asks: Notice[] = [
    ...(noticing && conflicts.offers.length > 0
      ? [
          {
            key: 'conflicts',
            title: oneConflict
              ? m.conflict_title_one({ session: oneConflict.session.title })
              : m.conflict_title_many({ count: conflicts.offers.length }),
            bar: (
              <ConflictBar
                offers={conflicts.offers}
                onAccept={(asked, at) => {
                  const slot = asked.slots[at]
                  if (!slot) return
                  conflicts.hide(asked.key)
                  quiet.changeAll(conflictMove(asked, slot))
                }}
                onKeep={(key) => void conflicts.keep(key)}
                onReschedule={rebalance ? rescheduleCourse : undefined}
              />
            ),
          },
        ]
      : []),
    ...(elsewhere.events.length
      ? [
          {
            key: 'away-elsewhere',
            title: m.away_elsewhere_bar({ count: elsewhere.events.length }),
            bar: (
              <AwayElsewhereBar
                events={elsewhere.events}
                personal={wholePlan.calendars.find((c) => c.system)?.name ?? ''}
                busy={elsewhere.busy}
                error={elsewhere.error}
                onMove={elsewhere.move}
                onKeep={elsewhere.keep}
              />
            ),
          },
        ]
      : []),
    ...(sick.entry
      ? [
          {
            key: 'sick',
            title: m.sick_bar({ name: sickName }),
            bar: (
              <SickBar name={sickName} busy={sick.busy} error={sick.error} onStill={sick.still} onBack={sick.back} />
            ),
          },
        ]
      : []),
    ...(comeBack && !backFromLeave.has(comeBack.key)
      ? [
          {
            key: 'return',
            title: m.return_title(),
            bar: (
              <ReturnCard
                plan={wholePlan}
                now={now ?? nowMinsk()}
                offer={comeBack}
                onSet={easeBack}
                onDismiss={() => backFromLeave.add(comeBack.key)}
              />
            ),
          },
        ]
      : []),
    ...(outside >= OUTSIDE_LEAST && !hoursAnswered.has(hoursKey)
      ? [
          {
            key: 'into-hours',
            title: m.into_hours_count({ count: outside }),
            bar: (
              <IntoHoursCard
                count={outside}
                full={hoursFull === hoursKey}
                onShow={() => void showInHours()}
                onKeep={() => hoursAnswered.add(hoursKey)}
              />
            ),
          },
        ]
      : []),
    ...(starting && openWhatIf && !startAnswered.has(starting.key)
      ? [
          {
            key: 'start-check',
            title: m.start_check_title({ date: fmtDay(parseLocal(`${starting.from}T00:00`)) }),
            bar: (
              <StartCheckCard
                check={starting}
                onLook={(lever, against) => {
                  const word = leverHandOver(lever)
                  const other = against && leverHandOver(against)
                  if (word !== null) openWhatIf(word, other ?? undefined)
                }}
                onKeep={() => startAnswered.add(starting.key)}
              />
            ),
          },
        ]
      : []),
    ...(openedDays
      ? [
          {
            key: 'opened',
            title: m.opened_offer({ days: openedDays.days, count: openedDays.count }),
            bar: (
              <OpenedOfferBar
                days={openedDays.days}
                count={openedDays.count}
                className="mb-3"
                onRebalance={rescheduleOpened}
                onDismiss={freed.dismiss}
              />
            ),
          },
        ]
      : []),
    ...(pulled && pulled.key !== pullDismissed
      ? [
          {
            key: 'pulled',
            title: m.pull_offer_title({ title: pulled.title }),
            bar: (
              <PullOfferBar
                offer={pulled}
                course={wholePlan.calendars.find((c) => c.id === pulled.calendar)?.name ?? pulled.calendar}
                onRebalance={() => rescheduleCourse(pulled.calendar)}
                onDismiss={() => setPullDismissed(pulled.key)}
              />
            ),
          },
        ]
      : []),
    ...(drafts.length > 0
      ? [
          {
            key: 'goal-drafts',
            title: draftsText(wholePlan, drafts),
            bar: <GoalDraftsBar plan={wholePlan} drafts={drafts} onReview={() => dialogs.show('goalDrafts')} />,
          },
        ]
      : []),
    ...(noticing && apps.held.length > 0
      ? [
          {
            key: 'held',
            title: m.sync_review_bar({ count: apps.held.length }),
            bar: <CalendarReviewBar count={apps.held.length} onReview={() => dialogs.show('syncReview')} />,
          },
        ]
      : []),
    ...(appsNotice
      ? [
          {
            key: 'apps',
            title: takenLabel(fromApps, apps.statuses),
            bar: (
              <UndoBar
                notice
                label={takenLabel(fromApps, apps.statuses)}
                onUndo={() => quiet.back(fromApps.length)}
                onHistory={() => dialogs.show('history')}
                onDismiss={seenApps.dismiss}
              />
            ),
          },
        ]
      : []),
  ]
  const warnings: Notice[] = [
    ...(noticing && overdue.length > 0 && !overdueHidden
      ? [
          {
            key: 'overdue',
            title: m.overdue({ count: overdue.length }),
            bar: again && now !== null && (
              <>
                <WayBackCard
                  plan={wholePlan}
                  now={now}
                  offer={again}
                  onStart={startAgain}
                  onMark={() => setLogDone(overdue.map((e) => e.uid))}
                  onOther={() => dialogs.show('catchUp')}
                  onDismiss={() => setOverdueHidden(true)}
                />
                {timeGrid && !again.stretch && (
                  <Backlog plan={plan} events={overdue} onSelect={select} onCarry={setCarried} />
                )}
              </>
            ),
          },
        ]
      : []),
    ...(noticing && unlogged.length > 0 && !unloggedHidden
      ? [
          {
            key: 'unlogged',
            title: m.unlogged_bar({ count: unlogged.length }),
            bar: (
              <UnloggedBar
                count={unlogged.length}
                onFill={() => setLogDone(unlogged)}
                onDismiss={() => setUnloggedHidden(true)}
              />
            ),
          },
        ]
      : []),
  ]

  // What was achieved: folded last into the same line, and never counted with what waits (LOOP-results-apart).
  const results: Notice[] = [
    ...(noticing && lastWeekOpen && lastMonday !== null && now !== null && !seenWeeks.seen.includes(ymd(lastMonday))
      ? [
          {
            key: 'week',
            title: m.attention_week({ dates: `${fmtShort(lastMonday)} – ${fmtShort(lastMonday + 6 * DAY)}` }),
            bar: (
              <WeekResult
                plan={plan}
                monday={lastMonday}
                now={now}
                onReview={() => setReviewMonday(lastMonday)}
                onSeen={() => seenWeeks.markSeen(ymd(lastMonday))}
              />
            ),
          },
        ]
      : []),
    // Without the day card on screen, a finish is shown with the results (REW-finish-card).
    ...(!side.next && finishes.shown.length
      ? [{ key: 'finish', title: m.attention_finish({ count: finishes.shown.length }), bar: finishCards(false, '') }]
      : []),
    ...(offer
      ? [
          {
            key: 'module',
            title: m.attention_module({ title: offer.title }),
            bar: (
              <ModuleResult
                offer={offer}
                numbers={offerNumbers}
                more={waiting.length - 1}
                onPlan={() => quiet.change({ type: 'reviews.plan', reviews: offer.reviews })}
                onDismiss={() => declined.dismiss(offer.key)}
              />
            ),
          },
        ]
      : []),
  ]

  // An answer that closes the day says the close in its own message (the Undo bar's), not in a second one.
  const close = useMemo(() => (now === null ? null : dayClose(storedPlan, now)), [storedPlan, now])
  const closeSaid =
    close && session.lastStep && answeredBy(session.lastStep.change).length > 0 ? closeLine(close) : undefined

  const unfinishedIn = (touch: boolean) =>
    timeGrid &&
    unfinished.groups.length > 0 && (
      <UnfinishedRow
        variant="list"
        touch={touch}
        plan={wholePlan}
        groups={unfinished.groups}
        onSelect={selectSitting}
        onCarry={setCarried}
        actions={canEdit ? unfinished.actions : undefined}
      />
    )

  return (
    <div
      className={`px-3 pt-3.5 pb-10 md:px-5 md:pt-5 md:pb-12 lg:flex lg:h-[calc(100dvh-var(--lc-sticky-top,0px))] lg:flex-col lg:pb-4 print:h-auto ${expanded ? '' : PAGE_WIDTH}`}
    >
      {session.file && (
        <FileBanner
          name={session.file.name}
          changes={session.file.changes}
          onDownload={session.downloadFile}
          onSave={
            library &&
            (async () => {
              const saved = await library.save({ id: session.file?.origin, name: session.file?.name ?? '', plan })
              session.fileSaved(saved.id)
            })
          }
          onClose={session.closeFile}
        />
      )}

      {!expanded && (
        // A phone opens on now and today (PH-home-first): the width alone decides, never the client (PH-width-only).
        <div data-region="home" inert={proposedPlan !== null} className="mb-4 md:hidden print:hidden">
          <NowNext
            layout="home"
            calendarId={CALENDAR_ID}
            plan={storedPlan}
            upcoming={upcoming}
            now={now}
            onSelect={select}
            onFocus={onFocus}
            actions={dayActions}
            sayClose={false}
            prep={prep}
            moment={
              <>
                {finishCards(true)}
                {debriefCard}
              </>
            }
          >
            {unfinishedIn(true)}
          </NowNext>
        </div>
      )}

      {!expanded && (
        // The runway's line stands beside the plan's name, so the calendar keeps the row a line of its own would take;
        // opened, its card takes the whole width under them.
        <div data-region="heading" className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="max-w-full min-w-0 flex-none">
            <PlanHeading
              plan={plan}
              onRename={canEdit ? (title) => quiet.change({ type: 'plan.rename', title }) : undefined}
              actions={renderActions?.({ plan, hidden })}
            >
              <Hint title={m.help_file_title()} text={m.help_file()} />
            </PlanHeading>
          </div>
          <div className={runway.open ? 'min-w-0 basis-full' : 'min-w-0 flex-[1_1_320px] max-md:basis-full'}>
            <Runway
              plan={plan}
              now={now}
              open={runway.open}
              onToggle={runway.toggle}
              onSelect={select}
              onConfigure={canEdit ? () => dialogs.show('countdown') : undefined}
              onFollow={canEdit ? (calendar) => quiet.change({ type: 'plan.countdown', calendar }) : undefined}
              onReschedule={canEdit ? rescheduleCourse : undefined}
            />
          </div>
        </div>
      )}

      {/* What waits for an answer is above the calendar's controls, never between them and the calendar, and never
          takes the calendar's room: one line until it is opened, and opened it scrolls past two fifths of the page. */}
      <div data-region="notices" className="lc-scroll-fade lg:max-h-[40%] lg:flex-none lg:overflow-y-auto">
        {/* What failed comes first: at the end it could be under the fold of this region. */}
        {unfinished.error && (
          <p className="mb-3 text-[0.8125rem] text-today-ink" role="alert">
            {unfinished.error}
          </p>
        )}
        {reminders.blocked && (
          <p className="mb-3 text-[0.8125rem] text-today-ink" role="alert">
            {m.reminders_blocked()}
          </p>
        )}
        {taken.error && (
          <p className="mb-3 text-[0.8125rem] text-today-ink" role="alert">
            {m.busy_failed({ reason: taken.error })}
          </p>
        )}
        {quiet.saveError && (
          <p className="mb-3 text-[0.8125rem] text-today-ink" role="alert">
            {quiet.saveError}
          </p>
        )}
        {/* What the change just made broke is said at once, not folded away. */}
        <RuleWarningBar warnings={session.lastWarnings} onDismiss={session.dismissWarnings} />
        <div data-notices inert={proposedPlan !== null}>
          <AttentionRow asks={asks} warnings={warnings} results={results} opened={search.conflict !== undefined} />
        </div>
        {/* With Next on screen they are a section of it; this row is for when it is not. Work in hand, so never folded. */}
        {timeGrid && !side.next && (
          <UnfinishedRow
            plan={wholePlan}
            groups={unfinished.groups}
            onSelect={selectSitting}
            onCarry={setCarried}
            actions={canEdit ? unfinished.actions : undefined}
          />
        )}
        {/* Floats, so it is not one of the folded: it shows whether they are open or not. */}
        {quiet.asking !== null ? (
          <UndoBar
            ask
            redo={quiet.asking.redo}
            label={
              quiet.asking.redo
                ? m.redo_asks({ count: quiet.asking.count })
                : m.undo_asks({ count: quiet.asking.count })
            }
            onUndo={quiet.confirmAsked}
            onDismiss={quiet.cancelAsked}
          />
        ) : (
          !appsNotice &&
          quiet.lastStep && (
            <UndoBar
              label={quiet.lastStep.label}
              said={closeSaid}
              onUndo={quiet.undo}
              onHistory={() => dialogs.show('history')}
              onDismiss={session.dismissLastStep}
            />
          )
        )}
      </div>

      <span id={CALENDAR_ID} aria-hidden />
      <PlannerToolbar
        nav={nav}
        mod={mod}
        menu={toMenuItems(actions)}
        display={toDisplayItems(actions)}
        reschedule={stored.canEdit ? { open: shift, disabled: !canEdit } : undefined}
        onSearch={() => dialogs.show('palette')}
        onNewEvent={canEdit ? () => drafting.begin() : undefined}
        history={canEdit ? quiet : undefined}
        pinned={expanded}
        fullscreen={fullscreen.supported ? fullscreen : undefined}
        panels={
          expanded
            ? actions.filter((a) => a.id === 'panel-next' || a.id === 'panel-insights').map(toMenuItem)
            : undefined
        }
        summary={expanded && view === 'week' && <BudgetLine plan={plan} weekItems={weekItems} week={weekStart} />}
        next={expanded && nextUp}
        attention={attention}
        selection={
          selection.members.length > 0 ? (
            <SelectionBar
              count={selection.members.length}
              onShift={(days) => selection.moveBy({ days, time: 0 })}
              onClear={selection.clear}
            />
          ) : undefined
        }
      >
        <CalendarsButton
          calendars={plan.calendars}
          hidden={hidden}
          onToggle={toggle}
          onSolo={only}
          onOnly={(ids) => solo(ids, allIds)}
          onShowAll={showEverything}
          onManage={canEdit ? () => showCalendars() : undefined}
          onShare={renderShare ? () => dialogs.show('share') : undefined}
          over={overCourseIds(plan)}
          hiddenInPlan={wholePlan.calendars.filter((c) => c.hidden).length}
          others={{ shown: otherCalendarsOn, total: others.calendars.length }}
        >
          <OtherCalendarRows calendars={others.calendars} hidden={hiddenOthers.hidden} onToggle={hiddenOthers.toggle} />
        </CalendarsButton>
        <Hint title={m.help_calendars_title()} text={m.help_calendars()} />
      </PlannerToolbar>
      {/* There from the start, whether or not anything is picked: a region added with its text is not always read. */}
      <p role="status" className="sr-only" data-selection-status>
        {selection.announce}
      </p>
      <p role="status" data-announce="preview" className="sr-only">
        {said}
      </p>

      <div
        data-region="body"
        className={`grid grid-cols-1 items-start gap-4 lg:min-h-[360px] lg:flex-1 lg:grid-rows-[minmax(0,1fr)] lg:items-stretch ${sideColumn}`}
      >
        <section className="lc-calendar relative min-w-0 rounded-2xl border border-line bg-surface">
          {(view === 'week' || view === 'day') && (
            <Hint title={m.help_grid_title()} text={m.help_grid()} className="absolute top-1.5 left-1.5 z-10" />
          )}
          {(view === 'week' || view === 'day') && (
            <WeekGrid
              plan={plan}
              weekStart={nav.grid.start}
              dayCount={nav.grid.days}
              hourHeight={nav.hourHeight}
              fullDay={nav.fullDay}
              threads={nav.threads}
              items={gridItems}
              now={now}
              onSelect={openInGrid}
              onMove={canEdit ? moveInGrid : undefined}
              onRemove={canEdit ? removeInGrid : undefined}
              onCreate={canEdit ? drafting.begin : undefined}
              draft={drafting.slot}
              proposed={proposed}
              added={shownChange.added}
              fit
              lit={shownChange.lit}
              onLight={shown ? shownChange.setLit : undefined}
              dayMarks={shownChange.dayMarks}
              landing={landing}
              onDayOff={canEdit ? openDaysOff : undefined}
              secondZone={secondZone}
              busy={busyShown}
              onKeepAway={canEdit ? keepAway : undefined}
              others={othersSource ? otherLayer : undefined}
              selectedKey={selectedKey}
              picked={selection.members}
              onPick={selection.on ? selection.pick : undefined}
              onClearPicks={selection.on ? selection.clear : undefined}
              onMoveGroup={selection.on ? selection.moveBy : undefined}
              carried={carried}
              onDropIn={canEdit ? dropCarried : undefined}
              onTurn={canEdit ? selection.turn : undefined}
              onHold={canEdit ? free.hold : undefined}
              onAim={canEdit ? free.aim : undefined}
            />
          )}
          {view === 'month' && (
            <MonthGrid
              plan={plan}
              monthStart={nav.monthStart}
              gridStart={nav.monthGridStart}
              weeks={nav.monthWeeks}
              items={monthItems}
              threads={nav.threads}
              now={now}
              onSelect={openInGrid}
              onPickDay={nav.showWeek}
              onMove={canEdit ? moveInGrid : undefined}
              onTurn={canEdit ? selection.turn : undefined}
              onDayOff={canEdit ? openDaysOff : undefined}
              picked={selection.members}
              onPick={selection.on ? selection.pick : undefined}
              onClearPicks={selection.on ? selection.clear : undefined}
              onMoveGroup={selection.on ? selection.moveBy : undefined}
              others={othersSource ? otherLayer : undefined}
            />
          )}
          {view === 'year' && (
            <YearGrid
              plan={plan}
              from={nav.yearStart}
              items={yearItems}
              now={now}
              onPickDay={nav.showWeek}
              onPickMonth={(month) => onSearchChange({ view: 'month', week: ymd(mondayOf(month + 6 * DAY)) })}
            />
          )}
          {view === 'list' && (
            <AgendaList
              plan={plan}
              items={allItems}
              now={now}
              onSelect={pick}
              onChanges={canEdit ? quiet.changeAll : undefined}
              onMarkDone={canEdit ? setLogDone : undefined}
            />
          )}
        </section>
        {shown && proposedPlan && (
          // Beside the grid and never over it: the calendar stays readable while the change is looked at.
          <aside className="flex min-h-0 min-w-0 flex-col max-lg:hidden print:hidden">
            <ChangePreview
              variant="panel"
              before={shown.base}
              preview={proposedPlan}
              stale={shownChange.stale}
              price={shown.price}
              current={ymd(mondayOf(nav.grid.start))}
              lit={shownChange.lit}
              onLight={shownChange.setLit}
              onChooseRow={chooseRow}
              onChooseWeek={(week) => turnTo(parseLocal(`${week}T00:00`))}
              storing={shownChange.storing.busy}
              error={shownChange.storing.error}
              onEdit={shown.source === 'history' ? undefined : editShown}
              onDiscard={endShown}
              onApply={() => void storeShown()}
            />
          </aside>
        )}
        {!shown && (side.next || side.insights) && (
          // On one column the day comes before the calendar; the list is long, so its insights go above it too.
          <aside className="relative flex min-h-0 min-w-0 flex-col gap-4 max-lg:contents 2xl:flex-row print:hidden">
            {free.held && free.windows && (
              <FreeWindows tray windows={free.windows} fits={free.fits} aimed={free.aimed} />
            )}
            {side.next && (
              <div
                data-panel="next"
                // Above Insights it takes the whole day it holds, up to the column less 8 rem that Insights keeps;
                // beside it, or alone, the whole height.
                className={`lc-scroll-fade min-w-0 max-lg:order-first lg:overflow-y-auto lg:rounded-2xl print:hidden ${expanded ? '' : 'max-md:hidden'} ${bothPanels ? 'lg:max-h-[calc(100%-9rem)] lg:flex-none 2xl:max-h-none 2xl:min-h-0 2xl:flex-1' : 'lg:min-h-0 lg:flex-1'}`}
              >
                <NowNext
                  plan={storedPlan}
                  upcoming={upcoming}
                  now={now}
                  onSelect={select}
                  onFocus={onFocus}
                  actions={sessionActions}
                  sayClose={false}
                  prep={prep}
                  moment={
                    <>
                      {finishCards(false)}
                      {debriefCard}
                    </>
                  }
                >
                  {unfinishedIn(false)}
                </NowNext>
              </div>
            )}
            {side.insights && (
              <div
                data-panel="insights"
                className={`min-w-0 lg:min-h-32 lg:flex-1 print:hidden ${view === 'list' ? 'max-lg:order-first' : ''}`}
              >
                <InsightTabs
                  plan={plan}
                  weekItems={weekItems}
                  hidden={hidden}
                  now={now}
                  weekStart={weekStart}
                  shown={nav.grid}
                  onPickDay={nav.goTo}
                  onSelect={select}
                  onReview={() => dialogs.show('review')}
                  onCapacity={canEdit ? session.changeAll : undefined}
                  onRoutine={canEdit ? session.changeAll : undefined}
                  onReschedule={
                    canEdit && weekStart + 7 * DAY > (today ?? weekStart)
                      ? () => setReschedule({ from: ymd(Math.max(weekStart, today ?? weekStart)) })
                      : undefined
                  }
                  onPickWeek={(monday) =>
                    onSearchChange({
                      week: ymd(monday),
                      day: undefined,
                      view: view === 'week' || view === 'month' ? view : 'week',
                    })
                  }
                >
                  {freeWindows}
                </InsightTabs>
              </div>
            )}
          </aside>
        )}
      </div>
      {shown && proposedPlan && (
        <>
          {/* Room under the calendar for the sheet, so that its last hours can be scrolled above it. */}
          <div aria-hidden className="h-[260px] lg:hidden" />
          <ChangePreview
            variant="sheet"
            before={shown.base}
            preview={proposedPlan}
            stale={shownChange.stale}
            price={shown.price}
            current={ymd(mondayOf(nav.grid.start))}
            lit={shownChange.lit}
            onLight={shownChange.setLit}
            onChooseRow={chooseRow}
            onChooseWeek={(week) => turnTo(parseLocal(`${week}T00:00`))}
            storing={shownChange.storing.busy}
            error={shownChange.storing.error}
            onEdit={shown.source === 'history' ? undefined : editShown}
            onDiscard={endShown}
            onApply={() => void storeShown()}
          />
        </>
      )}

      <EventDialog
        plan={wholePlan}
        event={selected}
        day={pickedDay}
        onDayChange={(day) => {
          setPickedDay(day)
          follow(parseLocal(`${day}T00:00`))
        }}
        draft={drafting.draft}
        edited={selected !== null && session.edited.has(selected.uid)}
        canEdit={canEdit}
        // A new busy whole day asks in its own form; a date, a repeat or a switch changed here asks on its way out.
        onChange={(change) =>
          change.type !== 'event.add' && askFirst([change]) ? Promise.resolve() : session.change(change)
        }
        onClose={() => {
          drafting.clear()
          if (search.event) onSearchChange({ event: undefined })
        }}
        onDraftChange={(draft) => {
          drafting.show(draft)
          followSoon(startOfDay(parseLocal(draft.start)))
        }}
        busy={occupied}
        anchor={dialogAnchor}
        reminders={reminders.supported ? reminders : undefined}
        onTimeOff={
          canEdit
            ? ({ kind, from, to }) => {
                setDaysOffStart({ day: from, preset: { kind, to } })
                dialogs.show('daysOff')
              }
            : undefined
        }
        onFocus={onFocus}
        renderNotes={
          notes && selected && isSession(selected)
            ? (card) => (
                <SessionNotes
                  // Not the bare uid: the card's own parts take that key beside it.
                  key={`notes-${selected.uid}`}
                  plan={wholePlan}
                  event={selected}
                  notes={notes}
                  expanded={card.expanded}
                />
              )
            : undefined
        }
        onBooked={unfinished.openBooked}
        rebalance={canEdit ? rebalance : undefined}
        trail={
          selected
            ? { stops: sessionTrail(session.history, selected.uid), moves: sessionMoves(session.history, selected.uid) }
            : undefined
        }
        onOpen={(uid) => {
          const sitting = plan.events.find((e) => e.uid === uid)
          if (sitting) selectSitting(sitting)
        }}
      />
      <CalendarsDialog
        plan={wholePlan}
        open={dialogs.isOpen('calendars')}
        onChange={session.change}
        undo={quiet.lastStep}
        trashCount={trashCount}
        onOpenTrash={() => {
          dialogs.hide('calendars')
          dialogs.show('trash')
        }}
        onNewCourse={() => {
          dialogs.hide('calendars')
          dialogs.show('course')
        }}
        at={calendarsAt}
        onClose={() => {
          dialogs.hide('calendars')
          setCalendarsAt(undefined)
        }}
      />
      <NewCourseDialog
        plan={wholePlan}
        now={now}
        open={canEdit && dialogs.isOpen('course')}
        onApply={session.changeAll}
        onAdded={(start) => nav.goTo(parseLocal(start))}
        onClose={() => dialogs.hide('course')}
        intake={abilities?.intake}
        around={placeBusy}
      />
      <RoutineDialog
        now={now}
        open={canEdit && dialogs.isOpen('routine')}
        onApply={session.changeAll}
        onClose={() => dialogs.hide('routine')}
      />
      <CountdownDialog
        plan={plan}
        now={now}
        open={dialogs.isOpen('countdown')}
        onApply={session.changeAll}
        onClose={() => dialogs.hide('countdown')}
      />
      <SettingsDialog
        plan={wholePlan}
        now={now ?? undefined}
        open={dialogs.isOpen('settings')}
        onApply={canEdit ? changeAsking : undefined}
        reminder={reminders.supported ? reminders : undefined}
        onIntoHours={() => {
          dialogs.hide('settings')
          void showInHours()
        }}
        onClose={() => closeAsked('settings')}
      />
      {/* Parked while their change is shown, the day-off forms keep working as the plan's own: nothing is edited
          in them until they open again. */}
      <DaysOffDialog
        plan={wholePlan}
        now={now}
        open={dialogs.isOpen('daysOff')}
        day={daysOffStart?.day}
        preset={daysOffStart?.preset}
        onApply={stored.canEdit ? changeAllLanding : undefined}
        rebalance={stored.canEdit ? rebalance : undefined}
        onShow={stored.canEdit ? (changes, price) => showChange(changes, price, 'days-off') : undefined}
        parked={shown?.source === 'days-off'}
        opened={
          openedDays ? { days: openedDays.days, count: openedDays.count, onRebalance: rescheduleOpened } : undefined
        }
        onImport={
          canEdit
            ? () => {
                dialogs.hide('daysOff')
                setImportingAway(true)
              }
            : undefined
        }
        onClose={() => {
          dialogs.hide('daysOff')
          setDaysOffStart(null)
        }}
      />
      <ImportAwayDialog
        plan={wholePlan}
        open={importingAway}
        onApply={canEdit ? session.changeAll : undefined}
        rebalance={canEdit ? rebalance : undefined}
        onClose={() => setImportingAway(false)}
      />
      <RescheduleDialog
        plan={wholePlan}
        from={reschedule?.from ?? null}
        preset={reschedule?.preset}
        onApply={changeAllLanding}
        onShow={(changes, price) => showChange(changes, price, 'reschedule')}
        parked={shown?.source === 'reschedule'}
        rebalance={rebalance}
        onOpenQueue={() => showCalendars('queue')}
        onClose={() => {
          setReschedule(null)
          if (search.reschedule) onSearchChange({ reschedule: undefined, calendar: undefined })
        }}
      />
      <WeekReviewDialog
        plan={plan}
        monday={reviewMonday ?? (dialogs.isOpen('review') ? weekStart : null)}
        now={now}
        notes={notes?.byKey}
        onCatchUp={canEdit ? () => dialogs.show('catchUp') : undefined}
        onNextWeek={() => nav.showWeek((reviewMonday ?? weekStart) + 7 * DAY)}
        actions={sessionActions}
        onChange={canEdit ? session.change : undefined}
        onClose={() => {
          setReviewMonday(null)
          dialogs.hide('review')
          if (search.review) onSearchChange({ review: undefined })
        }}
      />
      <ResizedDoneDialog resized={resized} onChange={session.change} onClose={() => setResized(null)} />
      <DayOffAskDialog
        plan={wholePlan}
        asked={dayOffAsked}
        rebalance={stored.canEdit ? rebalance : undefined}
        onKeep={changeAllLanding}
        onShow={(changes, price) => showChange(changes, price, 'day-off-ask')}
        parked={shown?.source === 'day-off-ask'}
        onClose={() => setDayOffAsked(null)}
      />
      {scoped && (
        <RepeatScopeDialog
          what={scoping ? (scoped.slot ? 'change' : 'remove') : null}
          day={ymd(scoped.o.s)}
          onPick={pickScope}
          onClose={() => setScoping(false)}
        />
      )}
      <LogDoneDialog
        plan={wholePlan}
        uids={logDone}
        onChange={session.change}
        onDone={(uids) => setDebrief(uids.length === 1 ? (uids[0] ?? null) : null)}
        onClose={() => {
          setLogDone([])
          if (search.fill) onSearchChange({ fill: undefined })
        }}
      />
      <CatchUpDialog
        plan={wholePlan}
        open={dialogs.isOpen('catchUp')}
        now={now}
        onChange={session.change}
        onShift={() => setReschedule({ from: (overdue[0]?.start ?? ymd(today ?? weekStart)).slice(0, 10) })}
        onRebalance={rescheduleCourse}
        onClose={() => {
          closeAsked('catchUp')
        }}
      />
      {notes && (
        <NotesDialog
          plan={wholePlan}
          notes={notes}
          open={dialogs.isOpen('notes')}
          onClose={() => dialogs.hide('notes')}
          onOpen={(uid) => {
            const sitting = plan.events.find((e) => e.uid === uid)
            if (sitting) selectSitting(sitting)
          }}
        />
      )}
      <TrashDialog
        plan={wholePlan}
        trash={session.trash}
        open={dialogs.isOpen('trash')}
        onChange={session.change}
        onClose={() => dialogs.hide('trash')}
      />
      <HistoryDialog
        open={dialogs.isOpen('history')}
        parked={shown?.source === 'history'}
        history={session.history}
        mod={mod}
        now={now}
        finished={finishedCourses}
        calendarNames={calendarNames}
        // Over the revision of the history the window shows: a step's place means another step once it moved.
        onTravel={(to) => session.travelOver(to, session.revision)}
        onTidy={canEdit ? (recipes) => session.tidyHistory(recipes, session.revision) : undefined}
        onPutBack={canEdit ? session.putBackHistory : undefined}
        onName={canEdit ? (index, name) => session.nameStep(index, name, session.revision) : undefined}
        onFold={canEdit ? (to) => session.foldHistory(to, session.revision) : undefined}
        onForgetRoad={canEdit ? session.forgetRoad : undefined}
        onChanges={canEdit ? session.changeAll : undefined}
        onClose={() => dialogs.hide('history')}
        onShow={canEdit ? showTravel : undefined}
        onOpenStudyTime={canEdit ? () => dialogs.show('settings') : undefined}
        onReschedule={canEdit ? rescheduleCourse : undefined}
      />
      <SecondZoneDialog
        open={dialogs.isOpen('zone')}
        zone={zone}
        now={now}
        onChoose={setZone}
        onClose={() => dialogs.hide('zone')}
      />
      <OtherEventCard
        event={openOther}
        calendar={others.calendars.find((c) => c.key === openOther?.calendar) ?? null}
        onKeepAway={canEdit ? keepAway : undefined}
        onClose={() => setOpenOther(null)}
      />
      <BusyFeedDialog
        open={dialogs.isOpen('busy')}
        host={busy?.host ?? null}
        onSave={busy?.save}
        onClose={() => dialogs.hide('busy')}
      />
      <PlanFileReader
        open={dialogs.isOpen('planFile')}
        shown={{ name: session.file?.name ?? planFileName(wholePlan), plan: wholePlan }}
        project={hostPlan.view.plan}
        onOpen={(file) => {
          session.openFile(file.name, file.plan, file.origin)
          reset()
          onSearchChange({ week: undefined, event: undefined })
        }}
        library={library}
        origin={session.file?.origin}
        now={now}
        onApply={canEdit ? session.changeAll : undefined}
        onClose={() => closeAsked('planFile')}
      />
      <IntegrationsDialog
        open={dialogs.isOpen('integrations')}
        apps={apps.statuses}
        working={apps.working}
        busy={busyAction}
        onExport={renderExport && (() => dialogs.show('export'))}
        onApp={(connection) => {
          setShownApp(connection)
          dialogs.show('sync')
        }}
        onAdd={(provider) => {
          const source = sync?.find((s) => s.status.provider === provider)
          if (source) window.location.assign(source.addUrl)
        }}
        onReview={() => dialogs.show('syncReview')}
        onBusy={() => dialogs.show('busy')}
        onClose={() => closeAsked('integrations')}
      />
      {renderShare?.({ plan: wholePlan, open: dialogs.isOpen('share'), onClose: () => closeAsked('share') })}
      {renderExport?.({
        plan: wholePlan,
        hidden: exportHidden,
        open: dialogs.isOpen('export'),
        onClose: () => dialogs.hide('export'),
      })}
      {shownSource && shownStatus && (
        <CalendarSyncDialog
          // Each connection's form starts empty.
          key={shownStatus.connection}
          open={dialogs.isOpen('sync')}
          status={shownStatus}
          planCalendars={wholePlan.calendars}
          connectUrl={shownSource.connectUrl}
          callbackPath={shownSource.callbackPath}
          ended={search.link === shownStatus.connection ? (search.signin ?? null) : null}
          working={apps.working(shownStatus.connection)}
          error={apps.error(shownStatus.connection)}
          onSaveClient={shownSource.saveClient}
          onSync={() => apps.sync(shownStatus.connection)}
          onSaveChoices={(choices) => apps.saveChoices(shownStatus.connection, choices)}
          onDisconnect={shownSource.disconnect}
          onClose={() => {
            dialogs.hide('sync')
            if (search.link) onSearchChange({ link: undefined, signin: undefined })
          }}
        />
      )}
      <GoalDraftsDialog
        open={dialogs.isOpen('goalDrafts')}
        plan={wholePlan}
        onApply={session.change}
        onClose={() => dialogs.hide('goalDrafts')}
      />
      <CalendarReviewDialog
        open={dialogs.isOpen('syncReview') && apps.held.length > 0}
        plan={wholePlan}
        items={apps.held}
        working={apps.working()}
        error={apps.error()}
        onAccept={apps.accept}
        onKeep={apps.reject}
        onClose={() => dialogs.hide('syncReview')}
      />
      <CommandPalette
        open={dialogs.isOpen('palette')}
        plan={plan}
        commands={palette}
        onSelectEvent={select}
        now={now}
        onQuickAdd={
          canEdit
            ? (quick) => {
                nav.goTo(parseLocal(quick.start))
                drafting.begin(quick.start, quick.end, quick.title)
              }
            : undefined
        }
        onClose={() => dialogs.hide('palette')}
      />
      <ShortcutsDialog
        open={dialogs.isOpen('shortcuts')}
        rows={[
          { keys: `${mod} K`, label: m.search() },
          ...(canEdit
            ? [
                { keys: `${mod} Z`, label: m.undo() },
                { keys: `${mod} ⇧ Z`, label: m.redo() },
              ]
            : []),
          ...toShortcutRows(actions),
          ...(canEdit ? [{ keys: 'T', label: m.shortcut_history_tidy() }] : []),
          { keys: 'L', label: m.shortcut_history_view() },
          ...(canEdit
            ? [
                { keys: 'Alt ← ↑ ↓ →', label: m.shortcut_move_event() },
                { keys: 'Alt Shift ↑ ↓', label: m.shortcut_resize_event() },
                { keys: 'Delete', label: m.shortcut_delete_event() },
                { keys: `${mod}/Shift ${m.gesture_click()}`, label: m.shortcut_pick() },
                { keys: `Shift ${m.gesture_drag()}`, label: m.shortcut_pick_box() },
                { keys: 'Shift Enter', label: m.shortcut_pick_key() },
                { keys: 'Alt ← ↑ ↓ →', label: m.shortcut_move_group() },
                { keys: 'Esc', label: m.shortcut_clear_picks() },
              ]
            : []),
        ]}
        onClose={() => closeAsked('shortcuts')}
      />
    </div>
  )
}
