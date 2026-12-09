import { dowShort, fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  countsToBudget,
  DAY,
  daysOf,
  durationHours,
  groupKey,
  hm,
  isSession,
  splitCounter,
  startOfDay,
  startOfMonth,
  ymd,
  type Occurrence,
  type Plan,
  type PlanEvent,
  type SessionGroup,
} from '@lc/plan-domain'
import { calendarColor, Dot, Link2 } from '@lc/ui'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FocusEvent, type PointerEvent } from 'react'

import { chainsOf, type Chain, eventKey, linkedGroups, listen, useEdgeTurn, type Heard } from '../../../shared/lib'
import { AWAY_OFF, awayStyle, DayMarks, useAwayDays } from '../../../shared/ui'
import { MonthThread, type ThreadPart } from './MonthThread'

const SHOWN = 3
/** How long the pointer rests on a chip before its thread is drawn, ms */
const POINT_AFTER = 120
/** How far towards the top or the bottom, in px, a chip is pulled before resting inside the edge turns the month */
const TURN_PULL = 24
const TURN_ZONE = 32
/** Pointer travel in px before a press counts as a drag instead of a click */
const DRAG_THRESHOLD = 5
const CHIP = 'flex w-full min-w-0 items-center gap-1.5 rounded-md px-1 py-px text-left text-[11.5px]/[1.5] select-none'
// A chip that lands in a day, after a drop or as the preview of one, rises into it as the week's cards do.
const RISE = 'motion-safe:animate-[lc-rise_180ms_ease-out]'
// While the thread of a session spread over sittings is drawn: its other sittings and every other event.
const SISTER = 'ring-2 ring-(--c)'
const FADED = 'opacity-35'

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
}

interface Drag {
  key: string
  /** The event itself: after a turn it is not among the events of the month on screen */
  o: Occurrence
  /** The day under the pointer */
  target: number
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
    if (!p.moved) point(null)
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
    if (shift) onMove?.(o, { s: o.s + shift, e: o.e + shift })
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

  // While a chip is dragged, the day under the pointer shows it where it would land.
  const dragged = drag?.o
  const shift = drag ? drag.target - startOfDay(drag.o.s) : 0
  const landing = dragged && shift ? { ...dragged, s: dragged.s + shift, e: dragged.e + shift } : null
  function rowsOf(day: number, list: Occurrence[]): { o: Occurrence; preview: boolean }[] {
    const rows = list.map((o) => ({ o, preview: false }))
    if (!landing || drag?.target !== day) return rows.slice(0, SHOWN)
    const at = list.findIndex((o) => o.s > landing.s)
    const index = Math.min(at === -1 ? list.length : at, SHOWN - 1)
    return [...rows.slice(0, index), { o: landing, preview: true }, ...rows.slice(index)].slice(0, SHOWN)
  }
  const shownOf = (day: number, list: Occurrence[]) => rowsOf(day, list).filter((row) => !row.preview).length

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
      <div
        ref={grid}
        className="relative grid min-w-[640px] grid-cols-[repeat(7,minmax(0,1fr))]"
        style={awayStyle(plan)}
      >
        {days.slice(0, 7).map((d) => (
          <div key={d} className="sticky top-0 z-1 border-b border-line bg-surface px-2 py-2 text-[12.5px] text-muted">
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
              className={`min-h-[104px] min-w-0 overflow-hidden border-r border-b border-line-soft p-1.5 nth-[7n]:border-r-0 ${outside ? 'bg-surface-2/60' : off ? AWAY_OFF : weekend ? 'bg-[color-mix(in_srgb,var(--muted)_5%,transparent)]' : ''} ${today !== null && d < today ? 'text-muted' : ''} ${drag?.target === d ? 'bg-[color-mix(in_srgb,var(--focus)_12%,var(--surface))] shadow-[inset_0_0_0_2px_var(--focus)]' : ''}`}
            >
              <div className="mb-1 flex items-center justify-between">
                <button
                  type="button"
                  className={`grid size-7 place-items-center rounded-full text-[13px] font-semibold tabular-nums hover:bg-surface-2 ${
                    d === today ? 'bg-today text-surface hover:bg-today' : outside ? 'text-muted' : ''
                  }`}
                  aria-label={m.open_week_of({ date: fmtDay(d) })}
                  onClick={() => onPickDay(d)}
                >
                  {new Date(d).getUTCDate()}
                </button>
                {study > 0 && (
                  <small className="pr-0.5 text-[11px] text-muted tabular-nums" data-tip={m.study_that_day()}>
                    {fmtHours(study)}
                  </small>
                )}
              </div>
              <DayMarks plan={plan} day={ymd(d)} onOpen={onDayOff} className="mb-1" />
              <div className="grid gap-0.5">
                {rowsOf(d, list).map(({ o, preview }) => {
                  const group = groups.get(groupKey(o))
                  if (preview)
                    return (
                      <div
                        key={`preview-${eventKey(o)}`}
                        data-preview
                        aria-hidden
                        className={`${CHIP} ${RISE} pointer-events-none bg-surface-2 ring-1 ring-(--c)`}
                        style={calendarColor(colorOf(o.calendar))}
                      >
                        <ChipBody o={o} group={group} />
                      </div>
                    )
                  const state = threadState(o)
                  const joins = chains.has(o.uid)
                  return (
                    <button
                      key={eventKey(o)}
                      data-key={eventKey(o)}
                      data-thread={state}
                      type="button"
                      className={`${CHIP} ${RISE} hover:bg-surface-2 motion-safe:transition-opacity ${o.done ? 'text-muted' : ''} ${onMove ? 'cursor-grab' : ''} ${drag?.key === eventKey(o) ? 'cursor-grabbing opacity-50' : state === 'sister' ? SISTER : state === 'faded' ? FADED : ''}`}
                      style={calendarColor(colorOf(o.calendar))}
                      onPointerDown={(e) => {
                        // Only the chip on the event's first day carries it: the others open it.
                        if (!onMove || e.button !== 0 || e.pointerType === 'touch' || startOfDay(o.s) !== d) return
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
                        }
                      }}
                      onClick={() => {
                        if (suppressClick.current) suppressClick.current = false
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
                        onBlur: () => setFocused(null),
                      })}
                    >
                      <ChipBody o={o} group={group} continued={startOfDay(o.s) !== d} />
                    </button>
                  )
                })}
                {list.length > shownOf(d, list) && (
                  <button
                    type="button"
                    className="px-1 text-left text-[11.5px] text-muted hover:text-ink"
                    onClick={() => onPickDay(d)}
                  >
                    {m.and_more({ count: list.length - shownOf(d, list) })}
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
            className={`${CHIP} pointer-events-none absolute z-20 bg-surface shadow-[0_8px_20px_rgb(10_16_30/0.2)] ring-2 ring-focus`}
            style={{
              ...calendarColor(colorOf(drag.o.calendar)),
              left: drag.at.x,
              top: drag.at.y,
              width: drag.width,
            }}
          >
            <ChipBody o={drag.o} group={groups.get(groupKey(drag.o))} />
          </div>
        )}
      </div>
    </div>
  )
}

function ChipBody({
  o,
  group,
  continued = false,
}: {
  o: Occurrence
  group: SessionGroup | undefined
  /** On a later day of an event that began before it: the time belongs to the first day */
  continued?: boolean
}) {
  // Parts of one topic differ only in their counter: it is kept whole, and the topic is what gets cut.
  const { topic, counter } = isSession(o) ? splitCounter(o.title) : { topic: o.title, counter: null }
  return (
    <>
      <Dot className={`size-[7px] ${o.done ? 'opacity-45' : ''}`} />
      {!o.allDay && !continued && <span className="flex-none text-muted tabular-nums">{hm(o.s)}</span>}
      <span
        className={`min-w-0 truncate ${o.done ? `line-through ${o.skipped ? 'decoration-today' : 'decoration-done'}` : ''}`}
      >
        {topic}
        {counter && <span className="sr-only"> {counter}</span>}
      </span>
      {counter && (
        <span aria-hidden data-part className="flex-none text-[11px] text-muted tabular-nums">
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
