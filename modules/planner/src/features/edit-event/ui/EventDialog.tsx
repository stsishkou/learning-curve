import { fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  HOUR,
  DAY,
  bookRest,
  canRepeat,
  groupBar,
  groupKey,
  groupOf,
  hm,
  eventSwitches,
  isCustomEvent,
  isSession,
  isKindChoice,
  isRoutine,
  markRoutine,
  freeSlots,
  nowMinsk,
  overlapping,
  parseLocal,
  removeRepeats,
  sessionBrief,
  splitInHalves,
  toLocalString,
  type BusyBlock,
  type ContinueOffer,
  type FreeSlot,
  type FreeSlots,
  type NewEvent,
  type Plan,
  type EventPatch,
  type PlanChange,
  type RepeatScope,
  type PlanEvent,
  type SessionGroup,
  type Reminder,
  type TrailStop,
} from '@lc/plan-domain'
import { hourPreference, restRatio } from '@lc/plan-domain/insights'
import {
  Button,
  CalendarPlus,
  calendarColor,
  CalendarSearch,
  Check,
  Copy,
  Dot,
  ExternalLink,
  Link2,
  Maximize2,
  Minimize2,
  Modal,
  Scissors,
  Timer,
  Trash2,
} from '@lc/ui'
import { useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { reminderText, useKept } from '../../../shared/lib'
import {
  AwaySwitchFields,
  DayOffAsk,
  MarkdownText,
  PartMark,
  planWithBusyDay,
  RepeatScopeDialog,
  RoutineCounts,
  SessionBrief,
  SittingBar,
  sittingLabel,
  useDayOffAsk,
  type Rebalance,
} from '../../../shared/ui'
import { repeatText } from '../model/repeat-text'
import { repeatOn, scopedSave, type RepeatValues } from '../model/scoped-save'
import { useEventExpanded } from '../model/use-event-expanded'
import { EventForm, type TimeOff } from './EventForm'
import { EventMoveTo } from './EventMoveTo'
import { EventNudge } from './EventNudge'
import { EventTrail } from './EventTrail'
import { OverlapNote, type Overlap } from './OverlapNote'
import { SpentTime } from './SpentTime'

const URL_PATTERN = /(https?:\/\/\S+)/g

const NO_BUSY: BusyBlock[] = []

const HEAD_BUTTON =
  'grid size-8 place-items-center rounded-lg text-muted transition-colors duration-150 hover:bg-surface-2 hover:text-ink'

const MINUTE = 60_000
const plannedOf = (e: PlanEvent) => Math.round((parseLocal(e.end) - parseLocal(e.start)) / MINUTE)
const nextAt = (t: number) => m.unfinished_next({ time: `${fmtDay(t)} ${hm(t)}` })

const stamp = (local: string) => `${local.replaceAll(/[-:]/g, '')}00`

/** The page of Google Calendar that creates this event, filled in: nothing is sent until it is saved there. */
function googleLink(event: PlanEvent, zone: string): string {
  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${stamp(event.start)}/${stamp(event.end)}`,
    ctz: zone,
    details: event.description,
  })
  return `https://calendar.google.com/calendar/render?${query.toString()}`
}

function eventLink(uid: string): string {
  const url = new URL(location.href)
  url.searchParams.set('event', uid)
  return url.toString()
}

type Scoped = { what: 'remove' } | { what: 'change'; values: RepeatValues }

interface Props {
  /** The whole plan, hidden calendars included: a free slot and the overlap warning count their sessions too */
  plan: Plan
  /** The event to show; null with no `draft` keeps the dialog closed */
  event: PlanEvent | null
  /** For a repeating event: the day of the repeat that was opened, `YYYY-MM-DD` */
  day?: string | null
  /** Called when the opened repeat is moved to another day */
  onDayChange?: (day: string) => void
  /** A new event to create: the dialog opens as a form filled with these values */
  draft: NewEvent | null
  /** true when the event already differs from the generated schedule */
  edited: boolean
  /** false hides every control that changes the plan */
  canEdit: boolean
  /** Stores one change. Rejects with the reason when it cannot be stored: the dialog shows it */
  onChange: (change: PlanChange) => Promise<void>
  onClose: () => void
  /** Called with the fields of the new event while its form is filled in */
  onDraftChange?: (draft: NewEvent) => void
  /** Busy time of the person's own calendar around the event: the overlap warning names it too */
  busy?: BusyBlock[]
  /** Returns the element that shows the event on the page: the dialog opens beside it */
  anchor?: () => Element | null
  /**
   * Present when there is a focus page: called with the uid of a session not done, to time it there, and with
   * `reopen` for a done one, to open it again there with its logged time on the stopwatch
   */
  onFocus?: ((uid: string, ask?: 'reopen') => void) | undefined
  /** Called with the uid of another sitting of the session, picked from the list of its sittings */
  onOpen?: ((uid: string) => void) | undefined
  /**
   * Present when the page can open the sitting Book the rest adds: called once it is stored, with the group's key,
   * and the dialog stays until that sitting takes its place. Without it the dialog closes.
   */
  onBooked?: ((key: string, offer: ContinueOffer) => void) | undefined
  /** Present where this browser can remind: whether reminders are on, and the usual lead in minutes */
  reminders?: { on: boolean; lead: number } | undefined
  /** Present where the page keeps days off: called, with the new event's form closed, to add time away there */
  onTimeOff?: ((away: TimeOff) => void) | undefined
  /** The event's notes, drawn under its description; told whether the card is expanded */
  renderNotes?: ((card: { expanded: boolean }) => ReactNode) | undefined
  /** Present where a course can be re-balanced: a new busy whole day over open sessions offers it first */
  rebalance?: Rebalance | undefined
  /** The slots the event left, newest first and each once, and how many times it was moved */
  trail?: { stops: readonly TrailStop[]; moves: number } | undefined
}

const whenOf = (slot: FreeSlot) => `${fmtDay(slot.s)} ${hm(slot.s)}–${hm(slot.e)}`

/** The change that marks the routine's repeat on `on` done, or takes the mark back from the one that carries it. */
function markRoutineHere(routine: PlanEvent, on: string | null, done: boolean): PlanChange {
  if (!routine.rrule || on === null) return { type: 'event.patch', uid: routine.uid, patch: { done } }
  const shown = repeatOn(routine, on)
  return markRoutine({ ...routine, s: parseLocal(shown.start), e: parseLocal(shown.end) }, done)
}

/**
 * One event: what it is, and for an editable plan every way to change it. It is open while it has an `event` or a
 * `draft`; with a `draft` it starts as the form for a new event. Each button sends one `PlanChange` through
 * `onChange`.
 */
export function EventDialog({
  plan,
  event: askedEvent,
  day: askedDay = null,
  onDayChange,
  draft: askedDraft,
  edited: askedEdited,
  canEdit,
  onChange,
  onClose,
  onDraftChange,
  busy: taken = NO_BUSY,
  anchor,
  onFocus,
  onOpen,
  onBooked,
  reminders,
  onTimeOff,
  renderNotes,
  rebalance,
  trail,
}: Props) {
  // A closing dialog fades out with what it showed, not with the empty form for a new event.
  const kept = useKept(
    askedEvent !== null || askedDraft !== null
      ? { event: askedEvent, day: askedDay, draft: askedDraft, edited: askedEdited }
      : null,
    (a, b) => a.event === b.event && a.day === b.day && a.draft === b.draft && a.edited === b.edited,
  )
  const { event, day, draft, edited } = kept.value ?? { event: null, day: null, draft: null, edited: false }
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // A change to a repeat that waits for the answer: this one, this and the following, or all.
  const [pending, setPending] = useState<Scoped | null>(null)
  const [scoping, setScoping] = useState(false)
  const [free, setFree] = useState<({ uid: string } & FreeSlots) | null>(null)
  const [linked, setLinked] = useState(false)
  /** The session whose Mark done asks for its time */
  const [finishing, setFinishing] = useState<string | null>(null)
  const { available: expandable, expanded, toggle: toggleExpanded } = useEventExpanded()
  // A new event's form stays beside its draft, which shows the event on the page while it is filled in.
  const big = expanded && event !== null
  const formId = useId()
  // The new event's fields as they stand: a busy whole day asks about the open sessions on its days.
  const [typed, setTyped] = useState<NewEvent | null>(null)
  const busyDay = useMemo(() => (draft && !event ? planWithBusyDay(plan, typed) : null), [plan, typed, draft, event])
  const dayOff = useDayOffAsk(
    canEdit ? rebalance : undefined,
    plan,
    busyDay,
    typed?.start.slice(0, 10) ?? '',
    kept.open && busyDay !== null,
  )
  const inside = useRef<HTMLSpanElement>(null)
  // Expand goes away when the window narrows: the focus it had would leave the dialog, so Close takes it.
  useLayoutEffect(() => {
    const dialog = inside.current?.closest('dialog')
    if (!expandable && dialog && !dialog.contains(document.activeElement)) {
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    }
  }, [expandable])
  const close = () => {
    setEditing(false)
    setError('')
    setFree(null)
    setLinked(false)
    setFinishing(null)
    onClose()
  }

  /** Stores `change`; true once it is stored, false when it was refused and the dialog shows why. */
  async function run(change: PlanChange, then: 'stay' | 'close' = 'stay'): Promise<boolean> {
    setBusy(true)
    setError('')
    try {
      await onChange(change)
      setEditing(false)
      setFree(null)
      setFinishing(null)
      if (then === 'close') close()
      return true
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
      return false
    } finally {
      setBusy(false)
    }
  }

  function ask(scoped: Scoped) {
    setPending(scoped)
    setScoping(true)
  }

  function pickScope(scope: RepeatScope) {
    setScoping(false)
    if (!event || !day || !pending) return
    const change =
      pending.what === 'remove' ? removeRepeats(event, day, scope) : scopedSave(event, day, pending.values, scope)
    void run(change, 'close')
  }

  /**
   * A repeat's form: its reminder is the series' own, stored for every repeat without a question; anything else it
   * changed asks which repeats it is for.
   */
  async function saveRepeat(series: PlanEvent, on: string, values: RepeatValues & { reminder?: Reminder | 'usual' }) {
    const { reminder, ...rest } = values
    const shown = repeatOn(series, on)
    const same =
      rest.rrule === undefined &&
      rest.title === series.title &&
      rest.description === series.description &&
      rest.calendar === series.calendar &&
      rest.start === shown.start &&
      rest.end === shown.end
    if (rest.rrule === null) {
      const change = scopedSave(series, on, rest, 'following')
      if (reminder === undefined || (await run({ type: 'event.patch', uid: series.uid, patch: { reminder } }))) {
        await run(change, 'close')
      }
      return
    }
    if (reminder === undefined) ask({ what: 'change', values: rest })
    else if ((await run({ type: 'event.patch', uid: series.uid, patch: { reminder } })) && !same) {
      ask({ what: 'change', values: rest })
    }
  }

  /** The day goes to the page once the move is stored: a refused one must not take the calendar anywhere. */
  async function moveAndTell(uid: string, patch: EventPatch, landed: string) {
    if (await run({ type: 'event.patch', uid, patch })) onDayChange?.(landed)
  }

  /** Books the rest of a session in the next free slot after its latest sitting, and goes on to that sitting. */
  async function bookTheRest(group: SessionGroup) {
    const now = nowMinsk()
    const offer = bookRest(plan, group, { now, ratio: restRatio(plan, now, group), busy: taken })
    if (!offer) {
      setError(m.free_slot_none())
      return
    }
    if (!onBooked) await run(offer.change, 'close')
    else if (await run(offer.change)) onBooked(group.key, offer)
  }

  async function copyLink(uid: string) {
    try {
      await navigator.clipboard.writeText(eventLink(uid))
      setLinked(true)
    } catch {
      setLinked(false)
    }
  }

  // An offer made for another event is not shown on this one.
  const offer = free && free.uid === event?.uid ? free : null
  // A study session longer than the day limit fits no day within it: the card says so rather than «no free time».
  const limit = plan.meta.dayLimit
  const longer =
    event &&
    event.calendar !== 'personal' &&
    limit !== undefined &&
    parseLocal(event.end) - parseLocal(event.start) > limit * HOUR
      ? limit
      : null
  const moveTo = (slot: FreeSlot) => (
    <Button
      className="px-2.5 py-1 text-[0.8125rem]"
      disabled={busy}
      onClick={() =>
        event &&
        void run({
          type: 'event.patch',
          uid: event.uid,
          patch: { start: toLocalString(slot.s), end: toLocalString(slot.e) },
        })
      }
    >
      {m.free_slot_move()}
    </Button>
  )
  const asking = event !== null && !event.done && isSession(event) && finishing === event.uid
  const found = event && isSession(event) ? groupOf(plan, event.uid) : null
  const group = found?.linked ? found : null
  const calendar = plan.calendars.find((c) => c.id === event?.calendar)
  // A hidden calendar stays offered to the event already in it, so its form keeps a value.
  const offered = plan.calendars.filter((c) => (!c.hidden && c.aside === undefined) || c.id === event?.calendar)
  let when = ''
  if (event) {
    const s = parseLocal(event.start)
    const e = parseLocal(event.end)
    when = event.rrule
      ? m.event_recurring({ rule: repeatText(event.rrule), from: hm(s), to: hm(e), date: fmtDay(s) })
      : event.allDay
        ? m.event_all_day({ date: fmtDay(s) })
        : `${fmtDay(s)} ${hm(s)}–${hm(e)}`
  }
  const series = event?.series ? plan.events.find((e) => e.uid === event.series) : undefined
  const movedFrom =
    series && event?.seriesDay
      ? m.repeat_moved_note({ name: series.title, date: fmtDay(parseLocal(`${event.seriesDay}T00:00`)) })
      : ''
  const brief = event ? sessionBrief(event) : null
  // A text that is not a session's brief may still name a page: its first address opens as the course.
  const courseUrl = brief?.courseUrl ?? event?.description.match(URL_PATTERN)?.[0]
  const material = brief?.moduleUrl
    ? { href: brief.moduleUrl, label: m.open_module() }
    : courseUrl
      ? { href: courseUrl, label: m.open_course() }
      : null
  // While the brief says what the session is for, the raw text it was read from waits behind a disclosure.
  const briefShown =
    event !== null &&
    isSession(event) &&
    brief !== null &&
    (brief.goal !== null || brief.lines.length > 0 || event.goalDraft !== undefined)
  const halves = event ? splitInHalves(event) : null
  // A sitting may lie in its session's own slot, as one continued right after the session stopped: not a clash.
  const own = event ? groupKey(event) : null
  const overlaps = (start: string, end: string): Overlap[] => {
    const slot = { s: parseLocal(start), e: parseLocal(end) }
    return [
      ...overlapping(plan, slot, event?.uid).filter((o) => groupKey(o) !== own),
      ...taken
        .filter((b) => !b.allDay && b.s < slot.e && slot.s < b.e)
        .map((b) => ({ title: b.title || m.busy_block(), s: b.s, e: b.e })),
    ]
  }
  // Of a repeating event, the repeat that was opened.
  const shownDay = event && (event.rrule && day ? day : event.start.slice(0, 10))
  const ownOverlaps =
    event && shownDay && !event.allDay && event.availability !== 'free'
      ? overlaps(`${shownDay}T${event.start.slice(11, 16)}`, `${shownDay}T${event.end.slice(11, 16)}`)
      : []
  const switches = event ? eventSwitches(plan, event) : null

  const viewing = event !== null && !editing
  const formFooter = (
    <>
      <Button
        type="button"
        onClick={
          event && editing
            ? () => {
                setEditing(false)
                setError('')
              }
            : close
        }
      >
        {m.cancel()}
      </Button>
      <Button primary type="submit" form={formId} disabled={busy || (busyDay !== null && dayOff.waiting)}>
        {m.save()}
      </Button>
    </>
  )
  const frame = viewing
    ? {
        title: <span className={event.done || event.skipped ? 'text-muted' : ''}>{event.title}</span>,
        titleSize: big ? ('large' as const) : ('normal' as const),
        // Absent rather than empty without Expand: an empty slot would still take a line of its own on a phone.
        actions: expandable ? (
          <button
            type="button"
            className={HEAD_BUTTON}
            aria-pressed={big}
            aria-label={m.expand()}
            data-tip={m.event_expand_hint()}
            onClick={toggleExpanded}
          >
            {big ? <Minimize2 size={18} aria-hidden /> : <Maximize2 size={18} aria-hidden />}
          </button>
        ) : undefined,
        meta: (
          <span ref={inside} className="contents" style={calendarColor(calendar?.color)}>
            {/* One run of text with its dot, so a long name wraps after the dot instead of leaving it on a line alone. */}
            <span>
              <Dot className="mr-2 inline-block size-2.5 align-[0.05em]" />
              {calendar?.name}, {when}
              {event.availability === 'free' ? `, ${m.event_free()}` : ''}
              {event.reminder !== undefined && !event.allDay && !event.done
                ? `, ${m.event_reminder({ text: reminderText(event.reminder) })}`
                : ''}
            </span>
            {movedFrom && <span className="basis-full text-[0.78125rem]">{movedFrom}</span>}
            {event.done && (
              <span className="rounded-md border border-current px-[5px] text-[0.75rem] text-done-ink">{m.done()}</span>
            )}
            {edited && (
              <span className="rounded-md border border-current px-[5px] text-[0.75rem] text-focus">
                {isCustomEvent(event) ? m.event_added() : m.event_edited()}
              </span>
            )}
          </span>
        ),
        footer: (
          <>
            <span className="mr-auto flex flex-wrap gap-2">
              {canEdit && (
                <Button
                  className="grid place-items-center px-2.5 text-today-ink"
                  disabled={busy}
                  aria-label={m.delete_event()}
                  data-tip={`${m.delete_event()}. ${m.delete_event_hint()}`}
                  onClick={() => {
                    if (event.rrule && day) ask({ what: 'remove' })
                    else void run({ type: 'event.remove', uid: event.uid }, 'close')
                  }}
                >
                  <Trash2 size={16} aria-hidden />
                </Button>
              )}
              {canEdit && edited && !isCustomEvent(event) && (
                <Button disabled={busy} onClick={() => void run({ type: 'event.patch', uid: event.uid, patch: null })}>
                  {m.reset_event()}
                </Button>
              )}
              {canEdit && !event.rrule && !event.allDay && (
                <Button
                  className="grid place-items-center px-2.5"
                  disabled={busy}
                  aria-label={m.duplicate()}
                  data-tip={m.duplicate()}
                  onClick={() =>
                    void run(
                      {
                        type: 'event.add',
                        event: {
                          calendar: event.calendar,
                          title: event.title,
                          description: event.description,
                          availability: event.availability,
                          start: toLocalString(parseLocal(event.start) + DAY),
                          end: toLocalString(parseLocal(event.end) + DAY),
                        },
                      },
                      'close',
                    )
                  }
                >
                  <Copy size={16} aria-hidden />
                </Button>
              )}
              {canEdit && halves && (
                <Button
                  className="grid place-items-center px-2.5"
                  disabled={busy}
                  aria-label={m.split_in_two()}
                  data-tip={`${m.split_in_two()}. ${m.split_hint()}`}
                  onClick={() => void run(halves, 'close')}
                >
                  <Scissors size={16} aria-hidden />
                </Button>
              )}
              {onFocus && isSession(event) && !event.done && (
                <Button
                  className="grid place-items-center px-2.5 text-focus"
                  aria-label={m.focus_start_this()}
                  data-tip={m.focus_start_this()}
                  onClick={() => onFocus(event.uid)}
                >
                  <Timer size={16} aria-hidden />
                </Button>
              )}
              {canEdit && isSession(event) && !event.done && (
                <Button
                  className="grid place-items-center px-2.5"
                  disabled={busy}
                  aria-label={m.free_slot_find()}
                  data-tip={`${m.free_slot_find()}. ${m.free_slot_hint()}`}
                  onClick={() => {
                    const s = parseLocal(event.start)
                    const e = parseLocal(event.end)
                    setFree({
                      uid: event.uid,
                      ...freeSlots(plan, {
                        from: nowMinsk(),
                        hours: hourPreference(plan, nowMinsk()),
                        length: e - s,
                        preferHour: new Date(s).getUTCHours(),
                        except: { uid: event.uid, s, e, study: event.calendar !== 'personal' },
                        busy: taken,
                        calendar: event.calendar,
                      }),
                    })
                  }}
                >
                  <CalendarSearch size={16} aria-hidden />
                </Button>
              )}
              <Button
                className={`grid place-items-center px-2.5 ${linked ? 'text-done-ink' : ''}`}
                aria-label={m.copy_link()}
                data-tip={linked ? m.copied() : m.copy_link()}
                onClick={() => void copyLink(event.uid)}
              >
                {linked ? <Check size={16} aria-hidden /> : <Link2 size={16} aria-hidden />}
              </Button>
              {!event.rrule && !event.allDay && (
                <a
                  className="grid place-items-center rounded-[10px] border border-line bg-surface px-2.5 shadow-card transition-colors duration-150 hover:bg-surface-2"
                  href={googleLink(event, plan.meta.timezone)}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={m.add_to_google()}
                  data-tip={m.add_to_google()}
                >
                  <CalendarPlus size={16} aria-hidden />
                </a>
              )}
              {material && (
                <a
                  className="flex items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 py-2 font-medium shadow-card transition-colors duration-150 hover:bg-surface-2"
                  href={material.href}
                  target="_blank"
                  rel="noreferrer"
                >
                  {material.label} <ExternalLink size={14} aria-hidden />
                </a>
              )}
            </span>
            {canEdit && isSession(event) && !event.done && !asking && (
              <Button
                disabled={busy}
                data-tip={m.skip_session_hint()}
                onClick={() => void run({ type: 'event.patch', uid: event.uid, patch: { done: true, skipped: true } })}
              >
                {m.skip_session()}
              </Button>
            )}
            {canEdit && onFocus && isSession(event) && event.done && !event.skipped && (
              <Button
                disabled={busy}
                data-tip={m.focus_continue_done_hint()}
                onClick={() => onFocus(event.uid, 'reopen')}
              >
                {m.focus_continue_done()}
              </Button>
            )}
            {canEdit && isSession(event) && !asking && (
              <Button
                className={`flex items-center gap-1.5 ${event.done ? '' : 'border-done text-done-ink'}`}
                disabled={busy}
                icon={event.done ? undefined : <Check size={15} aria-hidden />}
                label={event.skipped ? m.unskip_session() : event.done ? m.mark_not_done() : m.mark_done()}
                onClick={() =>
                  event.done
                    ? void run({ type: 'event.patch', uid: event.uid, patch: { done: false } })
                    : setFinishing(event.uid)
                }
              />
            )}
            {canEdit && isRoutine(event) && !asking && (
              <Button
                className={`flex items-center gap-1.5 ${event.done ? '' : 'border-done text-done-ink'}`}
                disabled={busy}
                icon={event.done ? undefined : <Check size={15} aria-hidden />}
                label={event.done ? m.mark_not_done() : m.mark_done()}
                onClick={() => void run(markRoutineHere(event, day, !event.done))}
              />
            )}
            {canEdit && (
              <Button primary onClick={() => setEditing(true)}>
                {m.edit()}
              </Button>
            )}
          </>
        ),
        // Not Expand, which comes first: a stray Enter would change how every later event opens.
        focusClose: true,
      }
    : { title: event ? m.edit() : m.new_event(), footer: formFooter }

  return (
    <Modal
      open={kept.open}
      anchor={big ? undefined : anchor}
      size={big || !event || editing ? 'wide' : 'normal'}
      closeLabel={m.close()}
      onClose={close}
      {...frame}
    >
      {draft && !event && (
        <EventForm
          // A fresh form per slot, so fields never carry over from the previous one.
          key={draft.start}
          id={formId}
          initial={draft}
          allDay={draft.allDay}
          calendars={offered}
          isNew
          kind="study"
          overlaps={overlaps}
          error={error}
          reminders={reminders}
          onTimeOff={
            onTimeOff &&
            ((away) => {
              close()
              onTimeOff(away)
            })
          }
          onSubmit={({ reminder, rrule, ...values }) =>
            void run(
              {
                type: 'event.add',
                event: {
                  ...values,
                  ...(rrule ? { rrule } : {}),
                  ...(reminder === undefined || reminder === 'usual' ? {} : { reminder }),
                },
                // One change, so one press of Undo takes back the day and what it moved together.
                ...(busyDay ? dayOff.follow : {}),
              },
              'close',
            )
          }
          onProblem={setError}
          onValues={(values) => {
            setTyped(values)
            onDraftChange?.(values)
          }}
          ask={busyDay && <DayOffAsk ask={dayOff} plan={plan} after={busyDay} />}
        />
      )}
      {event && editing && (
        <EventForm
          key={event.uid}
          id={formId}
          expanded={big}
          // A repeat is edited as the one that was opened: which repeats the change is for is asked on Save.
          initial={event.rrule && day ? { ...event, ...repeatOn(event, day) } : { ...event }}
          calendars={offered}
          allDay={event.allDay}
          rrule={event.rrule}
          repeatable={event.rrule ? !event.away : canRepeat(event)}
          // A repeat is a habit, never a course session or time away to turn into one.
          kind={isKindChoice(event.kind) && !event.rrule ? event.kind : undefined}
          overlaps={event.availability === 'free' ? undefined : overlaps}
          error={error}
          reminder={event.reminder}
          reminders={reminders}
          onSubmit={({ availability: _unchanged, allDay: _kept, ...patch }) => {
            if (event.rrule && day) void saveRepeat(event, day, patch)
            else void run({ type: 'event.patch', uid: event.uid, patch })
          }}
          onProblem={setError}
        />
      )}
      {event && !editing && (
        <>
          {group && (
            <div className="mt-2.5 grid gap-2" style={calendarColor(calendar?.color)}>
              <SittingBar bar={groupBar(group)} current={event.uid} size="bar" label={sittingLabel(group)} />
              <div className="flex flex-wrap items-center gap-x-3 text-[0.78125rem] text-muted">
                <PartMark
                  index={group.sittings.findIndex((e) => e.uid === event.uid) + 1}
                  count={group.sittings.length}
                />
                {sittingLabel(group)}
              </div>
              <p id="sitting-list" className="text-[0.78125rem] font-semibold">
                {m.sitting_list()}
              </p>
              <ul aria-labelledby="sitting-list" className="grid gap-0.5 text-[0.8125rem]">
                {group.sittings.map((s) => {
                  const at = parseLocal(s.start)
                  const text = `${fmtDay(at)} ${hm(at)}`
                  const state = s.skipped
                    ? m.skipped_mark()
                    : s.done
                      ? m.sitting_row_done({ minutes: s.actual ?? plannedOf(s) })
                      : m.sitting_row_booked()
                  return (
                    <li key={s.uid}>
                      {s.uid === event.uid || !onOpen ? (
                        <span className={`flex gap-2 px-1.5 py-0.5 ${s.uid === event.uid ? 'font-semibold' : ''}`}>
                          {text} <span className="text-muted">{state}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="flex w-full gap-2 rounded-md px-1.5 py-0.5 text-left hover:bg-surface-2"
                          onClick={() => onOpen(s.uid)}
                        >
                          {text} <span className="text-muted">{state}</span>
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
          {ownOverlaps.length > 0 && (
            <div className="mt-2.5">
              <OverlapNote overlaps={ownOverlaps} />
            </div>
          )}
          {canEdit && isRoutine(event) && (
            <div className="mt-3">
              <RoutineCounts
                checked={event.counts === true}
                disabled={busy}
                onChange={(counts) => void run({ type: 'event.patch', uid: event.uid, patch: { counts } })}
              />
            </div>
          )}
          {canEdit && switches && (
            <div className="mt-3">
              <AwaySwitchFields
                value={switches}
                disabled={busy}
                onChange={(patch) => void run({ type: 'event.patch', uid: event.uid, patch })}
              />
            </div>
          )}
          {isSession(event) && (
            <div className={`mt-3.5 empty:hidden ${big ? 'max-w-[75ch]' : ''}`}>
              <SessionBrief key={event.uid} event={event} density="card" onDecide={canEdit ? onChange : undefined} />
            </div>
          )}
          {event.description &&
            (briefShown ? (
              <details className="group mt-2.5 text-[0.8125rem] text-muted">
                <summary className="w-fit cursor-pointer rounded-md py-1 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                  {m.field_description()}
                </summary>
                <div
                  data-description
                  className={`mt-1.5 rounded-[10px] bg-surface-2 px-3.5 py-3 text-ink ${big ? 'max-w-[75ch] text-[0.96875rem]/[1.6]' : 'text-[0.875rem]/[1.55]'}`}
                >
                  <MarkdownText text={event.description} />
                </div>
              </details>
            ) : (
              <div
                data-description
                className={`mt-3.5 rounded-[10px] bg-surface-2 px-3.5 py-3 ${big ? 'max-w-[75ch] text-[0.96875rem]/[1.6]' : 'text-[0.875rem]/[1.55]'}`}
              >
                <MarkdownText text={event.description} />
              </div>
            ))}
          {renderNotes?.({ expanded: big })}
          {canEdit && (
            <EventNudge
              event={event}
              day={day}
              disabled={busy}
              onMove={(patch, landed) => void moveAndTell(event.uid, patch, landed)}
            />
          )}
          {canEdit && (!event.rrule || (!event.allDay && day !== null)) && (
            <EventMoveTo
              key={event.uid}
              event={event}
              day={day}
              disabled={busy}
              onMove={(patch, landed) => void moveAndTell(event.uid, patch, landed)}
            />
          )}
          {canEdit && trail && !event.done && !event.rrule && (
            <EventTrail
              key={`trail-${event.uid}`}
              event={event}
              stops={trail.stops}
              moves={trail.moves}
              disabled={busy}
              onMove={(patch, landed) => void moveAndTell(event.uid, patch, landed)}
            />
          )}
          {canEdit && event.done && isSession(event) && (
            <>
              <SpentTime
                event={event}
                spent={event.actual}
                disabled={busy}
                onLog={(actual) => void run({ type: 'event.patch', uid: event.uid, patch: { actual } })}
              />
              <label className="mt-2.5 flex items-center gap-2 text-[0.8125rem]">
                <input
                  type="checkbox"
                  checked={Boolean(event.unfinished)}
                  disabled={busy}
                  onChange={(e) =>
                    void run({ type: 'event.patch', uid: event.uid, patch: { unfinished: e.target.checked } })
                  }
                />
                {m.unfinished_label()}
              </label>
              {/* The group, not the sitting: the first sitting keeps its mark after a later one finished the session. */}
              {found?.state === 'open' && !found.next && (
                <Button
                  className="mt-2 px-2.5 py-1 text-[0.8125rem]"
                  disabled={busy}
                  onClick={() => void bookTheRest(found)}
                >
                  {m.sitting_book_rest()}
                </Button>
              )}
              {found?.state === 'open' && found.next && (
                <p className="mt-2 text-[0.8125rem] text-muted">{nextAt(parseLocal(found.next.start))}</p>
              )}
            </>
          )}
          {canEdit && asking && (
            <>
              <SpentTime
                event={event}
                spent={undefined}
                asking
                disabled={busy}
                onLog={(actual) => void run({ type: 'event.patch', uid: event.uid, patch: { done: true, actual } })}
              />
              <div className="mt-2.5 flex flex-wrap gap-2">
                <Button
                  className="px-2.5 py-1 text-[0.8125rem]"
                  disabled={busy}
                  onClick={() => void run({ type: 'event.patch', uid: event.uid, patch: { done: true } })}
                >
                  {m.spent_done_without()}
                </Button>
                <Button className="px-2.5 py-1 text-[0.8125rem]" disabled={busy} onClick={() => setFinishing(null)}>
                  {m.cancel()}
                </Button>
              </div>
            </>
          )}
          {offer && (
            <div className="mt-3 grid gap-1.5 text-[0.84375rem]" role="status">
              {offer.sooner && (
                <p className="flex flex-wrap items-center gap-2">
                  {m.free_slot_sooner({
                    when: whenOf(offer.sooner),
                    hours: fmtHours(offer.sooner.weekHours),
                    budget: fmtHours(plan.meta.weeklyBudgetHours),
                  })}
                  {moveTo(offer.sooner)}
                </p>
              )}
              {offer.inside ? (
                <p className="flex flex-wrap items-center gap-2">
                  {offer.sooner
                    ? m.free_slot_inside({ when: whenOf(offer.inside) })
                    : m.free_slot_offer({ when: whenOf(offer.inside) })}
                  {moveTo(offer.inside)}
                </p>
              ) : (
                <p>{longer ? m.free_slot_longer({ hours: fmtHours(longer) }) : m.free_slot_none()}</p>
              )}
            </div>
          )}
          {error && (
            <p className="mt-2 text-[0.8125rem] text-today-ink" role="alert">
              {error}
            </p>
          )}
        </>
      )}
      {event && day && (
        <RepeatScopeDialog
          what={scoping ? (pending?.what ?? null) : null}
          day={day}
          // A new rule cannot belong to one repeat alone.
          scopes={pending?.what === 'change' && pending.values.rrule ? ['following', 'all'] : undefined}
          onPick={pickScope}
          onClose={() => setScoping(false)}
        />
      )}
    </Modal>
  )
}
