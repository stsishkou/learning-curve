import { dowShort, fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  countsToBudget,
  DAY,
  durationHours,
  groupKey,
  hm,
  startOfDay,
  ymd,
  type Occurrence,
  type Plan,
  type PlanEvent,
  type SessionGroup,
} from '@lc/plan-domain'
import { calendarColor, Dot, Link2 } from '@lc/ui'
import { useMemo, useRef, useState, type FocusEvent, type PointerEvent } from 'react'

import { eventKey, linkedGroups, useFillHeight } from '../../../shared/lib'
import { MonthThread, type ThreadPart } from './MonthThread'

const SHOWN = 3
/** Pointer travel in px before a press counts as a drag instead of a click */
const DRAG_THRESHOLD = 5
const CHIP = 'flex w-full min-w-0 items-center gap-1.5 rounded-md px-1 py-px text-left text-[11.5px]/[1.5] select-none'
// A chip that lands in a day, after a drop or as the preview of one, rises into it as the week's cards do.
const RISE = 'motion-safe:animate-[lc-rise_180ms_ease-out]'
// While the thread of a session spread over sittings is drawn: its other sittings and every other event.
const SISTER = 'ring-2 ring-(--c)'
const FADED = 'opacity-35'

interface Press {
  x: number
  y: number
  moved: boolean
  /** Where in the chip it was grabbed, px from its top left corner, and how wide it is */
  grab: { x: number; y: number }
  width: number
}

interface Drag {
  key: string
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
}

/** A month at a glance: every day with its first events; the day number opens that week. */
export function MonthGrid({ plan, monthStart, gridStart, weeks, items, now, onSelect, onPickDay, onMove }: Props) {
  const [drag, setDrag] = useState<Drag | null>(null)
  const groups = useMemo(() => linkedGroups(plan), [plan])
  const [pointed, setPointed] = useState<string | null>(null)
  const [focused, setFocused] = useState<string | null>(null)
  const press = useRef<Press | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  // The click that follows a drag must not open the event dialog.
  const suppressClick = useRef(false)

  function pointerMove(e: PointerEvent<HTMLElement>, o: Occurrence) {
    const p = press.current
    if (!p) return
    if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < DRAG_THRESHOLD) return
    // The chip lands elsewhere with a new key and gets no pointerleave: its hover would come back with it.
    if (!p.moved) setPointed(null)
    p.moved = true
    const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-month-day]')
    const target = cell ? Number(cell.dataset.monthDay) : startOfDay(o.s)
    const origin = grid.current?.getBoundingClientRect() ?? { left: 0, top: 0 }
    const at = { x: e.clientX - origin.left - p.grab.x, y: e.clientY - origin.top - p.grab.y }
    setDrag({ key: eventKey(o), target, at, width: p.width })
  }

  function pointerUp(o: Occurrence) {
    const moved = press.current?.moved
    const target = drag?.target
    press.current = null
    setDrag(null)
    if (!moved) return
    suppressClick.current = true
    window.setTimeout(() => (suppressClick.current = false), 50)
    const shift = (target ?? startOfDay(o.s)) - startOfDay(o.s)
    if (shift) onMove?.(o, { s: o.s + shift, e: o.e + shift })
  }

  const today = now === null ? null : startOfDay(now)
  const maxHeight = useFillHeight(box, true, { minWidth: 961 })
  const month = new Date(monthStart).getUTCMonth()
  const colorOf = (id: string) => plan.calendars.find((c) => c.id === id)?.color ?? '#888'
  const byDay = new Map<number, Occurrence[]>()
  for (const o of items) {
    const day = startOfDay(o.s)
    byDay.set(day, [...(byDay.get(day) ?? []), o])
  }
  const days = Array.from({ length: weeks * 7 }, (_, i) => gridStart + i * DAY)

  // While a chip is dragged, the day under the pointer shows it where it would land.
  const dragged = drag ? items.find((o) => eventKey(o) === drag.key) : undefined
  const shift = dragged && drag ? drag.target - startOfDay(dragged.s) : 0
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
  const held = threadAt ? groups.get(groupKey(threadAt)) : undefined
  // A session of one sitting, marked unfinished, has nothing to join: the month is not faded to draw a lone "1".
  const thread = held && held.sittings.length > 1 ? held : undefined
  const threadState = (o: Occurrence): 'sister' | 'faded' | undefined => {
    if (!thread || !threadAt) return undefined
    if (groupKey(o) !== thread.key) return 'faded'
    return eventKey(o) === eventKey(threadAt) ? undefined : 'sister'
  }
  const parts: ThreadPart[] = thread
    ? items
        .filter((o) => groupKey(o) === thread.key)
        .toSorted((a, b) => a.s - b.s)
        .map((o) => ({ key: eventKey(o), index: thread.sittings.findIndex((s) => s.uid === o.uid) + 1 }))
    : []

  return (
    <div ref={box} className="overflow-auto rounded-2xl" style={{ maxHeight }}>
      <div ref={grid} className="relative grid min-w-[640px] grid-cols-[repeat(7,minmax(0,1fr))]">
        {days.slice(0, 7).map((d) => (
          <div key={d} className="sticky top-0 z-1 border-b border-line bg-surface px-2 py-2 text-[12.5px] text-muted">
            {dowShort(d)}
          </div>
        ))}
        {days.map((d) => {
          const list = byDay.get(d) ?? []
          const outside = new Date(d).getUTCMonth() !== month
          const off = plan.meta.holidays.includes(ymd(d))
          const study = list.reduce((sum, o) => (countsToBudget(o) ? sum + durationHours(o) : sum), 0)
          const weekend = new Date(d).getUTCDay() % 6 === 0
          return (
            <div
              key={d}
              data-month-day={d}
              className={`min-h-[104px] min-w-0 overflow-hidden border-r border-b border-line-soft p-1.5 nth-[7n]:border-r-0 ${outside ? 'bg-surface-2/60' : weekend ? 'bg-[color-mix(in_srgb,var(--muted)_5%,transparent)]' : ''} ${today !== null && d < today ? 'text-muted' : ''} ${drag?.target === d ? 'bg-[color-mix(in_srgb,var(--focus)_12%,var(--surface))] shadow-[inset_0_0_0_2px_var(--focus)]' : ''}`}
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
              {off && <small className="mb-1 block text-[11px] text-today-ink">{m.day_off()}</small>}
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
                  const joins = group !== undefined && group.sittings.length > 1
                  return (
                    <button
                      key={eventKey(o)}
                      data-key={eventKey(o)}
                      data-thread={state}
                      type="button"
                      className={`${CHIP} ${RISE} hover:bg-surface-2 motion-safe:transition-opacity ${o.done ? 'text-muted' : ''} ${onMove ? 'cursor-grab' : ''} ${drag?.key === eventKey(o) ? 'cursor-grabbing opacity-50' : state === 'sister' ? SISTER : state === 'faded' ? FADED : ''}`}
                      style={calendarColor(colorOf(o.calendar))}
                      onPointerDown={(e) => {
                        if (!onMove || e.button !== 0 || e.pointerType === 'touch') return
                        e.currentTarget.setPointerCapture(e.pointerId)
                        const rect = e.currentTarget.getBoundingClientRect()
                        press.current = {
                          x: e.clientX,
                          y: e.clientY,
                          moved: false,
                          grab: { x: e.clientX - rect.left, y: e.clientY - rect.top },
                          width: rect.width,
                        }
                      }}
                      onPointerMove={(e) => pointerMove(e, o)}
                      onPointerUp={() => pointerUp(o)}
                      onPointerCancel={() => {
                        press.current = null
                        setDrag(null)
                      }}
                      onClick={() => {
                        if (suppressClick.current) suppressClick.current = false
                        else onSelect(o)
                      }}
                      // Only a session spread over sittings has a thread: a finger's touch would flash it while scrolling.
                      {...(joins && {
                        onPointerEnter: (e: PointerEvent<HTMLElement>) => {
                          if (e.pointerType !== 'touch') setPointed(eventKey(o))
                        },
                        onPointerLeave: () => setPointed(null),
                        // A click focuses the chip too, and a closing dialog gives the focus back: only keyboard focus counts.
                        onFocus: (e: FocusEvent<HTMLElement>) => {
                          if (e.currentTarget.matches(':focus-visible')) setFocused(eventKey(o))
                        },
                        onBlur: () => setFocused(null),
                      })}
                    >
                      <ChipBody o={o} group={group} />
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
        {dragged && drag && (
          <div
            data-carried
            aria-hidden
            className={`${CHIP} pointer-events-none absolute z-20 bg-surface shadow-[0_8px_20px_rgb(10_16_30/0.2)] ring-2 ring-focus`}
            style={{ ...calendarColor(colorOf(dragged.calendar)), left: drag.at.x, top: drag.at.y, width: drag.width }}
          >
            <ChipBody o={dragged} group={groups.get(groupKey(dragged))} />
          </div>
        )}
      </div>
    </div>
  )
}

function ChipBody({ o, group }: { o: Occurrence; group: SessionGroup | undefined }) {
  return (
    <>
      <Dot className={`size-[7px] ${o.done ? 'opacity-45' : ''}`} />
      {!o.allDay && <span className="flex-none text-muted tabular-nums">{hm(o.s)}</span>}
      <span
        className={`min-w-0 truncate ${o.done ? `line-through ${o.skipped ? 'decoration-today' : 'decoration-done'}` : ''}`}
      >
        {o.title.replace(/^[^—]+— /, '')}
      </span>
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
