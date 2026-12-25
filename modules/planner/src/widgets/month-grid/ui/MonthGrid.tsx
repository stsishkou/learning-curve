import { dowShort, fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  countsToBudget,
  DAY,
  daysOf,
  doneWithoutTime,
  durationHours,
  groupKey,
  hm,
  isSession,
  isTimeAway,
  outcomeOf,
  splitCounter,
  startOfDay,
  startOfMonth,
  ymd,
  type GroupShift,
  type Occurrence,
  type Outcome,
  type Plan,
  type PlanEvent,
  type SessionGroup,
} from '@lc/plan-domain'
import { calendarColor, Dot, Link2 } from '@lc/ui'
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react'

import { chainsOf, type Chain, eventKey, linkedGroups, listen, useEdgeTurn, type Heard } from '../../../shared/lib'
import {
  AWAY_OFF,
  awayStyle,
  DayMarks,
  DoneMark,
  MissedMark,
  WaitingMark,
  otherStyle,
  otherTitle,
  PickedMark,
  useAwayDays,
  type OtherLayer,
} from '../../../shared/ui'
import { MonthThread, type ThreadPart } from './MonthThread'

const SHOWN = 3
// On a phone the day is too narrow for a chip: one dot per event in its course's colour, and the count past these.
const DOTS = 6
/** How long the pointer rests on a chip before its thread is drawn, ms */
const POINT_AFTER = 120
/** How far towards the top or the bottom, in px, a chip is pulled before resting inside the edge turns the month */
const TURN_PULL = 24
const TURN_ZONE = 32
/** Pointer travel in px before a press counts as a drag instead of a click */
const DRAG_THRESHOLD = 5
const CHIP = 'flex w-full min-w-0 items-center gap-1.5 rounded-md px-1 py-px text-left text-[0.75rem]/[1.5] select-none'
// A day narrower than 10 rem drops the time before the title. The counter is a number and is never cut: in a day
// narrower than 8 rem a chip with one sets its title on a line of its own, two lines at most, under the mark and the counter.
const TIME = 'flex-none text-muted tabular-nums sr-only @min-[10rem]:not-sr-only'
const TITLE = 'relative min-w-0 truncate'
const TITLE_STACKED = `${TITLE} @max-[8rem]:order-last @max-[8rem]:basis-full @max-[8rem]:line-clamp-2 @max-[8rem]:whitespace-normal`
const STACKS = '@max-[8rem]:flex-wrap'
const stacksOf = (o: Occurrence) => (isSession(o) && splitCounter(o.title).counter !== null ? STACKS : '')
const RISE = 'lc-rise'
// While the thread of a session spread over sittings is drawn: its other sittings and every other event.
const SISTER = 'ring-2 ring-(--c)'
const FADED = 'opacity-35'
const PICKED = 'relative outline-2 outline-offset-1 outline-ink'
const NO_PICKED: readonly Occurrence[] = []

interface Press {
  o: Occurrence
  /** The month was turned under this drag */
  turned: boolean
  /** A day in the middle of the month it was picked up in, to go back to */
  home: number
  /** Where the pointer was last */
  at: { clientX: number; clientY: number }
  x: number
  y: number
  moved: boolean
  /** Where in the chip it was grabbed, px from its top left corner, and how wide it is */
  grab: { x: number; y: number }
  width: number
  /** The picks that move with it, when it is one of several */
  group: readonly Occurrence[] | null
}

interface Drag {
  key: string
  /** The event itself: after a turn it is not among the events of the month on screen */
  o: Occurrence
  /** The day under the pointer */
  target: number
  /** Every event that moves with it, the held one among them */
  members: readonly Occurrence[]
  /** The top left corner of the carried chip, px from the grid's */
  at: { x: number; y: number }
  width: number
}

interface Props {
  plan: Plan
  /** First day of the month on screen */
  monthStart: number
  /** Monday the grid begins with, and how many weeks it has */
  gridStart: number
  weeks: number
  /** The occurrences inside the grid, with the hidden calendars already left out */
  items: Occurrence[]
  /** Minsk wall-clock ms; null before the clock is known, as on the server */
  now: number | null
  /** Called with the event that was clicked: the page opens its dialog */
  onSelect: (e: PlanEvent) => void
  /** Opens the week view on that day */
  onPickDay: (day: number) => void
  /** Present when the plan can be edited: called with the new slot (wall-clock ms) of an event dropped on a day */
  onMove?: ((o: Occurrence, slot: { s: number; e: number }) => void) | undefined
  /**
   * Present when a dragged event may leave the month on screen: called with a day of the month to show, the next
   * or the previous one while the event is held at the bottom or the top, and its own when the drag is given up.
   */
  onTurn?: ((day: number) => void) | undefined
  /** Draw the thread of a chain for a focused or pointed-at event; on unless it is false */
  threads?: boolean | undefined
  /** Present where days can be set apart: called with the day whose mark was pressed, `YYYY-MM-DD` */
  onDayOff?: ((day: string) => void) | undefined
  /** The events picked to move together, as the page resolved them */
  picked?: readonly Occurrence[] | undefined
  /** Present, with `onMove`, where events can be picked: a click with Ctrl, Meta or Shift, Shift+Enter or Shift+Space */
  onPick?: ((events: Occurrence[], how: 'toggle' | 'add') => void) | undefined
  /** Called when an event outside the picks is dragged: the page lets go of the picks */
  onClearPicks?: (() => void) | undefined
  /** Present where the picks move together: a drag of a pick, one pick included, calls this with the days, not `onMove` */
  onMoveGroup?: ((shift: GroupShift) => void) | undefined
  /**
   * The account calendars shown beside the plan: each day lists their events after the plan's, with a ring in their
   * calendar's colour, counted in "more" when they do not fit; a click opens the read-only card
   */
  others?: OtherLayer | undefined
}

/** The hatch of a day without study, as the week grid draws it */

/** A month at a glance: every day with its first events; the day number opens that week. */
export function MonthGrid({
  plan,
  monthStart,
  gridStart,
  weeks,
  items,
  now,
  onSelect,
  onPickDay,
  onMove,
  onTurn,
  threads = true,
  onDayOff,
  picked = NO_PICKED,
  onPick,
  onClearPicks,
  onMoveGroup,
  others,
}: Props) {
  const turn = useEdgeTurn()
  const [drag, setDrag] = useState<Drag | null>(null)
  const groups = useMemo(() => linkedGroups(plan), [plan])
  const chains = useMemo(() => (threads ? chainsOf(plan) : new Map<string, Chain>()), [plan, threads])
  const [pointed, setPointed] = useState<string | null>(null)
  // As in the week: a pointer that only crosses a chip must not fade the month and light it again.
  const pointing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const point = (key: string | null) => {
    clearTimeout(pointing.current)
    if (key === null) setPointed(null)
    else pointing.current = setTimeout(() => setPointed(key), POINT_AFTER)
  }
  useEffect(() => () => clearTimeout(pointing.current), [])
  const [focused, setFocused] = useState<string | null>(null)
  const pick = onMove ? onPick : undefined
  const pickedKeys = useMemo(() => new Set(picked.map(eventKey)), [picked])
  // The Space that toggled a pick must not click the chip when it is let go.
  const spaceHeld = useRef(false)
  const press = useRef<Press | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  // The click that follows a drag must not open the event dialog.
  const suppressClick = useRef(false)

  // The window's listeners are the same functions from press to drop, and call what the last render made.
  const shownMonth = useRef(monthStart)
  const live = useRef({ pointerMove, pointerUp, release, giveUp })
  useLayoutEffect(() => {
    shownMonth.current = monthStart
    live.current = { pointerMove, pointerUp, release, giveUp }
  })
  const [heard] = useState<Heard>(() => ({
    move: (e) => live.current.pointerMove(e),
    up: () => live.current.pointerUp(),
    cancel: () => live.current.release(),
    key: (e) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      live.current.giveUp()
    },
  }))
  const hear = (on: boolean) => listen(heard, on)
  useEffect(() => () => listen(heard, false), [heard])
  // Other days are under the pointer once the month has turned: the chip lands on the one it is held over now.
  useEffect(() => {
    const p = press.current
    if (p?.moved) live.current.pointerMove(p.at)
  }, [monthStart])

  function pointerMove(e: { clientX: number; clientY: number }) {
    const p = press.current
    if (!p) return
    if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < DRAG_THRESHOLD) return
    // The chip lands elsewhere with a new key and gets no pointerleave: its hover would come back with it.
    if (!p.moved) {
      point(null)
      if (picked.length > 0 && !pickedKeys.has(eventKey(p.o))) onClearPicks?.()
    }
    p.moved = true
    p.at = { clientX: e.clientX, clientY: e.clientY }
    const { o } = p
    const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-month-day]')
    const origin = grid.current?.getBoundingClientRect() ?? { left: 0, top: 0 }
    const at = { x: e.clientX - origin.left - p.grab.x, y: e.clientY - origin.top - p.grab.y }
    // Past the weeks, where the month turns, there is no day under the pointer: the last one stays.
    setDrag((prev) => ({
      key: eventKey(o),
      o,
      target: cell ? Number(cell.dataset.monthDay) : (prev?.target ?? startOfDay(o.s)),
      members: p.group ?? [o],
      at,
      width: p.width,
    }))
    const cells = [...(grid.current?.querySelectorAll('[data-month-day]') ?? [])]
    const view = box.current?.getBoundingClientRect()
    const from = cells.at(0)?.getBoundingClientRect().top
    const to = cells.at(-1)?.getBoundingClientRect().bottom
    if (!onTurn || !view || from === undefined || to === undefined) return
    // A chip of the first or the last week is inside the zone as it is picked up: only a pull towards the edge,
    // or a pointer past it, counts as held there.
    const dy = e.clientY - p.y
    const top = Math.max(from, view.top) - (dy <= -TURN_PULL ? 0 : TURN_ZONE)
    const bottom = Math.min(to, view.bottom) + (dy >= TURN_PULL ? 0 : TURN_ZONE)
    turn.track(e.clientY, top, bottom, (direction) => {
      p.turned = true
      // The middle of the month: a day every view of that month holds.
      onTurn(startOfMonth(shownMonth.current, direction) + 14 * DAY)
    })
  }

  function release() {
    press.current = null
    turn.stop()
    hear(false)
    setDrag(null)
  }

  function pointerUp() {
    const p = press.current
    const target = drag?.target
    release()
    if (!p?.moved) return
    suppressClick.current = true
    window.setTimeout(() => (suppressClick.current = false), 50)
    const { o } = p
    const shift = (target ?? startOfDay(o.s)) - startOfDay(o.s)
    if (!shift) return
    if (p.group) onMoveGroup?.({ days: Math.round(shift / DAY), time: 0 })
    else onMove?.(o, { s: o.s + shift, e: o.e + shift })
  }

  /** Escape gives the drag up: the event stays where it was, and its month is shown again. */
  function giveUp() {
    const p = press.current
    if (!p) return
    release()
    // The chip may still get the click of this press.
    suppressClick.current = p.moved
    window.setTimeout(() => (suppressClick.current = false), 50)
    if (p.turned) onTurn?.(p.home)
  }

  const today = now === null ? null : startOfDay(now)
  const month = new Date(monthStart).getUTCMonth()
  const colorOf = (id: string) => plan.calendars.find((c) => c.id === id)?.color ?? '#888'
  const byDay = new Map<number, Occurrence[]>()
  // A day set apart is named in its cell and tinted by the layer, not drawn again as a chip.
  for (const o of items.filter((item) => item.away === undefined)) {
    for (const day of daysOf(o)) byDay.set(day, [...(byDay.get(day) ?? []), o])
  }
  const days = Array.from({ length: weeks * 7 }, (_, i) => gridStart + i * DAY)
  const away = useAwayDays(plan, ymd(gridStart), ymd(gridStart + (weeks * 7 - 1) * DAY))

  // While chips are dragged, the day each lands on shows where it would.
  const shift = drag ? drag.target - startOfDay(drag.o.s) : 0
  const landings = shift && drag ? drag.members.map((o) => ({ ...o, s: o.s + shift, e: o.e + shift })) : []
  const dragKeys = new Set(drag?.members.map(eventKey))
  function rowsOf(day: number, list: Occurrence[]): { o: Occurrence; preview: boolean }[] {
    const rows = list.map((o) => ({ o, preview: false }))
    const here = landings.filter((l) => startOfDay(l.s) === day).toSorted((a, b) => a.s - b.s)
    if (here.length === 0) return rows.slice(0, SHOWN)
    const merged = rows.slice()
    for (const l of here) {
      const at = merged.findIndex((r) => !r.preview && r.o.s > l.s)
      merged.splice(at === -1 ? merged.length : at, 0, { o: l, preview: true })
    }
    // A preview is always seen: the events that fit around them are the first ones.
    let room = Math.max(SHOWN - here.length, 0)
    return merged.filter((r) => r.preview || room-- > 0)
  }
  const shownOf = (day: number, list: Occurrence[]) => rowsOf(day, list).filter((row) => !row.preview).length
  // The other calendars' events come after the plan's, in the rows the plan's leave.
  const othersAll = (day: number) => others?.events.filter((o) => o.s < day + DAY && o.e > day) ?? []
  const othersOf = (day: number) =>
    othersAll(day).slice(0, Math.max(0, SHOWN - rowsOf(day, byDay.get(day) ?? []).length))

  const threadAt = drag ? undefined : [pointed, focused].flatMap((k) => items.filter((o) => eventKey(o) === k)).at(0)
  // A session of one sitting that is no part of a topic has nothing to join: the month is not faded for it.
  const thread = threadAt ? chains.get(threadAt.uid) : undefined
  const placeIn = (o: Occurrence) => (thread ? thread.events.findIndex((e) => e.uid === o.uid) : -1)
  const threadState = (o: Occurrence): 'sister' | 'faded' | undefined => {
    if (!thread || !threadAt) return undefined
    if (placeIn(o) >= 0) return eventKey(o) === eventKey(threadAt) ? undefined : 'sister'
    // Around a topic the rest of its course keeps its strength: the thread shows where in the course the topic is.
    return thread.kind === 'topic' && o.calendar === thread.calendar ? undefined : 'faded'
  }
  const parts: ThreadPart[] = items
    .toSorted((a, b) => a.s - b.s)
    .flatMap((o) => {
      const mark = thread?.marks.get(o.uid)
      return mark ? [{ key: eventKey(o), ...mark }] : []
    })

  return (
    <div ref={box} className="overflow-auto rounded-2xl lg:max-h-full">
      <div ref={grid} className="relative grid grid-cols-[repeat(7,minmax(0,1fr))]" style={awayStyle(plan)}>
        {days.slice(0, 7).map((d) => (
          <div
            key={d}
            className="sticky top-0 z-1 border-b border-line bg-surface px-2 py-2 text-[0.78125rem] text-muted"
          >
            {dowShort(d)}
          </div>
        ))}
        {days.map((d) => {
          const list = byDay.get(d) ?? []
          const outside = new Date(d).getUTCMonth() !== month
          const off = away.blocks(ymd(d))
          const study = list.reduce(
            (sum, o) => (startOfDay(o.s) === d && countsToBudget(o) ? sum + durationHours(o) : sum),
            0,
          )
          const weekend = new Date(d).getUTCDay() % 6 === 0
          return (
            <div
              key={d}
              data-month-day={d}
              data-away={off ? '' : undefined}
              className={`@container min-h-[104px] min-w-0 overflow-hidden border-r border-b border-line-soft p-1.5 nth-[7n]:border-r-0 max-md:min-h-[5.5rem] max-md:p-1 ${outside ? 'bg-surface-2/60' : off ? AWAY_OFF : weekend ? 'bg-[color-mix(in_srgb,var(--muted)_5%,transparent)]' : ''} ${today !== null && d < today ? 'text-muted' : ''} ${drag?.target === d ? 'bg-[color-mix(in_srgb,var(--focus)_12%,var(--surface))] shadow-[inset_0_0_0_2px_var(--focus)]' : ''}`}
            >
              <div className="mb-1 flex items-center justify-between">
                <button
                  type="button"
                  className={`hit grid size-7 place-items-center rounded-full text-[0.8125rem] font-semibold tabular-nums hover:bg-surface-2 ${
                    d === today ? 'bg-ink text-surface hover:bg-ink' : outside ? 'text-muted' : ''
                  }`}
                  aria-current={d === today ? 'date' : undefined}
                  aria-label={m.open_week_of({ date: fmtDay(d) })}
                  onClick={() => onPickDay(d)}
                >
                  {new Date(d).getUTCDate()}
                </button>
                {study > 0 && (
                  <small
                    className="pr-0.5 text-[0.75rem] text-muted tabular-nums max-md:hidden"
                    data-tip={m.study_that_day()}
                  >
                    {fmtHours(study)}
                  </small>
                )}
              </div>
              <DayMarks plan={plan} day={ymd(d)} onOpen={onDayOff} className="mb-1" />
              <button
                type="button"
                tabIndex={-1}
                aria-hidden
                data-month-dots
                className="hit flex min-h-6 w-full flex-wrap content-start items-center gap-1 rounded p-0.5 text-left text-[0.75rem] text-muted md:hidden"
                onClick={() => onPickDay(d)}
              >
                {list.slice(0, DOTS).map((o) => (
                  <span key={eventKey(o)} style={calendarColor(colorOf(o.calendar))} className="contents">
                    <Dot className="size-2" />
                  </span>
                ))}
                {othersAll(d)
                  .slice(0, Math.max(0, DOTS - list.length))
                  .map((o) => (
                    <i
                      key={`${o.calendar}-${o.s}-${o.title}`}
                      style={otherStyle(others?.colorOf(o.calendar) ?? '')}
                      className="size-2 flex-none rounded-full border-2 border-(--other)"
                    />
                  ))}
                {list.length + othersAll(d).length > DOTS && <span>+{list.length + othersAll(d).length - DOTS}</span>}
              </button>
              <div className="grid gap-0.5 max-md:hidden">
                {rowsOf(d, list).map(({ o, preview }) => {
                  const group = groups.get(groupKey(o))
                  if (preview)
                    return (
                      <div
                        key={`preview-${eventKey(o)}`}
                        data-preview
                        aria-hidden
                        className={`${CHIP} ${stacksOf(o)} ${RISE} pointer-events-none bg-surface-2 ring-1 ring-(--c)`}
                        style={calendarColor(colorOf(o.calendar))}
                      >
                        <ChipBody o={o} group={group} />
                      </div>
                    )
                  const state = threadState(o)
                  const outcome = outcomeOf(o, now, plan.meta.studyTime)
                  const joins = chains.has(o.uid)
                  const isPicked = pickedKeys.has(eventKey(o))
                  return (
                    <button
                      key={eventKey(o)}
                      data-key={eventKey(o)}
                      data-thread={state}
                      {...(isPicked && { 'data-picked': '', 'aria-description': m.event_selected() })}
                      type="button"
                      className={`${CHIP} hit ${stacksOf(o)} ${RISE} hover:bg-surface-2 motion-safe:transition-opacity ${outcome === 'done' || outcome === 'skipped' || isTimeAway(o) ? 'text-muted' : outcome === 'missed' ? 'text-ink' : ''} ${onMove ? 'cursor-grab' : ''} ${dragKeys.has(eventKey(o)) ? 'cursor-grabbing opacity-50' : state === 'sister' ? SISTER : state === 'faded' ? FADED : ''} ${isPicked ? PICKED : ''}`}
                      style={calendarColor(colorOf(o.calendar))}
                      onPointerDown={(e) => {
                        // Only the chip on the event's first day carries it: the others open it.
                        if (!onMove || e.button !== 0 || e.pointerType === 'touch' || startOfDay(o.s) !== d) return
                        if (pick && (e.metaKey || e.ctrlKey || e.shiftKey)) return
                        e.currentTarget.setPointerCapture(e.pointerId)
                        const rect = e.currentTarget.getBoundingClientRect()
                        hear(true)
                        press.current = {
                          o,
                          turned: false,
                          home: monthStart + 14 * DAY,
                          at: { clientX: e.clientX, clientY: e.clientY },
                          x: e.clientX,
                          y: e.clientY,
                          moved: false,
                          grab: { x: e.clientX - rect.left, y: e.clientY - rect.top },
                          width: rect.width,
                          group: onMoveGroup && isPicked ? picked : null,
                        }
                      }}
                      onKeyDown={(e: KeyboardEvent<HTMLElement>) => {
                        if (!pick || !e.shiftKey || e.altKey || (e.key !== 'Enter' && e.key !== ' ')) return
                        // The button would click on Enter now and on Space when it is let go.
                        e.preventDefault()
                        // A key held down toggles once.
                        if (e.repeat) return
                        spaceHeld.current = e.key === ' '
                        pick([o], 'toggle')
                      }}
                      onKeyUp={(e: KeyboardEvent<HTMLElement>) => {
                        if (e.key === ' ' && spaceHeld.current) {
                          spaceHeld.current = false
                          e.preventDefault()
                        }
                      }}
                      onBlur={() => {
                        // The Space let go elsewhere never comes here: it must not swallow the next one.
                        spaceHeld.current = false
                        setFocused(null)
                      }}
                      onClick={(e: MouseEvent<HTMLElement>) => {
                        if (suppressClick.current) suppressClick.current = false
                        else if (pick && (e.metaKey || e.ctrlKey || e.shiftKey)) pick([o], 'toggle')
                        else onSelect(o)
                      }}
                      // Only an event of a chain has a thread: a finger's touch would flash it while scrolling.
                      {...(joins && {
                        onPointerEnter: (e: PointerEvent<HTMLElement>) => {
                          if (e.pointerType !== 'touch') point(eventKey(o))
                        },
                        onPointerLeave: () => point(null),
                        // A click focuses the chip too, and a closing dialog gives the focus back: only keyboard focus counts.
                        onFocus: (e: FocusEvent<HTMLElement>) => {
                          if (e.currentTarget.matches(':focus-visible')) setFocused(eventKey(o))
                        },
                      })}
                    >
                      {isPicked && <PickedMark />}
                      <ChipBody
                        o={o}
                        group={group}
                        outcome={outcome}
                        continued={startOfDay(o.s) !== d}
                        picked={isPicked}
                      />
                    </button>
                  )
                })}
                {othersOf(d).map((o) => (
                  <button
                    key={`${o.calendar}-${o.s}-${o.title}`}
                    type="button"
                    data-other={o.calendar}
                    className={`${CHIP} hit hover:bg-surface-2 ${o.free ? 'text-muted' : ''}`}
                    style={otherStyle(others?.colorOf(o.calendar) ?? '')}
                    onClick={() => others?.onOpen(o)}
                  >
                    <i
                      aria-hidden
                      className={`size-2 flex-none rounded-full border-2 border-(--other) ${o.free ? 'border-dashed' : ''}`}
                    />
                    <span className={TITLE}>
                      {!o.allDay && <span className={TIME}>{hm(o.s)} </span>}
                      {otherTitle(o, m.others_untitled())}
                      <span className="sr-only">, {others?.nameOf(o.calendar)}</span>
                    </span>
                  </button>
                ))}
                {list.length + othersAll(d).length > shownOf(d, list) + othersOf(d).length && (
                  <button
                    type="button"
                    className="hit px-1 text-left text-[0.75rem] text-muted hover:text-ink"
                    onClick={() => onPickDay(d)}
                  >
                    {m.and_more({ count: list.length + othersAll(d).length - shownOf(d, list) - othersOf(d).length })}
                  </button>
                )}
              </div>
            </div>
          )
        })}
        {thread && <MonthThread grid={grid} parts={parts} color={colorOf(thread.calendar)} />}
        {turn.waiting !== 0 && (
          <>
            <div
              aria-hidden
              data-turn={turn.waiting < 0 ? 'back' : 'forward'}
              className={`pointer-events-none absolute inset-x-0 z-10 h-8 bg-focus motion-safe:animate-[lc-turn_500ms_linear_both] motion-reduce:opacity-40 ${turn.waiting < 0 ? 'top-9' : 'bottom-0 rounded-b-2xl'}`}
            />
            <span role="status" className="sr-only">
              {turn.waiting < 0 ? m.turn_soon_back() : m.turn_soon_forward()}
            </span>
          </>
        )}
        {drag && (
          <div
            data-carried
            aria-hidden
            className={`${CHIP} ${stacksOf(drag.o)} pointer-events-none absolute z-20 bg-surface shadow-[0_8px_20px_rgb(10_16_30/0.2)] ring-2 ring-focus`}
            style={{
              ...calendarColor(colorOf(drag.o.calendar)),
              left: drag.at.x,
              top: drag.at.y,
              width: drag.width,
            }}
          >
            <ChipBody
              o={drag.o}
              group={groups.get(groupKey(drag.o))}
              outcome={outcomeOf(drag.o, now, plan.meta.studyTime)}
            />
          </div>
        )}
      </div>
    </div>
  )
}

function ChipBody({
  o,
  group,
  outcome = 'ahead',
  continued = false,
  picked = false,
}: {
  o: Occurrence
  group: SessionGroup | undefined
  /** On a later day of an event that began before it: the time belongs to the first day */
  continued?: boolean
  /** What became of it by now; a preview or a dragged chip shows none */
  outcome?: Outcome | undefined
  /** The ✓ sits in the corner: the title makes room for it */
  picked?: boolean
}) {
  // Parts of one topic differ only in their counter: it is kept whole, and the topic is what gets cut.
  const { topic, counter } = isSession(o) ? splitCounter(o.title) : { topic: o.title, counter: null }
  return (
    <>
      {outcome === 'skipped' ? (
        <>
          <i
            aria-hidden
            className={`size-[7px] flex-none rounded-full border-[1.5px] border-cal ${picked ? 'ml-3.5' : ''}`}
          />
          <span className="sr-only">{m.skipped_mark()}</span>
        </>
      ) : (
        <Dot className={`size-[7px] ${picked ? 'ml-3.5' : ''}`} />
      )}
      {outcome === 'done' && <DoneMark unlogged={doneWithoutTime(o)} className="flex-none text-[0.75rem]" />}
      {outcome === 'missed' && <MissedMark compact className="flex-none text-[0.75rem]" />}
      {outcome === 'waiting' && <WaitingMark compact />}
      {!o.allDay && !continued && <span className={TIME}>{hm(o.s)}</span>}
      {/* Positioned, so the hidden counter is clipped with the title: left to the grid, it sits where the uncut title
          would end and widens the scroll area. */}
      <span className={counter ? TITLE_STACKED : TITLE}>
        {topic}
        {counter && <span className="sr-only"> {counter}</span>}
      </span>
      {counter && (
        <span aria-hidden data-part className="flex-none text-[0.75rem] text-muted tabular-nums @max-[8rem]:ml-auto">
          {counter.slice(1, -1)}
        </span>
      )}
      {group && (
        <Link2
          role="img"
          aria-label={m.sitting_part({
            index: group.sittings.findIndex((sitting) => sitting.uid === o.uid) + 1,
            count: group.sittings.length,
          })}
          size={11}
          className="flex-none text-muted"
        />
      )}
    </>
  )
}
