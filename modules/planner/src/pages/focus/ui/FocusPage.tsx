import { fmtDay, fmtDuration, fmtFactor, fmtRatio } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  bookRest,
  continueAt,
  groupBar,
  groupOf,
  hiddenCalendarIds,
  hm,
  isMissed,
  isSession,
  likelyLength,
  likelySitting,
  nowMinsk,
  openGroups,
  parseLocal,
  restMinutes,
  sessionBrief,
  startOfDay,
  type HistoryView,
  type Plan,
  type PlanChange,
  type PlanEvent,
  type SessionGroup,
} from '@lc/plan-domain'
import {
  earlyOffer,
  finishRecord,
  easeDay,
  focusQueue,
  lateDay,
  longRun,
  loggedMinutes,
  reopenedWatch,
  sessionToTime,
  type DayEase,
  type EarlyOffer,
  type EasedDay,
  type FinishAs,
  type LongRun,
} from '@lc/plan-domain/focus'
import {
  answeredBy,
  coursePace,
  lighterDay,
  restRatio,
  returnOffer,
  wayBack,
  type CoursePace,
} from '@lc/plan-domain/insights'
import {
  Button,
  calendarColor,
  Check,
  Coffee,
  Dot,
  ExternalLink,
  Hint,
  PAGE_TITLE,
  PAGE_WIDTH,
  PageHeading,
  Pause,
  Play,
  RotateCcw,
  useFullscreen,
  useShortcuts,
} from '@lc/ui'
import { useEffect, useMemo, useRef, useState } from 'react'

import type { BusySource, OthersSource } from '../../../features/busy-overlay'
import { LogDoneDialog } from '../../../features/log-done'
import { FinishCards, useCourseFinish } from '../../../features/results/course-finish'
import { planSummary, useAnswered, useFillHeight, useNow } from '../../../shared/lib'
import {
  ScreenButtons,
  SittingBar,
  sittingLabel,
  ReturnCard,
  WayBackCard,
  UndoBar,
  type MoveOutcome,
} from '../../../shared/ui'
import { Hourglass, SandStrip } from '../../../widgets/hourglass'
import {
  DebriefPrompt,
  SessionPrepPanel,
  TimedNoteLine,
  useNotes,
  type NotesSource,
} from '../../../widgets/session-notes'
import { CountdownRing, MinuteGrid } from '../../../widgets/watch-faces'
import type { GlassFace } from '../model/blocks'
import { finishedIn } from '../model/finish'
import { readoutOf } from '../model/readout'
import { busyBetween, laterDays, restWindow } from '../model/rest-busy'
import { useArrival } from '../model/use-arrival'
import { useGlass } from '../model/use-glass'
import { useSharedWatch, type FocusSource } from '../model/use-shared-watch'
import { useStartAsked } from '../model/use-start-asked'
import { useStopwatch, type StopwatchState } from '../model/use-stopwatch'
import { useTitleLead } from '../model/use-title-lead'
import { DayCard } from './DayCard'
import { LoggedTimeDialog, type TimeQuestion } from './LoggedTimeDialog'
import { UnfinishedList } from './UnfinishedList'
import { WatchSettings } from './WatchSettings'

interface Props {
  plan: Plan
  /** false on a read-only host: the time can be measured but not logged */
  canEdit: boolean
  /** uid of the session to time, as the host keeps it (in the URL); without it the page picks by the clock */
  session?: string | undefined
  /** Called with the uid picked from the queue, or with undefined once it is finished: the host stores it */
  onPick?: (uid: string | undefined) => void
  /** Stores one change. Rejects with the reason when it cannot be stored: the page shows it */
  onChange: (change: PlanChange) => Promise<void>
  /** The plan's history and the way to a step of it, for Undo of a move of the day's rest; without them none is offered */
  history?: Pick<HistoryView, 'cursor' | 'steps'> | undefined
  onTravel?: ((cursor: number) => Promise<void>) | undefined
  /** Minsk wall-clock ms to take as the present, for a fixed picture in a story; the real clock otherwise */
  now?: number
  /** The stopwatch takes the whole window */
  expanded?: boolean | undefined
  /** Present when the host keeps `expanded`: the page then offers Expand */
  onExpandedChange?: ((expanded: boolean) => void) | undefined
  /** Present when the host can read the person's own calendar: the rest of a session is booked clear of it */
  busy?: BusySource | undefined
  /** Present where the owner's other calendars are read: the rest of a session is booked clear of them too */
  others?: OthersSource | undefined
  /**
   * Present when the host reaches the server's stopwatch: it is then the one every screen shows. Without it, or
   * where the caller may not command, the stopwatch is kept in this browser
   */
  focus?: FocusSource | undefined
  /** The host asks to start the stopwatch on `session` as the page opens, as Continue now on the planner does */
  startNow?: boolean | undefined
  /** Called once the page has acted on `startNow`, started or not: the host drops it, so a reload does not start it */
  onStartHandled?: (() => void) | undefined
  /** The host asks to open the done `session` again as the page opens, as Continue in the event's card does */
  reopenNow?: boolean | undefined
  /** Present when the host can take the person to the planner: Today offers the way back after missed sessions there */
  onStartAgain?: (() => void) | undefined
  /** Back from sick leave, the weeks the person chose to lower, each with its share: Plan shows the plan to keep (CAP-return-today) */
  onReturn?: ((weeks: { monday: number; share: number }[]) => void) | undefined
  /** With `onStartAgain`: opens Catch-up on the planner, for the compared options */
  onCatchUp?: (() => void) | undefined
  /** The owner's session notes: where the last part said to start, a line while timed and one after Finish */
  notes?: NotesSource | undefined
}

const MINUTE = 60_000
/** How many sessions of other days stand under today */
const LATER = 3
const LIST_TITLE = 'mt-5 text-[0.75rem] font-semibold tracking-wide text-muted uppercase'

const two = (value: number) => String(value).padStart(2, '0')
/** A day and an hour, as the Unfinished row and the event dialog write when a sitting is */
const dayTime = (t: number) => `${fmtDay(t)} ${hm(t)}`
/** `25:04`, or `1:05:04` from an hour on */
function stopwatchText(ms: number) {
  const seconds = Math.floor(ms / 1000)
  const rest = `${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`
  return seconds >= 3600 ? `${Math.floor(seconds / 3600)}:${rest}` : rest
}

// Whole multiples of the glass's 31 × 59 cells, so it fills its box at one, two and three device pixels per CSS pixel.
const GLASS_BOX = 'h-[118px] w-[62px] @min-[44rem]:h-[177px] @min-[44rem]:w-[93px]'
// A long reading (`1:05:04`, `+35:02`) is set smaller on a phone, where the large one is wider than the card. The big
// glass and digits stand side by side only in a card 44 rem wide: at a larger text size, or beside the side column,
// the card is narrower than the row.
const PHONE_DIGITS = { short: 'text-[4.5rem]/[1]', long: 'text-[3.25rem]/[1]' }
const DIGITS = '@min-[44rem]:text-[6.5rem]/[1]'
// Expand and Full screen. From md up the card has the screen's height and the watch row takes what the rest of the
// card leaves, as a size container: the glass is as tall as the row (`--glass`) unless that would take more than
// 24% of its width from the digits, and the digits take the width it leaves (`--beside`), counted in their own width
// in em (`--digits`), and the height the lines and the picture under them leave (`--under`). On a phone the page
// scrolls instead.
const WIDE_ROW =
  'self-stretch md:min-h-[220px] md:flex-1 md:[container-type:size] md:[--glass:min(100cqh,calc(24cqw*59/31))]'
const WIDE_GLASS_BOX =
  'h-[min(42dvh,320px)] w-[calc(min(42dvh,320px)*31/59)] md:h-[var(--glass)] md:w-[calc(var(--glass)*31/59)]'
const WIDE_DIGITS =
  'md:text-[clamp(104px,min(calc((100cqw_-_var(--beside))/var(--digits)),calc(100cqh_-_var(--under))),240px)]/[1]'
const BESIDE = { glass: '[--beside:calc(var(--glass)*31/59_+_3rem)]', alone: '[--beside:0px]' }
const UNDER: Record<GlassFace, string> = {
  glass: '[--under:130px]',
  ring: '[--under:130px]',
  none: '[--under:130px]',
  strip: '[--under:180px]',
  grid: '[--under:290px]',
}
// Whole multiples of the strip's 84 × 6 cells: its own width, not the digits' above it, decides the size of a grain.
const STRIP_BOX = 'h-[18px] w-[252px] md:h-[30px] md:w-[420px]'
const WIDE_STRIP_BOX = 'h-[18px] w-[252px] md:h-[48px] md:w-[672px]'
/** The digits' width in em by the length of the reading in the display font, with a little to spare */
const digitsEm = (reading: string) =>
  reading.length <= 5
    ? '[--digits:3.5]'
    : reading.length === 6
      ? '[--digits:4.2]'
      : reading.length === 7
        ? '[--digits:4.6]'
        : '[--digits:5.4]'
// The ring holds the digits, so they are sized by its width; in Expand it takes the row's height less the lines under it.
const RING_BOX = 'w-[min(300px,78vw)] [container-type:inline-size] md:w-[320px]'
const WIDE_RING_BOX =
  'w-[min(300px,78vw)] [container-type:inline-size] md:w-[min(calc(100cqh_-_100px),70cqw)] md:min-w-[220px]'
const RING_DIGITS = { short: 'text-[length:20cqw]/[1]', long: 'text-[length:13.5cqw]/[1]' }

/**
 * One session and a stopwatch. Start it when you sit down; `Finish` marks the session done and logs the time it
 * really took, which is what the pace forecast is worked out from. The session is the one in progress, or the next
 * one that is not done; any other from the queue can be picked.
 */
/** The session Finish just logged, as the status line shows it */
interface Logged {
  uid: string
  title: string
  minutes: number
  /** Planned minutes, and logged minutes per planned minute */
  planned: number
  ratio: number
  /** Minutes the stopwatch stood paused; 0 for a time set by hand */
  paused: number
  /** Its course's pace as Progress shows it, when enough are logged to say */
  pace: CoursePace | null
  /** What became of the rest of the session, once the person said */
  rest: Rest | null
}

/** The rest of a session Finish logged: left open, booked at `at` (Minsk wall-clock ms), or dropped, its goal met */
type Rest = { kind: 'open' } | { kind: 'booked'; at: number; minutes: number } | { kind: 'dropped' }

/** A long run Finish asks about before it logs it, with the change that logs it as measured */
interface Asking {
  event: PlanEvent
  /** null when the server holds the stopwatch: it logs the run itself */
  measured: PlanChange | null
  minutes: number
  run: LongRun
}

/** How long Undo stays offered after Finish */
const UNDO_MS = 10_000

export function FocusPage(props: Props) {
  const { plan, canEdit, session: wanted, onPick, now: fixed } = props
  const { expanded = false, onExpandedChange, busy: ownCalendar, others, startNow = false, onStartHandled } = props
  const { reopenNow = false } = props
  const clock = useNow()
  const now = fixed ?? clock
  const shared = useSharedWatch(props.focus)
  // Only the finish that happens here: Focus is not where a finish found on load is told (REW-finish-arrived).
  const finishes = useCourseFinish(plan, now, { arrived: false })
  const onChange = (change: PlanChange) => {
    finishes.answering(answeredBy(change))
    return props.onChange(change)
  }
  const watch = useStopwatch(shared)
  // Without a host that keeps the choice, the page keeps it itself.
  const [own, setOwn] = useState<string | undefined>(undefined)
  const picked = wanted ?? own
  const pick = (uid: string | undefined) => (onPick ? onPick(uid) : setOwn(uid))
  const { onStartAgain, onCatchUp } = props
  const again = useMemo(
    () => (now === null || !canEdit || !onStartAgain ? null : wayBack(plan, now)),
    [plan, now, canEdit, onStartAgain],
  )
  const [againHidden, setAgainHidden] = useState(false)
  const { onReturn } = props
  const answered = useAnswered('learning-curve:return-offer')
  const comeBack = useMemo(
    () => (now === null || !canEdit || !onReturn ? null : returnOffer(plan, now)),
    [plan, now, canEdit, onReturn],
  )
  const returning = comeBack !== null && onReturn !== undefined && !answered.has(comeBack.key)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [logged, setLogged] = useState<Logged | null>(null)
  // The offer for the time an early finish freed is made once: pressed, it is spent.
  const [offerSpent, setOfferSpent] = useState(false)
  const [asking, setAsking] = useState<Asking | null>(null)
  const [adjusting, setAdjusting] = useState(false)
  // The stopwatch as Finish found it, while Undo can still give it back.
  const [undo, setUndo] = useState<{ kept: StopwatchState | null } | null>(null)
  const [note, setNote] = useState('')
  const notes = useNotes(props.notes)
  // The session Finish logged, while its one line is asked for.
  const [prompt, setPrompt] = useState<string | null>(null)
  // A tick on the day list goes the way a tick does on the Plan page: the time dialog, then the bar with Undo and the
  // one question the end of a session asks (FOC-tick-same-path).
  const [ticking, setTicking] = useState<string[]>([])
  const [ticked, setTicked] = useState<{ uid: string; title: string } | null>(null)
  const [tickAsk, setTickAsk] = useState<string | null>(null)
  useEffect(() => {
    if (!undo) return undefined
    const timer = setTimeout(() => setUndo(null), UNDO_MS)
    return () => clearTimeout(timer)
  }, [undo])

  const today = now === null ? null : startOfDay(now)
  const { open, queue, more } = focusQueue(plan, now)
  const parked = hiddenCalendarIds(plan)
  const byUid = (uid: string | null | undefined) => open.find((e) => e.uid === uid)
  const session = sessionToTime({ open, queue }, { now, picked, timed: watch.timed, running: watch.running })
  // The picked session is listed even when the queue of the day does not reach it.
  const isToday = (e: PlanEvent) => today !== null && startOfDay(parseLocal(e.start)) === today
  // A session of a day gone by is not what comes next: it stands under its own heading (PL-back-where).
  const isPast = (e: PlanEvent) => today !== null && parseLocal(e.start) < today
  const unmarked = queue.filter(isPast)
  const later = [...queue, ...more].filter((e) => !isToday(e) && !isPast(e)).slice(0, LATER)
  const listed =
    session && !isToday(session) && !unmarked.includes(session) && !later.includes(session)
      ? [session, ...later]
      : later

  const planned = session ? parseLocal(session.end) - parseLocal(session.start) : 0
  const found = session ? groupOf(plan, session.uid) : null
  const linked = found?.linked ? found : null
  // The outside view of the session in hand: its course's pace, the one Progress shows (SC-pace-focus). A sitting of
  // a spread session gets what its others leave of the session's likely length: the rest was booked at the pace already.
  const paceOf = (calendar: string) => (now === null ? null : coursePace(plan, now, calendar))
  const like = session ? paceOf(session.calendar) : null
  const likely =
    like && session
      ? linked
        ? likelySitting(linked, session.uid, like.pace) * MINUTE
        : likelyLength(planned, like.pace)
      : null
  // The bar reaches the plan or the likely length, whichever is longer, so the tick for the likely one fits on it.
  const span = Math.max(planned, likely ?? 0)
  const linkedBar = linked && groupBar(linked)
  // The minutes of the sittings before this one come first on the bar, before the stopwatch's.
  const earlier = (linked?.doneMinutes ?? 0) * MINUTE
  const share = (ms: number) => `${(ms / (earlier + span)) * 100}%`
  // Read with the session Finish logged done, whether or not the host has read the plan again.
  const afterFinish = logged ? finishedIn(plan, logged.uid, logged.minutes) : plan
  const loggedGroup = logged ? groupOf(afterFinish, logged.uid) : null
  const early =
    logged && canEdit && !offerSpent && now !== null && watch.timed === null
      ? earlyOffer(afterFinish, logged.uid, now)
      : null
  // One booked sitting at a time: a group with a sitting booked goes on in that one, not in a new one.
  const waiting = openGroups(plan, parked).filter((g) => !g.next)
  const running = watch.running && watch.timed === session?.uid
  // A press sent to the server and not answered yet: the stopwatch's buttons take no other.
  const held = shared?.waiting ?? false
  const glass = useGlass(session?.uid ?? null, planned, watch)
  const { elapsed, block, rhythm, settings } = glass
  const { face } = settings
  // Drawn once the stored state and the clock are known, so nothing turns over or changes face while the page settles.
  const drawn = glass.ready && now !== null
  const reading = readoutOf({ face, block, rhythm: rhythm !== null, elapsed, planned })
  // A countdown is rounded up, so a whole block reads `25:00` and only a finished one `00:00`.
  const digits =
    reading.kind === 'worked'
      ? stopwatchText(reading.ms)
      : `${reading.kind === 'over' ? '+' : ''}${stopwatchText(Math.ceil(reading.ms / 1000) * 1000)}`
  const long = digits.length > 5
  const caption = {
    worked: null,
    left: m.focus_caption_left(),
    over: m.focus_caption_over(),
    toBreak: m.focus_caption_to_break(),
    break: m.focus_caption_break(),
  }[reading.kind]
  // Where on the stopwatch the next break falls, while one is ahead
  const breakAt = rhythm && block.kind === 'work' && !glass.due ? elapsed + block.length - block.run : null
  const minutesLeft = Math.ceil((block.length - block.run) / MINUTE)
  useTitleLead(
    glass.due
      ? m.focus_title_due()
      : glass.resting
        ? m.focus_title_break({ minutes: minutesLeft })
        : glass.rested
          ? m.focus_break_end()
          : !running
            ? null
            : glass.out
              ? m.focus_title_out()
              : rhythm
                ? m.focus_break_in({ minutes: minutesLeft })
                : m.focus_title_left({ minutes: minutesLeft }),
  )
  const color = plan.calendars.find((c) => c.id === session?.calendar)?.color
  const fullscreen = useFullscreen()
  // The whole screen is for the stopwatch: it is laid out as Expand lays it out.
  const wide = expanded || fullscreen.on
  const toggleExpanded = onExpandedChange && (() => onExpandedChange(!expanded))
  const columns = useRef<HTMLDivElement>(null)
  const fill = useFillHeight(columns, true, { minWidth: wide ? 701 : 1024, bottomGap: 16 })

  useShortcuts({
    ...(toggleExpanded && { e: toggleExpanded }),
    ...(fullscreen.supported && { 'shift+f': fullscreen.toggle }),
  })
  const brief = session ? sessionBrief(session) : null
  const briefLinks = [
    ...(brief?.moduleUrl ? [{ href: brief.moduleUrl, label: m.open_module() }] : []),
    ...(brief?.courseUrl ? [{ href: brief.courseUrl, label: m.open_course() }] : []),
  ]
  // Collapse and Exit full screen: the app's bar has Expand and Full screen, and the wide layout leaves it out.
  const screenRow = wide ? toggleExpanded : undefined
  // In Expand the link goes up beside the screen buttons, to leave the height to the watch.
  const linkOnTop = screenRow !== undefined
  const tools = (
    <>
      {session && (
        <WatchSettings
          settings={settings}
          onFace={glass.setFace}
          onChoose={glass.choose}
          onMinutes={glass.setMinutes}
          onToggleStill={glass.toggleStill}
          held={held}
        />
      )}
      <Hint title={m.help_focus_title()} text={m.help_focus()} />
    </>
  )

  /** Stores a change that finishes `event` with `minutes` and clears the stopwatch, which Undo can give back a while. */
  async function log(event: PlanEvent, change: PlanChange, minutes: number) {
    const kept = watch.snapshot()
    const plannedMinutes = (parseLocal(event.end) - parseLocal(event.start)) / MINUTE
    const pace = paceOf(event.calendar)
    setBusy(true)
    setError('')
    try {
      await onChange(change)
      watch.reset()
      glass.reset()
      pick(undefined)
      setAsking(null)
      setNote('')
      setOfferSpent(false)
      setLogged({
        uid: event.uid,
        title: event.title,
        minutes,
        planned: plannedMinutes,
        ratio: minutes / plannedMinutes,
        paused: change.type === 'session.finish' ? change.paused : 0,
        pace,
        rest: null,
      })
      setPrompt(event.uid)
      setUndo({ kept })
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(false)
    }
  }

  /**
   * Finish where the server holds the stopwatch: it works out the record, logs it and clears the stopwatch for every
   * screen. A long run comes back as a question, answered by sending Finish again with `as`.
   */
  async function finishShared(event: PlanEvent, as?: FinishAs) {
    if (!shared) return
    const plannedMinutes = (parseLocal(event.end) - parseLocal(event.start)) / MINUTE
    const pace = paceOf(event.calendar)
    setBusy(true)
    setError('')
    finishes.answering([event.uid])
    const reply = await shared.press(as === undefined ? { type: 'finish' } : { type: 'finish', as })
    setBusy(false)
    if (!reply) {
      setError(m.save_failed({ reason: m.focus_finish_unsent() }))
      return
    }
    if (reply.problem !== undefined) {
      setError(m.save_failed({ reason: reply.problem }))
      return
    }
    if (reply.confirm) {
      const { minutes, overnight } = reply.confirm
      setAsking({ event, measured: null, minutes, run: { overnight } })
      return
    }
    setAsking(null)
    if (!reply.finished) return
    const { minutes, paused, cleared } = reply.finished
    pick(undefined)
    setNote('')
    setLogged({
      uid: event.uid,
      title: event.title,
      minutes,
      planned: plannedMinutes,
      ratio: minutes / plannedMinutes,
      paused,
      pace,
      rest: null,
    })
    setPrompt(event.uid)
    setUndo({ kept: cleared })
  }

  function finish(event: PlanEvent) {
    if (shared) {
      void finishShared(event)
      return
    }
    const at = Date.now()
    const began = watch.began ?? at - elapsed
    const record = finishRecord(elapsed, began, at)
    const measured: PlanChange = { type: 'session.finish', uid: event.uid, ...record }
    const run = longRun(elapsed, event, began, at)
    if (run) {
      watch.pause()
      setAsking({ event, measured, minutes: record.actual, run })
    } else {
      void log(event, measured, record.actual)
    }
  }

  /** The time Finish logged was wrong: it becomes a time recalled, not measured. */
  async function adjust(finished: Logged, minutes: number) {
    setBusy(true)
    setError('')
    try {
      await onChange({ type: 'event.patch', uid: finished.uid, patch: { actual: minutes } })
      setLogged({ ...finished, minutes, ratio: minutes / finished.planned, paused: 0 })
      setAdjusting(false)
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(false)
    }
  }

  /**
   * The session was not finished: it is open again and the stopwatch holds its time, stopped. `kept` is the stopwatch
   * as Finish found it, or the one its logged time gives.
   */
  async function reopen(uid: string, kept: StopwatchState | null) {
    setBusy(true)
    setError('')
    try {
      await onChange({ type: 'event.patch', uid, patch: { done: false } })
      if (kept) watch.restore(kept)
      pick(uid)
      setLogged(null)
      setPrompt(null)
      setUndo(null)
      setNote(m.focus_undone({ time: fmtDuration(loggedMinutes(kept?.banked ?? 0) * MINUTE) }))
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(false)
    }
  }

  const question: TimeQuestion | null = asking
    ? {
        title: asking.event.title,
        planned: (parseLocal(asking.event.end) - parseLocal(asking.event.start)) / MINUTE,
        minutes: asking.minutes,
        run: asking.run,
      }
    : adjusting && logged
      ? { title: logged.title, planned: logged.planned, minutes: logged.minutes, run: null }
      : null

  /** Stores `changes` one after another, then runs `after`; a refusal is shown and stops the rest. */
  async function store(changes: PlanChange[], after: () => void) {
    setBusy(true)
    setError('')
    try {
      for (const change of changes) {
        // oxlint-disable-next-line no-await-in-loop -- each change is a step of its own, stored in turn
        await onChange(change)
      }
      // Undo would open the finished session again beside the sittings booked, moved or dropped here, and put its
      // stopwatch back over a new sitting's.
      setUndo(null)
      after()
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(false)
    }
  }

  /** The session just finished ran out of time before its goal: it stays open for another sitting, none booked. */
  const leaveOpen = (done: Logged) =>
    store([{ type: 'event.patch', uid: done.uid, patch: { unfinished: true } }], () =>
      setLogged({ ...done, rest: { kind: 'open' } }),
    )

  /**
   * Books the rest of the session just finished in the next free slot, clear of the person's calendars the host can
   * read; `session.continue` marks it not finished.
   */
  async function bookTheRest(done: Logged, group: SessionGroup) {
    const at = fixed ?? nowMinsk()
    setBusy(true)
    setError('')
    const taken = await busyBetween(ownCalendar, others, restWindow(group, at))
    const ratio = restRatio(afterFinish, at, group)
    const offer = bookRest(afterFinish, group, { now: at, ratio, busy: taken.blocks })
    if (!offer) {
      setBusy(false)
      setError(m.free_slot_none())
      return
    }
    const rest: Rest = { kind: 'booked', at: parseLocal(offer.start), minutes: restMinutes(group, ratio) }
    await store([offer.change], () => {
      setLogged({ ...done, rest })
      if (taken.error) setError(m.busy_failed({ reason: taken.error }))
    })
  }

  /** The goal was met after all: the sittings still booked go to the trash. */
  function dropRest(done: Logged, group: SessionGroup) {
    const removals = group.sittings.flatMap((e): PlanChange[] => (e.done ? [] : [{ type: 'event.remove', uid: e.uid }]))
    void store(removals, () => setLogged({ ...done, rest: { kind: 'dropped' } }))
  }

  /** One press from the day's card; a tick or a move is not a finish, so the stopwatch is not touched. */
  async function press(change: PlanChange): Promise<boolean> {
    setBusy(true)
    setError('')
    try {
      await onChange(change)
      return true
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
      return false
    } finally {
      setBusy(false)
    }
  }

  async function lighten(): Promise<{ outcome: MoveOutcome; back: PlanChange | null }> {
    const at = fixed ?? nowMinsk()
    setBusy(true)
    const taken = await busyBetween(ownCalendar, others, laterDays(at))
    setBusy(false)
    const lighter = lighterDay(plan, at, taken.blocks)
    const event = plan.events.find((e) => e.uid === lighter?.uid)
    if (!lighter || !event) return { outcome: 'none', back: null }
    if (!(await press(lighter.change))) return { outcome: null, back: null }
    if (taken.error) setError(m.busy_failed({ reason: taken.error }))
    const { uid, start, end } = event
    return { outcome: lighter.slot, back: { type: 'event.patch', uid, patch: { start, end } } }
  }

  async function ease(mode: DayEase): Promise<EasedDay | null> {
    const at = fixed ?? nowMinsk()
    setBusy(true)
    const taken = await busyBetween(ownCalendar, others, laterDays(at))
    setBusy(false)
    if (taken.error) setError(m.busy_failed({ reason: taken.error }))
    return easeDay(plan, at, mode, taken.blocks)
  }

  const { history, onTravel } = props
  /** Undo of a move of the day's rest, only while that move is the plan's last step */
  async function moveBack() {
    if (!history) return
    setBusy(true)
    setError('')
    try {
      await onTravel?.(history.cursor - 1)
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(false)
    }
  }
  const late =
    canEdit && now !== null && (watch.timed === null || watch.timed === session?.uid)
      ? lateDay(plan, now, watch.timed === null ? null : { uid: watch.timed, left: planned - elapsed })
      : null

  const start = (uid: string) => {
    setNote('')
    glass.resume()
    watch.start(uid)
  }
  const arrive = useArrival(plan, (uid) => {
    pick(uid)
    start(uid)
  })
  useStartAsked(
    startNow,
    byUid(wanted)?.uid ?? null,
    { ready: glass.ready, timed: watch.timed },
    {
      start,
      held: (timed) => setNote(m.focus_start_held({ title: plan.events.find((e) => e.uid === timed)?.title ?? '' })),
      done: () => onStartHandled?.(),
    },
  )
  /** A session marked done that may be taken up again: a skipped one was never worked */
  const doneSession = (uid: string | undefined) =>
    canEdit ? plan.events.find((e) => e.uid === uid && isSession(e) && e.done === true && !e.skipped) : undefined
  const reopenDone = (e: PlanEvent) => void reopen(e.uid, reopenedWatch(e, Date.now() + (shared?.offset ?? 0)))
  useStartAsked(
    reopenNow,
    doneSession(wanted)?.uid ?? null,
    { ready: glass.ready, timed: watch.timed },
    {
      start: (uid) => {
        const done = doneSession(uid)
        if (done) reopenDone(done)
      },
      held: (timed) => setNote(m.focus_start_held({ title: plan.events.find((e) => e.uid === timed)?.title ?? '' })),
      done: () => onStartHandled?.(),
    },
  )
  // After Undo's time, and until the rest of the session is booked, left open or dropped.
  const continued =
    logged && !undo && logged.rest === null && watch.timed === null ? doneSession(logged.uid) : undefined
  /** Takes an open session up again: a sitting from now for the rest, picked and timed once the plan holds it. */
  function continueNow(group: SessionGroup) {
    // The page's clock moves by the minute: a sitting starts at the present one.
    const at = fixed ?? nowMinsk()
    const offer = continueAt(group, at, restMinutes(group, restRatio(plan, at, group)))
    void store([offer.change], () => arrive(group.key, offer))
  }
  const reset = () => {
    watch.reset()
    glass.reset()
  }

  const when = (e: PlanEvent) => {
    const s = parseLocal(e.start)
    return `${today !== null && startOfDay(s) === today ? m.today() : fmtDay(s)}, ${hm(s)}–${hm(parseLocal(e.end))}`
  }

  async function takeAhead(offer: Extract<EarlyOffer, { kind: 'ahead' }>) {
    if (!(await press(offer.change))) return
    setOfferSpent(true)
    pick(offer.uid)
  }

  /** The one quiet offer for the time an early finish freed: nothing moves before its button is pressed */
  function earlyLine(offer: EarlyOffer) {
    const action = 'font-semibold text-focus hover:underline disabled:opacity-40'
    if (offer.kind === 'rest') return m.focus_early_rest({ freed: offer.freed })
    if (offer.kind === 'next') {
      return (
        <>
          <span className="tabular-nums">
            {m.focus_early_next({ freed: offer.freed, title: offer.title, time: hm(parseLocal(offer.start)) })}
          </span>
          <button
            type="button"
            className={action}
            disabled={busy}
            onClick={() => {
              setOfferSpent(true)
              pick(offer.uid)
              start(offer.uid)
            }}
          >
            {m.focus_early_next_start()}
          </button>
        </>
      )
    }
    const was = plan.events.find((e) => e.uid === offer.uid)
    return (
      <>
        <span className="tabular-nums">
          {m.focus_early_ahead({
            freed: offer.freed,
            title: offer.title,
            day: was ? fmtDay(parseLocal(was.start)) : '',
          })}
        </span>
        <button type="button" className={action} disabled={busy} onClick={() => void takeAhead(offer)}>
          {m.focus_early_ahead_do()}
        </button>
      </>
    )
  }

  /** What the status line offers for the rest of the session Finish logged, or what became of it. */
  function restLine(done: Logged) {
    const { rest } = done
    if (rest?.kind === 'open') return <span className="text-muted">{m.focus_unfinished_done()}</span>
    if (rest?.kind === 'booked') {
      return (
        <span className="text-muted tabular-nums">
          {m.focus_rest_booked({ time: dayTime(rest.at), minutes: rest.minutes })}
        </span>
      )
    }
    if (rest || !loggedGroup) return null
    const action = 'text-focus hover:underline disabled:opacity-40'
    // One booked sitting at a time: with one booked, the rest is not booked again.
    if (loggedGroup.next) {
      return (
        <>
          <span className="text-muted tabular-nums">
            {m.unfinished_next({ time: dayTime(parseLocal(loggedGroup.next.start)) })}
          </span>
          <button type="button" className={action} disabled={busy} onClick={() => dropRest(done, loggedGroup)}>
            {m.focus_goal_met_drop()}
          </button>
        </>
      )
    }
    return (
      <>
        <button type="button" className={action} disabled={busy} onClick={() => void bookTheRest(done, loggedGroup)}>
          {m.focus_unfinished_book()}
        </button>
        <button type="button" className={action} disabled={busy} onClick={() => void leaveOpen(done)}>
          {m.focus_unfinished_open()}
        </button>
      </>
    )
  }

  /** The one large number, in the size its place gives it */
  const readingOf = (size: string) => (
    <p
      role="timer"
      aria-label={caption ?? m.focus_elapsed()}
      data-reading={reading.kind}
      // Past the plan the number says so by its colour, whichever way it counts.
      className={`font-display font-semibold tracking-[-0.02em] tabular-nums ${drawn ? '' : 'invisible'} ${
        elapsed > planned && block.kind === 'work' ? 'text-today-ink' : ''
      } ${size}`}
    >
      {digits}
    </p>
  )
  /** What the large number leaves unsaid, under it */
  const lines = (
    <>
      {reading.kind !== 'worked' && (
        <p className="mt-1 text-[0.8125rem] text-muted tabular-nums">
          {m.focus_worked_time({ time: stopwatchText(elapsed) })}
        </p>
      )}
      {(reading.kind === 'worked' || reading.kind === 'toBreak') && (
        <p className={`${reading.kind === 'worked' ? 'mt-2.5' : 'mt-0.5'} text-[0.8125rem] text-muted tabular-nums`}>
          {elapsed > planned
            ? m.focus_over({ time: fmtDuration(elapsed - planned) })
            : m.focus_left({ time: fmtDuration(planned - elapsed) })}
        </p>
      )}
      {like && likely !== null && (
        <p className="mt-0.5 text-[0.8125rem] text-muted tabular-nums">
          {(like.basis === 'course' ? m.focus_pace_course : m.focus_pace_all)({
            ratio: fmtRatio(like.pace),
            count: like.logged,
            time: fmtDuration(likely),
          })}
        </p>
      )}
      {reading.kind === 'worked' && rhythm && !glass.due && (
        <p className="mt-0.5 text-[0.8125rem] text-muted tabular-nums">{m.focus_break_in({ minutes: minutesLeft })}</p>
      )}
      <p className="mt-1 text-[0.875rem] font-medium" role="status">
        {glass.due && rhythm && m.focus_break_due({ time: fmtDuration(rhythm.rest) })}
        {glass.rested && m.focus_break_over()}
        {glass.out && watch.timed === session?.uid && m.focus_glass_out()}
      </p>
    </>
  )

  const behindCard = (className: string) =>
    again &&
    onStartAgain &&
    now !== null &&
    !againHidden && (
      <WayBackCard
        plan={plan}
        now={now}
        offer={again}
        className={className}
        onStart={onStartAgain}
        onMark={() => setTicking(plan.events.filter((e) => isMissed(e, now, plan.meta.studyTime)).map((e) => e.uid))}
        onOther={onCatchUp ?? onStartAgain}
        onDismiss={() => setAgainHidden(true)}
      />
    )
  const row = (e: PlanEvent) => (
    <li key={e.uid} style={calendarColor(plan.calendars.find((c) => c.id === e.calendar)?.color)}>
      <button
        type="button"
        className="block w-full rounded-lg px-2 py-1.5 text-left hover:bg-surface-2 aria-pressed:bg-surface-2"
        aria-pressed={e.uid === session?.uid}
        // A running stopwatch belongs to its session: pause or finish it before taking another.
        disabled={watch.running && e.uid !== session?.uid}
        onClick={() => pick(e.uid)}
      >
        <b className="flex items-baseline gap-2 text-[0.84375rem]/[1.35] font-semibold">
          <Dot className="size-2 flex-none -translate-y-px" />
          <span className="min-w-0">{e.title}</span>
        </b>
        <span className="block pl-4 text-[0.78125rem] text-muted tabular-nums">{when(e)}</span>
      </button>
    </li>
  )

  return (
    <div
      className={`grid grid-cols-[minmax(0,1fr)] gap-4 px-3 md:px-5 ${wide ? 'pt-3 pb-4' : `${PAGE_WIDTH} pt-3.5 pb-10 md:pt-5 lg:pb-4`}`}
    >
      {/* The app's bar names the page on screen. */}
      <h1 className="sr-only">{m.nav_today()}</h1>

      {!wide && <PageHeading title={<h2 className={PAGE_TITLE}>{plan.meta.title}</h2>} summary={planSummary(plan)} />}

      {/* One card at a time above the day: the weeks after an illness first (PL-back-where). */}
      {returning && now !== null ? (
        <ReturnCard
          plan={plan}
          now={now}
          offer={comeBack}
          onSet={onReturn}
          onDismiss={() => answered.add(comeBack.key)}
        />
      ) : (
        again?.stretch && behindCard('')
      )}

      <div
        ref={columns}
        className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_21.25rem]"
        style={fill === undefined ? undefined : { minHeight: fill }}
      >
        <section
          className={`@container relative flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-surface px-5 ${wide ? 'pb-6' : 'pb-10 md:pb-14'} ${screenRow ? 'pt-3' : 'pt-14'}`}
          // The card is the screen's height, so the watch can take what is left of it; it grows if it must.
          style={{
            ...calendarColor(color),
            ...(wide && fill !== undefined && { height: fill, minHeight: 'min-content' }),
          }}
        >
          {screenRow ? (
            <div
              className={`flex flex-wrap items-center gap-2 ${linkOnTop && briefLinks.length ? 'justify-between' : 'justify-end'}`}
            >
              {linkOnTop && briefLinks.length > 0 && (
                <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  {briefLinks.map(({ href, label }) => (
                    <a
                      key={href}
                      className="flex items-center gap-1.5 text-[0.84375rem] text-focus hover:underline"
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {label} <ExternalLink size={14} aria-hidden />
                    </a>
                  ))}
                </span>
              )}
              <div className="flex flex-wrap items-center justify-end gap-2">
                {tools}
                <ScreenButtons
                  expanded={expanded}
                  expandHint={m.focus_expand_hint()}
                  onToggleExpanded={screenRow}
                  fullscreen={fullscreen.supported ? fullscreen : undefined}
                  className="py-1! text-[0.8125rem]"
                />
              </div>
            </div>
          ) : (
            <div className="absolute top-3 right-3 flex items-center gap-2">{tools}</div>
          )}
          <div
            className={
              wide
                ? 'flex min-h-0 flex-1 flex-col items-center gap-4 text-center'
                : 'grid flex-1 content-center justify-items-center gap-5 text-center'
            }
          >
            {session ? (
              <>
                <div className="min-w-0">
                  <h2 className="flex items-baseline justify-center gap-2.5 text-[1.1875rem]/[1.35] font-semibold">
                    <Dot className="size-2.5 flex-none -translate-y-px" />
                    <span className="min-w-0">{session.title}</span>
                  </h2>
                  <p className="mt-1.5 text-[0.84375rem] text-muted tabular-nums">
                    {when(session)} · {m.focus_planned({ time: fmtDuration(planned) })}
                  </p>
                  {/* Outside the glass, so the earlier sittings are in sight whether or not it shows. */}
                  {linked && linkedBar && (
                    <div className="mx-auto mt-2.5 grid max-w-[420px] min-w-[min(240px,70vw)] gap-1.5">
                      <SittingBar bar={linkedBar} current={session.uid} size="strip" label={sittingLabel(linked)} />
                      <p className="text-[0.78125rem] text-muted tabular-nums">
                        {m.focus_before_sitting({ done: linked.doneMinutes, total: linkedBar.total })}
                      </p>
                    </div>
                  )}
                  <SessionPrepPanel
                    className="mx-auto mt-3 max-w-[520px]"
                    plan={plan}
                    event={session}
                    notes={notes}
                    density="focus"
                    links={!linkOnTop}
                    onDecide={canEdit ? onChange : undefined}
                  />
                </div>

                <div
                  className={`flex min-w-0 flex-col items-center gap-x-12 gap-y-5 ${wide ? 'md:flex-row md:justify-center' : '@min-[44rem]:flex-row @min-[44rem]:justify-center'} ${
                    wide
                      ? `${WIDE_ROW} ${face === 'glass' ? BESIDE.glass : BESIDE.alone} ${UNDER[face]} ${digitsEm(digits)}`
                      : ''
                  }`}
                >
                  {face === 'glass' &&
                    (drawn ? (
                      // A press on the glass is a press on Start or Pause, for a hand; the buttons below are the
                      // ones a keyboard and a screen reader have.
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-hidden
                        aria-label={running ? m.focus_pause() : m.focus_start()}
                        className="block flex-none cursor-pointer"
                        onClick={() => {
                          if (running) watch.pause()
                          else start(session.uid)
                        }}
                      >
                        <Hourglass
                          run={block.run}
                          at={glass.now}
                          length={block.length}
                          running={glass.moving}
                          tone={block.kind}
                          color={color}
                          still={settings.still}
                          turn={block.key}
                          className={wide ? WIDE_GLASS_BOX : GLASS_BOX}
                        />
                      </button>
                    ) : (
                      <div className={`flex-none ${wide ? WIDE_GLASS_BOX : GLASS_BOX}`} />
                    ))}
                  {face === 'ring' ? (
                    <div className="grid min-w-0 justify-items-center gap-3">
                      <CountdownRing
                        className={wide ? WIDE_RING_BOX : RING_BOX}
                        left={drawn ? 1 - block.run / block.length : 0}
                        session={drawn ? (earlier + Math.min(elapsed, span)) / (earlier + span) : 0}
                        tone={block.kind}
                      >
                        {readingOf(long ? RING_DIGITS.long : RING_DIGITS.short)}
                        {caption && <p className="mt-[3cqw] text-[0.8125rem] font-medium">{caption}</p>}
                      </CountdownRing>
                      <div className="min-w-0">{lines}</div>
                    </div>
                  ) : (
                    <div className="min-w-0">
                      {readingOf(`${long ? PHONE_DIGITS.long : PHONE_DIGITS.short} ${wide ? WIDE_DIGITS : DIGITS}`)}
                      {face === 'grid' && drawn && (
                        <MinuteGrid
                          className={`mx-auto mt-5 max-w-full ${wide ? 'md:[--cell:16px]' : ''}`}
                          before={earlier / MINUTE}
                          run={elapsed / MINUTE}
                          planned={planned / MINUTE}
                          breakAt={breakAt === null ? undefined : breakAt / MINUTE}
                        />
                      )}
                      {face === 'strip' && drawn && (
                        <SandStrip
                          className={`mx-auto mt-5 max-w-full ${wide ? WIDE_STRIP_BOX : STRIP_BOX}`}
                          share={(earlier + Math.min(elapsed, span)) / (earlier + span)}
                          before={earlier / (earlier + span)}
                          over={elapsed > planned}
                          breakAt={breakAt === null ? undefined : (earlier + breakAt) / (earlier + span)}
                          typical={likely === null ? undefined : (earlier + likely) / (earlier + span)}
                          color={color}
                        />
                      )}
                      {/* With the session in the glass, a bar would say the same again. */}
                      {(face === 'none' || (face === 'glass' && rhythm)) && (
                        <div className="relative mx-auto mt-5 w-full max-w-[420px] min-w-[min(240px,70vw)]">
                          <div className="flex h-1.5 overflow-hidden rounded bg-line-soft">
                            {earlier > 0 && (
                              <i
                                data-segment="before"
                                className="block h-full bg-[color-mix(in_srgb,var(--c)_55%,var(--surface))]"
                                style={{ width: share(earlier) }}
                              />
                            )}
                            <i
                              className={`block h-full ${earlier > 0 ? 'rounded-r' : 'rounded'} ${elapsed > planned ? 'bg-today' : 'bg-cal'}`}
                              style={{ width: share(Math.min(elapsed, span)) }}
                            />
                          </div>
                          {likely !== null && (
                            <b
                              aria-hidden
                              data-tick="typical"
                              className="absolute -top-1 h-3.5 w-0.5 -translate-x-1/2 rounded bg-muted"
                              style={{ left: share(earlier + likely) }}
                            />
                          )}
                        </div>
                      )}
                      {caption && <p className="mt-2.5 text-[0.84375rem] font-medium">{caption}</p>}
                      {lines}
                    </div>
                  )}
                </div>

                {(glass.due || glass.resting) && (
                  <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl bg-surface-2 p-2">
                    {glass.due ? (
                      <>
                        <Button
                          primary
                          className="flex items-center gap-1.5"
                          icon={<Coffee size={16} aria-hidden />}
                          label={m.focus_break_take()}
                          disabled={held}
                          onClick={glass.take}
                        />
                        <Button disabled={held} onClick={glass.skip}>
                          {m.focus_break_skip()}
                        </Button>
                      </>
                    ) : (
                      <>
                        <span className="flex items-center gap-1.5 px-2 text-[0.875rem] font-medium">
                          <Coffee size={16} aria-hidden /> {m.focus_break_on()}
                        </span>
                        <Button disabled={held} onClick={() => start(session.uid)}>
                          {m.focus_break_end()}
                        </Button>
                      </>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap justify-center gap-2">
                  {running ? (
                    <Button
                      className="flex items-center gap-1.5"
                      icon={<Pause size={16} aria-hidden />}
                      label={m.focus_pause()}
                      disabled={held}
                      onClick={watch.pause}
                    />
                  ) : (
                    <Button
                      primary
                      className="flex items-center gap-1.5"
                      icon={<Play size={16} aria-hidden />}
                      label={elapsed ? m.focus_resume() : m.focus_start()}
                      disabled={held}
                      onClick={() => start(session.uid)}
                    />
                  )}
                  {canEdit && (
                    <Button
                      className="flex items-center gap-1.5 border-done text-done-ink"
                      disabled={busy || held || !elapsed}
                      icon={<Check size={16} aria-hidden />}
                      label={m.focus_finish({ time: fmtDuration(loggedMinutes(elapsed) * MINUTE) })}
                      onClick={() => finish(session)}
                    />
                  )}
                  <Button
                    className="grid place-items-center px-2.5"
                    aria-label={m.focus_reset()}
                    data-tip={m.focus_reset()}
                    disabled={!elapsed || held}
                    onClick={reset}
                  >
                    <RotateCcw size={16} aria-hidden />
                  </Button>
                </div>
                {notes?.canWrite && watch.timed === session.uid && (
                  <TimedNoteLine key={session.uid} notes={notes} uid={session.uid} />
                )}
              </>
            ) : (
              <p className="text-[0.9375rem] text-muted">{m.focus_empty()}</p>
            )}
            {error && (
              <p className="text-[0.8125rem] text-today-ink" role="alert">
                {error}
              </p>
            )}
            <p className="flex min-h-5 flex-wrap items-center gap-x-3 text-[0.8125rem] text-done-ink" role="status">
              {logged && m.focus_logged({ title: logged.title, time: fmtDuration(logged.minutes * MINUTE) })}
              {logged && logged.paused > 0 && (
                <span className="text-muted tabular-nums">
                  {m.spent_paused({ time: fmtDuration(logged.paused * MINUTE) })}
                </span>
              )}
              {logged && <span className="text-muted tabular-nums">{fmtRatio(logged.ratio)}</span>}
              {logged?.pace && (
                <span className="text-muted tabular-nums">
                  {(logged.pace.basis === 'course' ? m.focus_logged_pace_course : m.focus_logged_pace_all)({
                    factor: fmtFactor(logged.pace.pace),
                    count: logged.pace.logged,
                  })}
                </span>
              )}
              {logged && restLine(logged)}
              {logged && (
                <button
                  type="button"
                  className="text-focus hover:underline disabled:opacity-40"
                  disabled={busy}
                  onClick={() => setAdjusting(true)}
                >
                  {m.focus_adjust()}
                </button>
              )}
              {logged && undo && (
                <button
                  type="button"
                  className="hit font-semibold text-focus hover:underline disabled:opacity-40"
                  disabled={busy}
                  onClick={() => void reopen(logged.uid, undo.kept)}
                >
                  {m.undo()}
                </button>
              )}
              {continued && (
                <button
                  type="button"
                  className="hit font-semibold text-focus hover:underline disabled:opacity-40"
                  disabled={busy}
                  title={m.focus_continue_done_hint()}
                  onClick={() => reopenDone(continued)}
                >
                  {m.focus_continue_done()}
                </button>
              )}
              {!logged && note && <span className="text-muted">{note}</span>}
              {shared?.offline && (
                <span className="text-today-ink" role="status">
                  {m.focus_offline()}
                </span>
              )}
              {shared && !shared.offline && shared.waiting && <span className="text-muted">{m.focus_waiting()}</span>}
              {shared?.conflicted && !shared.waiting && (
                <span className="text-muted" role="status">
                  {m.focus_changed_elsewhere()}
                </span>
              )}
            </p>
            {early && (
              <p className="flex flex-wrap items-center gap-x-3 text-[0.8125rem] text-muted">{earlyLine(early)}</p>
            )}
            <FinishCards plan={plan} shown={finishes.shown} onClose={finishes.close} />
            {notes?.canWrite && tickAsk && (
              <DebriefPrompt key={tickAsk} notes={notes} plan={plan} uid={tickAsk} onClose={() => setTickAsk(null)} />
            )}
            {notes?.canWrite && logged && prompt === logged.uid && (
              <DebriefPrompt
                key={logged.uid}
                notes={notes}
                plan={afterFinish}
                uid={logged.uid}
                onClose={() => setPrompt(null)}
              />
            )}
          </div>
        </section>

        {/* Out of the flow, so a long day scrolls in its card and never makes the page taller than the window. */}
        <div className="min-w-0 lg:relative lg:self-stretch">
          <aside
            className="min-w-0 overflow-y-auto rounded-2xl border border-line bg-surface p-4 lg:absolute lg:inset-x-0 lg:top-0 lg:max-h-full"
            style={wide && fill !== undefined ? { maxHeight: fill } : undefined}
          >
            {now !== null && (
              <DayCard
                plan={plan}
                now={now}
                picked={session?.uid}
                timed={watch.timed}
                running={watch.running}
                busy={busy}
                onPick={pick}
                onChange={canEdit ? press : undefined}
                onTick={canEdit ? (uid) => setTicking([uid]) : undefined}
                onLighten={canEdit ? lighten : undefined}
                onEase={canEdit ? ease : undefined}
                late={late}
                lastStep={history?.steps[history.cursor - 1]?.at}
                onMoveBack={onTravel && moveBack}
              />
            )}
            {unmarked.length > 0 && (
              <div data-unmarked>
                <h2 className={LIST_TITLE}>{m.focus_unmarked()}</h2>
                <ul className="mt-2 grid gap-1">{unmarked.map(row)}</ul>
                {again && !again.stretch && behindCard('mt-2')}
              </div>
            )}
            {listed.length > 0 && <h2 className={LIST_TITLE}>{m.focus_later()}</h2>}
            <ul className="mt-2 grid gap-1">{listed.map(row)}</ul>
            {!queue.length && <p className="mt-2 text-[0.84375rem] text-muted">{m.focus_empty()}</p>}
            {canEdit && (
              <UnfinishedList
                plan={plan}
                groups={waiting}
                // Its stopwatch starts on the new sitting, which would drop the time held for another session.
                disabled={busy || watch.timed !== null}
                onContinue={continueNow}
              />
            )}
          </aside>
        </div>
      </div>
      <LogDoneDialog
        plan={plan}
        uids={ticking}
        onChange={async (change) => {
          await onChange(change)
        }}
        onDone={(uids) => {
          const [uid] = uids
          const event = plan.events.find((e) => e.uid === uid)
          setTicked(uids.length === 1 && uid && event ? { uid, title: event.title } : null)
          setTickAsk(uids.length === 1 && uid ? uid : null)
        }}
        onClose={() => setTicking([])}
      />
      {ticked && (
        <UndoBar
          label={m.tick_marked({ title: ticked.title })}
          onUndo={() => {
            setTicked(null)
            setTickAsk(null)
            void moveBack()
          }}
          onDismiss={() => setTicked(null)}
        />
      )}
      <LoggedTimeDialog
        question={question}
        busy={busy}
        error={error}
        onLog={(minutes) => {
          if (asking && shared) {
            void finishShared(asking.event, { recalled: minutes })
          } else if (asking) {
            const { event } = asking
            void log(event, { type: 'event.patch', uid: event.uid, patch: { done: true, actual: minutes } }, minutes)
          } else if (logged) {
            void adjust(logged, minutes)
          }
        }}
        onLogAll={() => {
          if (asking && shared) void finishShared(asking.event, 'measured')
          else if (asking?.measured) void log(asking.event, asking.measured, asking.minutes)
        }}
        onClose={() => {
          setAsking(null)
          setAdjusting(false)
        }}
      />
    </div>
  )
}
