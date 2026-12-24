import { dowShort, fmtDay, fmtDirection, fmtDuration, fmtHours, fmtRatio, fmtShift, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  countsToBudget,
  DAY,
  doneWithoutTime,
  durationHours,
  groupBar,
  groupKey,
  entriesOn,
  hm,
  HOUR,
  isCheckpoint,
  isSession,
  isTimeAway,
  layoutLanes,
  outcomeOf,
  parseLocal,
  type BusyBlock,
  type GroupShift,
  type Occurrence,
  type Outcome,
  type Plan,
  type PlanEvent,
  earlyEnd,
  realLength,
  splitCounter,
  startOfDay,
  toLocalString,
  ymd,
} from '@lc/plan-domain'
import type { MoveCause } from '@lc/plan-domain/rebalance'
import type { OtherEvent } from '@lc/plan-domain/sync'
import {
  Coffee,
  calendarColor,
  Dot,
  GraduationCap,
  motionDuration,
  motionEasing,
  Repeat,
  Timer,
  TriangleAlert,
  useRootFontScale,
} from '@lc/ui'
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from 'react'

import {
  eventKey,
  chainsOf,
  type Chain,
  linkedGroups,
  listen,
  useEdgeTurn,
  useFillHeight,
  useJustDone,
  type Heard,
} from '../../../shared/lib'
import {
  AWAY_OFF,
  AWAY_TINT,
  awayStyle,
  DayMarks,
  DoneMark,
  MissedMark,
  WaitingMark,
  moveCauseNote,
  OTHER_BUSY,
  OTHER_FREE,
  otherStyle,
  otherTitle,
  PartMark,
  PickedMark,
  SittingBar,
  sittingLabel,
  useAwayDays,
  type OtherLayer,
} from '../../../shared/ui'
import { boxBetween, eventsInBox, type Box } from '../model/box'
import { fillHours } from '../model/fill'
import { groupTime, landing, leadBeyond, SNAP } from '../model/group'
import { threadPoints } from '../model/thread'
import { useEdgePull, type Pull } from '../model/use-edge-pull'
import { SittingThread } from './SittingThread'

declare module 'react' {
  interface CSSProperties {
    '--lc-grid-min'?: string | undefined
  }
}

interface Props {
  plan: Plan
  /** The first day shown, Minsk wall-clock ms: the Monday of a week, or the one day of the day view */
  weekStart: number
  /** How many day columns: 7 for a week, 5 for a work week, 1 for a day */
  dayCount?: number
  /** Height of one hour in px: the time scale */
  hourHeight?: number
  /** All 24 hours in a scrolling grid; otherwise only the hours around the week's events */
  fullDay?: boolean
  /** Draw the thread of a chain for a selected, focused or pointed-at event; on unless it is false */
  threads?: boolean | undefined
  /** The occurrences of that week, with the hidden calendars already left out */
  items: Occurrence[]
  /** Minsk wall-clock ms; null before the clock is known, as on the server */
  now: number | null
  /** Called with the event that was clicked: the page opens its dialog */
  onSelect: (e: PlanEvent) => void
  /** Present when the plan can be edited: called with the new slot (wall-clock ms) of a dragged or resized event */
  onMove?: ((o: Occurrence, slot: { s: number; e: number }) => void) | undefined
  /** Called when Delete is pressed on a focused event */
  onRemove?: ((o: Occurrence) => void) | undefined
  /**
   * Present when events can be added: called with the slot that was double-clicked, or with the start and the end
   * of the stretch drawn with the pointer on an empty part of a day, `YYYY-MM-DDTHH:MM`
   */
  onCreate?: ((start: string, end?: string) => void) | undefined
  /** An event that is not stored yet, drawn dashed in its slot while its form is open */
  draft?: DraftSlot | null
  /**
   * A change that is shown before it is stored: `plan` and `items` already hold it, and this names, by uid, where
   * each session it moves was, wall-clock ms, and why it left. The old slot is drawn as a dashed outline that says
   * where the session went and, unless it was pace, why; the session is ringed
   */
  proposed?: ReadonlyMap<string, ProposedSlot> | undefined
  /**
   * The week fits the width it is given from 1024 px on, its columns narrowing instead of scrolling sideways, so that
   * beside the side column no day of it is out of sight
   */
  fit?: boolean | undefined
  /** The uids of the events a shown change adds, as the sittings of a split: ringed like a moved block, no ghost */
  added?: ReadonlySet<string> | undefined
  /** The uid of the moved session lit with its row: its ring is thicker, its ghost solid, a line joins the two */
  lit?: string | null | undefined
  /** Called with the uid of a moved session or ghost pointed at or focused, and null when it is left */
  onLight?: ((uid: string | null) => void) | undefined
  /** Words under a day's header while a change is shown, by `YYYY-MM-DD`: the day limit, a day off, a deadline */
  dayMarks?: ReadonlyMap<string, readonly string[]> | undefined
  /** A re-plan just stored: its old slots fade out, its sessions lose their ring and, when asked, travel in */
  landing?: Landing | null | undefined
  /** Present where days can be set apart: called with the day whose header asked, `YYYY-MM-DD` */
  onDayOff?: ((day: string) => void) | undefined
  /** A second clock in the hour column: `label` names it, `shift` is what it is ahead of the plan's clock, in ms */
  secondZone?: { label: string; shift: number } | null
  /**
   * Busy time of the person's own calendar, drawn in grey behind the events. It cannot be opened or moved, and the
   * hours of the grid do not grow to hold it: it matters where the plan is.
   */
  busy?: BusyBlock[]
  /** Present where the plan can be changed: keeps a whole busy day of a connected calendar as time away */
  onKeepAway?: ((block: BusyBlock) => void) | undefined
  /**
   * The account calendars shown beside the plan: their events are drawn behind the plan's in their calendar's colour,
   * and open a read-only card. They cannot be moved, picked or drawn over to add an event.
   */
  others?: OtherLayer | undefined
  /** `eventKey` of the occurrence whose dialog is open: it gets a ring */
  selectedKey?: string | null | undefined
  /** The occurrences of the selection, drawn with an outline and a check: picked, not opened */
  picked?: readonly Occurrence[] | undefined
  /**
   * Present, with `onMove`, where events can be picked: a click with Ctrl, Meta or Shift, Shift+Enter or Shift+Space
   * on a card toggles it, and a box drawn with Shift over empty time adds what it touches
   */
  onPick?: ((events: Occurrence[], how: 'toggle' | 'add') => void) | undefined
  /** Called when empty time is clicked, or an event outside the picks is dragged: the page lets go of the picks */
  onClearPicks?: (() => void) | undefined
  /**
   * Present where the picks move together: a drag of one of them or Alt + an arrow on it calls this with the shift for
   * all of them, one pick included, instead of `onMove`
   */
  onMoveGroup?: ((shift: GroupShift) => void) | undefined
  /** An event being dragged in from outside the grid, such as a missed session: a slot under the pointer shows where it lands */
  carried?: PlanEvent | null | undefined
  /** Called with the start (wall-clock ms) of the slot `carried` was dropped on; its length stays */
  onDropIn?: ((start: number) => void) | undefined
  /**
   * Present when a dragged event may leave the days on screen: called with a day of the period to show, the next
   * or the previous one while the event is held at an edge, and the one the drag began in when it is given up.
   */
  onTurn?: ((day: number) => void) | undefined
  /** Called with the event a drag picked up, once it moves, and with null when the drag is over */
  onHold?: ((o: Occurrence | null) => void) | undefined
  /**
   * Asked, as the pointer moves, whether something outside the grid at `x`, `y` of the window takes the held event: a
   * slot (its own to stay where it is), or null, and the drag goes on as over the grid
   */
  onAim?: ((o: Occurrence, x: number, y: number) => { s: number; e: number } | null) | undefined
}

export interface DraftSlot {
  /** wall-clock ms */
  s: number
  e: number
  title: string
  /** id of the calendar it takes its color from */
  calendar: string
  /** Days without hours, drawn in the all-day row from the day of `s` to the day before `e` */
  allDay?: boolean | undefined
}

const DEFAULT_HOUR_HEIGHT = 56
/** Where `PlannerPage` gives the calendar card the height the window has left */
const LAID_TO_WINDOW = '(min-width: 1024px)'
/** Narrowest a day column gets before the grid scrolls sideways on a phone, in px; from `md` up the grid shares the width */
const MIN_COLUMN = 101
const GUTTER = 52
/** With a second clock next to the plan's own */
const GUTTER_TWO_ZONES = 108
/** Pointer travel in px before a press counts as a drag instead of a click */
const DRAG_THRESHOLD = 5
/** How long a finger rests on an event before it is picked up, in ms */
const LONG_PRESS = 350
/** How long the focus is given back to an event moved with the keyboard, in ms */
const REFOCUS_FOR = 3000

const HEAD = 'border-b border-line text-muted'
// The hour column stays in place while the days scroll sideways on a narrow screen.
const PINNED = 'sticky left-0 z-4 bg-surface'
const EVENT =
  'absolute lc-rise overflow-hidden rounded-lg border-cal py-[5px] pr-[7px] text-left text-[0.75rem]/[1.3] text-ink transition-shadow duration-150 hover:z-2 motion-safe:transition-[box-shadow,opacity] hover:shadow-[0_6px_16px_rgb(10_16_30/0.18)]'
const WEEKEND = 'bg-[color-mix(in_srgb,var(--muted)_5%,transparent)]'
const isWeekend = (d: number) => new Date(d).getUTCDay() % 6 === 0
const EVENT_BUSY =
  'border-l-4 pl-[7px] bg-[color-mix(in_srgb,var(--c)_16%,var(--surface))] hover:bg-[color-mix(in_srgb,var(--c)_26%,var(--surface))]'
const EVENT_FREE =
  'border-l-4 border-dashed pl-[7px] bg-[repeating-linear-gradient(135deg,color-mix(in_srgb,var(--c)_10%,var(--surface))_0_6px,var(--surface)_6px_12px)]'
// Time away is a state of the day, not a course's session: a pale block without the course's bar.
const EVENT_AWAY =
  'pl-[9px] bg-[color-mix(in_srgb,var(--c)_9%,var(--surface))] text-muted inset-ring inset-ring-[color-mix(in_srgb,var(--c)_28%,var(--surface))] hover:bg-[color-mix(in_srgb,var(--c)_16%,var(--surface))]'
// Done and skipped are toned down through the fill and the edge's width, not opacity: the text has to stay readable,
// and the edge keeps the course's colour at full strength so the course is still told by it.
const EVENT_DONE =
  'border-l-2 pl-[9px] bg-[color-mix(in_srgb,var(--c)_6%,var(--surface))] text-muted hover:bg-[color-mix(in_srgb,var(--c)_14%,var(--surface))]'
const EVENT_SKIPPED =
  'border-l-2 border-dashed pl-[9px] bg-surface text-muted shadow-[inset_0_0_0_1px_var(--line-soft)] hover:bg-surface-2'
// Missed is the one loud past: a red outline that a short block cannot cut, as the time line under a long title is.
const EVENT_MISSED = `${EVENT_BUSY} inset-ring-[1.5px] inset-ring-today`
const lookOf = (outcome: Outcome, o: Occurrence) =>
  outcome === 'done'
    ? EVENT_DONE
    : outcome === 'skipped'
      ? EVENT_SKIPPED
      : outcome === 'missed'
        ? EVENT_MISSED
        : o.availability === 'free'
          ? EVENT_FREE
          : isTimeAway(o)
            ? EVENT_AWAY
            : EVENT_BUSY
const BUSY_FILL = 'bg-[repeating-linear-gradient(135deg,var(--line)_0_2px,var(--surface-2)_2px_7px)]'
const EVENT_CHECKPOINT = 'shadow-[inset_0_0_0_1.5px_var(--c)]'
// What a session finished less than 15 minutes early left of its slot, and what it ran over: the slot stays the plan.
const SLOT_LEFT =
  'pointer-events-none absolute inset-x-0 bottom-0 border-t border-dashed border-[color-mix(in_srgb,var(--c)_60%,var(--surface))] bg-[color-mix(in_srgb,var(--surface)_70%,transparent)]'
// The slot a session left when it was done early: free time, outlined where the plan had it.
const FREED =
  'pointer-events-none absolute rounded-lg border border-dashed border-[color-mix(in_srgb,var(--c)_45%,var(--surface))]'
const OVERRUN =
  'pointer-events-none absolute z-1 rounded-b-lg border-x-2 border-b-2 border-dashed border-[color-mix(in_srgb,var(--c)_60%,var(--surface))] bg-[repeating-linear-gradient(135deg,color-mix(in_srgb,var(--c)_14%,transparent)_0_4px,transparent_4px_8px)]'
// A long press picks an event up: it must not select text or open the system menu instead.
const TOUCH_QUIET = 'select-none [-webkit-touch-callout:none]'
// While the thread of a session spread over sittings is drawn: its other sittings and every other event.
const SISTER = 'ring-2 ring-(--c)'
// The moved session lit with its row and its ghost: above its neighbours, its ring thicker than a selection's.
const LIT = 'z-4 ring-[3px] ring-focus shadow-[0_6px_18px_rgb(10_16_30/0.28)]'
// Sessions of a landing set off one after another, in the order of the change, never more than this late.
const STAGGER_MS = 40
const MAX_STAGGER_MS = 400
const GHOST_LIT = 'border-solid border-focus bg-[color-mix(in_srgb,var(--focus)_9%,transparent)] text-ink'
// The lit ghost drawn again above the moved blocks: when the change shifts a chain of sessions, each old slot holds the
// next session's new block, which hides the ghost. It takes no pointer, so pointing never lands on it and flickers.
const GHOST_OVER =
  'pointer-events-none absolute inset-x-1 z-4 overflow-hidden rounded-lg border-[1.5px] border-solid border-focus bg-[color-mix(in_srgb,var(--focus)_12%,var(--surface))] px-[7px] py-[3px] text-[0.75rem]/[1.3] text-ink shadow-[0_6px_18px_rgb(10_16_30/0.22)]'
/** How long the pointer rests on a card before its thread is drawn, ms */
const POINT_AFTER = 120
const FADED = 'opacity-35'
// The parts of an event that spans days: flat where it is cut at midnight, and lit together under the pointer.
const CUT_BELOW = 'rounded-b-none'
const CUT_ABOVE = 'rounded-t-none'
const PAIRED = 'z-2 shadow-[0_6px_16px_rgb(10_16_30/0.18)] ring-1 ring-(--c)'

/** A length as hours and minutes, `1:30`: short enough for the narrowest event. */
const clock = (ms: number) => {
  const minutes = Math.round(ms / (HOUR / 60))
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
}

/** `day` moves an all-day event between columns */
type Mode = 'move' | 'resize' | 'resize-start' | 'day'

interface Press {
  o: Occurrence
  mode: Mode
  /** The day column it was pressed in */
  column: Element
  /** The day of that column: an event that spans days is picked up by any of them */
  grabDay: number
  x: number
  y: number
  /** Where the pointer is now */
  at: { x: number; y: number }
  /** ms past midnight under the pointer when it went down */
  t0: number
  /** px from the pointer to the top and to the bottom of the event when it went down */
  above: number
  below: number
  columnWidth: number
  moved: boolean
  /** false while a finger waits out the long press */
  armed: boolean
  timer?: number
  /** The window hears the pointer: the event's own button is gone once the period turns under it */
  wide: boolean
  /** The period was turned under this drag */
  turned: boolean
  /** The picks it carries along, when it is one of them */
  group: readonly Occurrence[] | null
  /** The pointer is over something outside the grid that takes the event */
  aimed: boolean
}

interface Drag {
  key: string
  /** The event itself: after a turn it is not among the events of the days on screen */
  o: Occurrence
  /** Its own day is not on screen, so it is drawn on the day it is held over */
  away: boolean
  /** new wall-clock ms while the pointer is down */
  s: number
  e: number
  /** horizontal shift in px, in whole day columns */
  shiftX: number
  /** The picks it carries and how far they go, once it has moved */
  group: { members: readonly Occurrence[]; shift: GroupShift } | null
}

/** A stretch being drawn on an empty part of a day */
interface Drawing {
  column: Element
  day: number
  /** pressed with Shift where events can be picked: the drag draws a box over the events, not a new event */
  boxing: boolean
  x: number
  rect: Box | null
  /** where the pointer went down: px from the top of the window, and the slot it is in */
  y: number
  anchor: number
  at: number
  moved: boolean
}

/** Hours a drag has stretched the grid to, kept while the same days are shown so nothing jumps when it ends */
interface Reach {
  view: string
  top: number
  bottom: number
}

/** How far towards an edge of the days, in px, an event is pulled before resting inside the edge turns the period */
const TURN_PULL = 24
const TURN_ZONE = 32
const keyOf = eventKey
const NO_PICKED: readonly Occurrence[] = []
const PICKED = 'outline-2 outline-offset-1 outline-ink'

/** The number of events a group drag carries, riding with the one held */
function CountBadge({ count }: { count: number }) {
  return (
    <span
      aria-hidden
      data-count
      className="absolute top-1 right-1 grid h-4 min-w-4 place-items-center rounded-full bg-ink px-1 text-[0.75rem]/none font-semibold text-surface tabular-nums"
    >
      {count}
    </span>
  )
}

interface CarriedPartProps {
  o: Occurrence
  /** Where it lands, wall-clock ms */
  s: number
  e: number
  /** The day column the part is drawn in */
  day: number
  minH: number
  hourHeight: number
  color: string
  count?: number | undefined
}

/** The part of a held event that lands in `day`, drawn from the drag */
function CarriedPart({ o, s, e, day, minH, hourHeight, color, count }: CarriedPartProps) {
  return (
    <div
      data-carried
      className={`${EVENT} ${EVENT_BUSY} ${s < day ? CUT_ABOVE : ''} ${e > day + DAY ? CUT_BELOW : ''} pointer-events-none inset-x-1 z-3 opacity-85 ring-2 ring-focus`}
      style={{
        ...calendarColor(color),
        top: ((Math.max(s, day) - day) / HOUR - minH) * hourHeight + 1,
        height: Math.max(22, ((Math.min(e, day + DAY) - Math.max(s, day)) / HOUR) * hourHeight - 3),
      }}
    >
      {count !== undefined && <CountBadge count={count} />}
      <b className={`block truncate font-semibold ${count === undefined ? '' : 'pr-5'}`}>{o.title}</b>
      <small className="tabular-nums">
        {hm(s)}–{hm(e)}
      </small>
    </div>
  )
}

/** What Alt + an arrow does to a group: a day sideways, or half an hour up or down where the event has hours. */
function nudgeOf(key: string, allDay: boolean | undefined): GroupShift | null {
  if (key === 'ArrowLeft' || key === 'ArrowRight') return { days: key === 'ArrowLeft' ? -1 : 1, time: 0 }
  if ((key === 'ArrowUp' || key === 'ArrowDown') && !allDay) return { days: 0, time: key === 'ArrowUp' ? -SNAP : SNAP }
  return null
}

const NO_BUSY: BusyBlock[] = []
const busyLabel = (b: BusyBlock) => b.title || m.busy_block()
const NO_OTHERS: readonly OtherEvent[] = []

/** What a screen reader says of an event of an other calendar: its title, when it is, and its calendar. */
const otherLabel = (o: OtherEvent, layer: OtherLayer) =>
  m.others_event({
    title: otherTitle(o, m.others_untitled()),
    time: o.allDay ? m.all_day() : `${hm(o.s)}–${hm(o.e)}`,
    calendar: layer.nameOf(o.calendar),
  })
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const snap = (ms: number) => Math.round(ms / SNAP) * SNAP
/** Which way the pointer has gone since it went down: a hand that shakes on the way does not turn it round. */
const wayOf = (from: number, to: number) => Math.sign(to - from)
const spansDays = (s: number, e: number) => startOfDay(e - 1) > startOfDay(s)

/**
 * Day columns with the events of a week, a work week or one day. With `onMove`, `onRemove` and `onCreate` it is an editor: drag an
 * event to move it, drag its edge to resize, double-click an empty slot to add one, or do the same from the
 * keyboard. On a touch screen a long press picks an event up. Held at the top or the bottom of the visible hours, a
 * dragged event first scrolls the hidden ones in and then makes the day longer.
 */
/**
 * The px the hours have between the rows above them and the bottom of the card, where the page is laid out to the
 * window's height. Undefined where the page scrolls instead: there the grid is as tall as its hours.
 */
interface Line {
  x1: number
  y1: number
  x2: number
  y2: number
}

/** Room between the line's ends and the edges it leaves and meets, px: its casing must not touch the ring. */
const LINE_GAP = 4

/**
 * From the edge of the lit ghost to the edge of its block, along the way between their middles, in the grid's own
 * pixels, while both are in the week on screen and apart; null otherwise. From the middles it would strike through
 * the ghost's words. Measured after each render that can move either.
 */
function useLitLine(body: RefObject<HTMLElement | null>, lit: string | null, moves: readonly unknown[]): Line | null {
  const [line, setLine] = useState<Line | null>(null)
  useLayoutEffect(() => {
    const root = body.current
    const find = (name: string) =>
      lit && root ? root.querySelector<HTMLElement>(`[data-${name}="${CSS.escape(lit)}"]`) : null
    const [ghost, block] = [find('ghost'), find('proposed')]
    if (!root || !ghost || !block) {
      setLine(null)
      return
    }
    const at = root.getBoundingClientRect()
    const [a, b] = [ghost.getBoundingClientRect(), block.getBoundingClientRect()]
    const [ax, ay] = [a.left + a.width / 2 - at.left, a.top + a.height / 2 - at.top]
    const [bx, by] = [b.left + b.width / 2 - at.left, b.top + b.height / 2 - at.top]
    const length = Math.hypot(bx - ax, by - ay)
    // How far a ray from a box's middle runs before it leaves the box.
    const out = (box: DOMRect) =>
      Math.min(
        bx === ax ? Infinity : box.width / 2 / (Math.abs(bx - ax) / length),
        by === ay ? Infinity : box.height / 2 / (Math.abs(by - ay) / length),
      )
    const [from, to] = [out(a) + LINE_GAP, out(b) + LINE_GAP]
    if (length === 0 || from + to >= length) {
      setLine(null)
      return
    }
    setLine({
      x1: ax + ((bx - ax) * from) / length,
      y1: ay + ((by - ay) * from) / length,
      x2: bx - ((bx - ax) * to) / length,
      y2: by - ((by - ay) * to) / length,
    })
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- `moves` lists what can move the ghost or the block
  }, [body, lit, ...moves])
  return line
}

/**
 * A session of a landing stands where it went: the plan on screen has it out of its old slot. The page sets the
 * landing as soon as the change is stored, which can be a render before the new plan reaches the grid.
 */
function landedHere(arrived: Landing | null, o: Pick<Occurrence, 'uid' | 's'>): boolean {
  const was = arrived?.slots.get(o.uid)
  return was !== undefined && was.s !== o.s
}

/**
 * Sends each session of a landing that travels from its old slot to its new one in the week on screen, staggered;
 * one that came from another week rises in instead. Nothing travels under reduced motion: the token is 0 there. It
 * waits for the render in which the landed blocks stand in their new slots, and travels once per landing.
 */
function useLandingTravel(
  body: RefObject<HTMLElement | null>,
  arrived: Landing | null,
  items: readonly unknown[],
  minH: number,
  scale: number,
) {
  const travelled = useRef<number | null>(null)
  useLayoutEffect(() => {
    const root = body.current
    const duration = motionDuration('travel')
    if (!root || !arrived?.travel || duration <= 0 || travelled.current === arrived.id) return
    if (!root.querySelector('[data-landed]')) return
    travelled.current = arrived.id
    const easing = motionEasing('move')
    let index = 0
    for (const [uid, was] of arrived.slots) {
      const block = root.querySelector<HTMLElement>(`[data-landed="${CSS.escape(uid)}"]`)
      if (!block) continue
      const delay = Math.min(index * STAGGER_MS, MAX_STAGGER_MS)
      index += 1
      const from = root.querySelector<HTMLElement>(`[data-column][data-day="${ymd(startOfDay(was.s))}"]`)
      const to = block.closest<HTMLElement>('[data-column]')
      if (!from || !to) {
        block.animate(
          [
            { opacity: 0, translate: '0 4px' },
            { opacity: 1, translate: '0 0' },
          ],
          {
            duration,
            easing,
            delay,
            fill: 'backwards',
          },
        )
        continue
      }
      const dx = from.getBoundingClientRect().left - to.getBoundingClientRect().left
      const dy = ((was.s - startOfDay(was.s)) / HOUR - minH) * scale + 1 - block.offsetTop
      block.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], {
        duration,
        easing,
        delay,
        fill: 'backwards',
      })
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- a landing travels once, when its blocks are in place
  }, [arrived?.id, items])
}

function useHoursRoom(
  box: RefObject<HTMLElement | null>,
  scroller: RefObject<HTMLElement | null>,
  hours: RefObject<HTMLElement | null>,
): number | undefined {
  const [room, setRoom] = useState<number>()
  useLayoutEffect(() => {
    const measure = () => {
      const [outer, inner, first] = [box.current, scroller.current, hours.current]
      if (!outer || !inner || !first) return
      const head = first.getBoundingClientRect().top - inner.getBoundingClientRect().top + inner.scrollTop
      const bar = inner.offsetHeight - inner.clientHeight
      // Rounded down: a part of a px over the card would bring a scroll bar.
      const free = Math.floor(outer.getBoundingClientRect().height - head - bar)
      setRoom(window.matchMedia(LAID_TO_WINDOW).matches && free > 0 ? free : undefined)
    }
    measure()
    // The rows above the hours grow with an all-day event: the grid inside the scroller changes height with them.
    const observer = new ResizeObserver(measure)
    for (const node of [box.current, scroller.current?.firstElementChild]) if (node) observer.observe(node)
    return () => observer.disconnect()
  }, [box, scroller, hours])
  return room
}

/**
 * A re-plan just stored: where each session it moved was, wall-clock ms, and whether the sessions travel from there
 * (when it was stored from its form, without being shown first). `id` tells one landing from the next.
 */
export interface Landing {
  slots: ReadonlyMap<string, { s: number; e: number }>
  travel: boolean
  id: number
}

/**
 * Where a moved block came from, as its tab says it: an arrow the way the old slot lies and the hour on the same day,
 * the weekday in the week on screen, else the date; the hour too when it differs.
 */
function cameFrom(was: number, at: number, weekStart: number, days: number): string {
  if (startOfDay(was) === startOfDay(at)) return `${was < at ? '↑' : '↓'} ${hm(was)}`
  const day = was >= weekStart && was < weekStart + days * DAY ? dowShort(was) : fmtShort(was)
  return `${was < at ? '←' : '→'} ${day}${hm(was) === hm(at) ? '' : ` ${hm(was)}`}`
}

/** A moved session's old slot, wall-clock ms, and why the re-balance moved it when it said */
export interface ProposedSlot {
  s: number
  e: number
  cause?: MoveCause | undefined
}

export function WeekGrid({
  plan,
  weekStart,
  dayCount = 7,
  hourHeight: baseHeight = DEFAULT_HOUR_HEIGHT,
  fullDay = false,
  threads = true,
  items,
  now,
  onSelect,
  onMove,
  onRemove,
  onCreate,
  draft = null,
  proposed,
  added,
  fit = false,
  lit = null,
  onLight,
  dayMarks,
  landing: arrived = null,
  onDayOff,
  secondZone = null,
  busy = NO_BUSY,
  onKeepAway,
  others,
  selectedKey = null,
  picked = NO_PICKED,
  onPick,
  onClearPicks,
  onMoveGroup,
  carried = null,
  onDropIn,
  onTurn,
  onHold,
  onAim,
}: Props) {
  // An hour is as tall as the text in it: a larger text size or browser size scales the rows, not only the words.
  const scale = baseHeight * useRootFontScale()
  const justDone = useJustDone(items)
  const timed = items.filter((o) => !o.allDay)
  // A day set apart is named in its header and tinted by the layer, not drawn again as a chip.
  const allDay = items.filter((o) => o.allDay && o.away === undefined)
  const busyDays = busy.filter((b) => b.allDay)
  const busyTimed = busy.filter((b) => !b.allDay)
  const otherDays = others?.events.filter((o) => o.allDay) ?? NO_OTHERS
  const otherTimed = others?.events.filter((o) => !o.allDay) ?? NO_OTHERS
  // Where a carried event would land: the slot under the pointer.
  const [dropAt, setDropAt] = useState<number | null>(null)
  const carriedLength = carried ? parseLocal(carried.end) - parseLocal(carried.start) : 0
  const dropping =
    carried && onDropIn && dropAt !== null
      ? { s: dropAt, e: dropAt + carriedLength, title: carried.title, calendar: carried.calendar }
      : null
  const [reach, setReach] = useState<Reach | null>(null)
  let minH = 8
  let maxH = 15
  for (const o of timed) {
    // An event that crosses midnight runs to the end of one day and from the top of the next.
    const overnight = spansDays(o.s, o.e)
    minH = overnight ? 0 : Math.min(minH, new Date(o.s).getUTCHours())
    maxH = overnight ? 24 : Math.max(maxH, Math.ceil((o.e - startOfDay(o.e)) / HOUR) || 24)
  }
  // The person's busy time is part of the days they plan around: the hours reach it as they reach the plan's. One
  // that crosses midnight reaches only its start on its first day and its end on its last, an hour of each at least,
  // so a night flight does not open the whole week from midnight to midnight.
  const weekEnd = weekStart + dayCount * DAY
  for (const o of otherTimed) {
    if (o.free || o.e <= weekStart || o.s >= weekEnd) continue
    const startH = new Date(o.s).getUTCHours()
    const endH = Math.ceil((o.e - startOfDay(o.e - 1)) / HOUR)
    const overnight = spansDays(o.s, o.e)
    if (!overnight || startOfDay(o.s) >= weekStart) {
      minH = Math.min(minH, startH)
      maxH = Math.max(maxH, overnight ? startH + 1 : endH)
    }
    if (overnight && startOfDay(o.e - 1) < weekEnd) {
      minH = Math.min(minH, endH - 1)
      maxH = Math.max(maxH, endH)
    }
  }
  const firstBusyHour = minH
  const [drag, setDrag] = useState<Drag | null>(null)
  // The hours grow to hold the event being created or dropped in, so its block is never cut off by the last row.
  const timedDraft = draft?.allDay ? null : draft
  const allDayDraft = draft?.allDay && draft.s < weekStart + dayCount * DAY && draft.e > weekStart ? draft : null
  for (const slot of [timedDraft, dropping, drag?.away && !drag.o.allDay ? drag : null]) {
    if (slot && slot.e > slot.s && slot.e > weekStart && slot.s < weekStart + dayCount * DAY) {
      const overnight = spansDays(slot.s, slot.e)
      minH = overnight ? 0 : Math.min(minH, new Date(slot.s).getUTCHours())
      maxH = overnight ? 24 : Math.max(maxH, Math.ceil((slot.e - startOfDay(slot.e)) / HOUR) || 24)
    }
  }
  const view = `${weekStart}/${dayCount}`
  if (reach?.view === view) {
    minH = Math.min(minH, reach.top)
    maxH = Math.max(maxH, reach.bottom)
  }
  if (fullDay) {
    minH = 0
    maxH = 24
  }
  const frame = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const hoursTop = useRef<HTMLDivElement>(null)
  const room = useHoursRoom(frame, scroller, hoursTop)
  const filled = fillHours({ minH, maxH, hourHeight: scale }, room)
  const { hourHeight } = filled
  minH = filled.minH
  maxH = filled.maxH
  const height = (maxH - minH) * hourHeight
  const hours = Array.from({ length: maxH - minH - 1 }, (_, i) => minH + 1 + i)
  const gutter = secondZone ? GUTTER_TWO_ZONES : GUTTER
  const days = Array.from({ length: dayCount }, (_, i) => weekStart + i * DAY)
  const awayDays = useAwayDays(plan, ymd(weekStart), ymd(weekStart + (dayCount - 1) * DAY))
  const today = now === null ? null : startOfDay(now)
  const colorOf = (id: string) => plan.calendars.find((c) => c.id === id)?.color ?? '#888'
  const studyHours = (day: number) =>
    timed.reduce((sum, o) => (startOfDay(o.s) === day && countsToBudget(o) ? sum + durationHours(o) : sum), 0)
  const { dayLimit } = plan.meta
  // Past the day limit the plan sets: the count turns into a warning, with a sign as well as a color.
  const long = (day: number) => dayLimit !== undefined && studyHours(day) > dayLimit
  const dayOverLimit = dayLimit === undefined ? '' : m.day_over_limit({ limit: fmtHours(dayLimit) })

  const groups = useMemo(() => linkedGroups(plan), [plan])
  const chains = useMemo(() => (threads ? chainsOf(plan) : new Map<string, Chain>()), [plan, threads])
  const [pointed, setPointed] = useState<string | null>(null)
  // A pointer that only crosses a card on its way must not fade the week and light it again.
  const pointing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const point = (key: string | null) => {
    clearTimeout(pointing.current)
    if (key === null) setPointed(null)
    else pointing.current = setTimeout(() => setPointed(key), POINT_AFTER)
  }
  useEffect(() => () => clearTimeout(pointing.current), [])
  const [focused, setFocused] = useState<string | null>(null)
  // A key whose card is gone, such as one hovered in the week just left, gives way to the next.
  const threadAt = [pointed, focused, selectedKey].flatMap((k) => items.filter((o) => keyOf(o) === k)).at(0)
  // A session of one sitting that is no part of a topic has nothing to join: the week is not faded for it.
  const thread = threadAt ? chains.get(threadAt.uid) : undefined
  const threadState = (o: Occurrence): 'sister' | 'faded' | undefined => {
    if (!thread || !threadAt) return undefined
    if (thread.events.some((e) => e.uid === o.uid)) return keyOf(o) === keyOf(threadAt) ? undefined : 'sister'
    // Around a topic the rest of its course keeps its strength: the thread shows where in the course the topic is.
    return thread.kind === 'topic' && o.calendar === thread.calendar ? undefined : 'faded'
  }

  // On a narrow screen only some days fit: start at today when it is in this week.
  // Next to the side panel the grid is as tall as its card and scrolls inside itself. On one column the page
  // scrolls, and only the full day is cut to the screen: it is too tall for a page.
  const maxHeight = useFillHeight(scroller, fullDay, { maxWidth: 960 })
  useEffect(() => {
    const column = today === null ? null : scroller.current?.querySelector<HTMLElement>(`[data-day="${ymd(today)}"]`)
    if (column && scroller.current) scroller.current.scrollLeft = column.offsetLeft - gutter
  }, [today, weekStart, gutter])
  // The full day opens at the first hour that has something, not at midnight.
  // Only on opening the full day, another week or another time scale: an edit that changes the first hour must
  // not move the view.
  const turning = useRef(false)
  const openAt = useRef(firstBusyHour)
  useEffect(() => {
    openAt.current = firstBusyHour
  }, [firstBusyHour])
  // The hours around the events open at the hour before now when today is shown: what is next is on screen
  // without scrolling. Where the grid does not scroll inside itself this moves nothing.
  const todayShown = today !== null && today >= weekStart && today < weekStart + dayCount * DAY
  const openAtNow = useRef(0)
  useEffect(() => {
    openAtNow.current = now === null ? 0 : Math.max(minH, new Date(now).getUTCHours() - 1) - minH
  })
  useEffect(() => {
    // A period turned under a drag keeps its scroll: the event stays under the pointer at the time it has.
    if (!scroller.current || turning.current) return
    if (fullDay) scroller.current.scrollTop = openAt.current * hourHeight
    else if (todayShown) scroller.current.scrollTop = openAtNow.current * hourHeight
    // The scroller outlives the week: without this another week would open at the hour this one was left at.
    else scroller.current.scrollTop = 0
  }, [fullDay, weekStart, hourHeight, todayShown])

  // What a drag reads between renders: it is placed again on every frame, while the hours scroll or grow under it.
  const geometry = useRef({ minH, maxH, hourHeight, weekStart, dayCount })
  useLayoutEffect(() => {
    geometry.current = { minH, maxH, hourHeight, weekStart, dayCount }
  })
  /** ms past midnight at `y`, px from the top of the window, in a day column */
  const timeAt = (column: Element, y: number) =>
    ((y - column.getBoundingClientRect().top) / geometry.current.hourHeight + geometry.current.minH) * HOUR
  const header = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const line = useLitLine(body, lit, [items, weekStart, hourHeight, proposed])
  useLandingTravel(body, arrived, items, minH, hourHeight)
  const edge = useEdgePull({
    scroller,
    header,
    stretch: (way) => {
      const { minH: top, maxH: bottom } = geometry.current
      setReach({ view, top: way < 0 ? Math.max(0, top - 1) : top, bottom: way > 0 ? Math.min(24, bottom + 1) : bottom })
    },
  })

  const columnsNow = () => [...(scroller.current?.querySelectorAll<HTMLElement>('[data-column]') ?? [])]
  /** The day column at `x`, px from the left of the window: the first or the last one for a pointer beyond them */
  const columnAt = (x: number) => {
    const all = columnsNow()
    return all.find((c) => x < c.getBoundingClientRect().right) ?? all.at(-1)
  }
  const turn = useEdgeTurn()
  // A stretch being drawn on an empty part of a day: `anchor` is where the pointer went down.
  const [drawn, setDrawn] = useState<{ anchor: number; s: number; e: number } | null>(null)
  const drawing = useRef<Drawing | null>(null)
  const [boxed, setBoxed] = useState<Box | null>(null)
  // Heard while a box is drawn, before the page, whose Esc lets the picks go while the release would still add some.
  const boxKeys = useRef<AbortController | null>(null)
  useEffect(() => () => boxKeys.current?.abort(), [])
  const pick = onMove ? onPick : undefined
  const picking = pick !== undefined
  const pickedKeys = useMemo(() => new Set(picked.map(keyOf)), [picked])
  // One pick is a group of one: it moves without the question a repeat asks, and stays picked.
  const inGroup = (o: Occurrence) => pickedKeys.has(keyOf(o))
  const spaceHeld = useRef(false)
  function dragOver(e: DragEvent<HTMLDivElement>, day: number) {
    if (!carried || !onDropIn) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    // It may end past the last hour drawn: the hours grow to hold it.
    const latest = Math.max(day + minH * HOUR, day + DAY - carriedLength)
    const slot = Math.floor(timeAt(e.currentTarget, e.clientY) / SNAP) * SNAP
    const at = clamp(day + slot, day + minH * HOUR, latest)
    if (at !== dropAt) setDropAt(at)
  }
  function drop(e: DragEvent<HTMLDivElement>) {
    if (!dropping) return
    e.preventDefault()
    setDropAt(null)
    onDropIn?.(dropping.s)
  }

  function drawStart(e: PointerEvent<HTMLDivElement>, day: number) {
    // A finger scrolls the grid; it adds an event with a double tap or the toolbar button.
    const boxing = e.shiftKey && picking
    if ((!onCreate && !onClearPicks && !boxing) || e.button !== 0 || e.pointerType === 'touch') return
    if (e.target instanceof Element && e.target.closest('button')) return
    const column = e.currentTarget
    const anchor = day + snap(timeAt(column, e.clientY))
    drawing.current = {
      column,
      day,
      y: e.clientY,
      x: e.clientX,
      anchor,
      at: e.clientY,
      moved: false,
      boxing,
      rect: null,
    }
    column.setPointerCapture(e.pointerId)
    if (!boxing) return
    const keys = new AbortController()
    boxKeys.current = keys
    window.addEventListener(
      'keydown',
      (ev) => {
        if (ev.key !== 'Escape') return
        ev.preventDefault()
        ev.stopPropagation()
        setBoxed(null)
        drawStop()
      },
      { capture: true, signal: keys.signal },
    )
  }

  function placeDrawn() {
    const d = drawing.current
    if (!d?.moved || d.boxing || !onCreate) return
    const { minH: first, maxH: last } = geometry.current
    const at = clamp(d.day + snap(timeAt(d.column, d.at)), d.day + first * HOUR, d.day + last * HOUR)
    const s = Math.min(d.anchor, at)
    const end = Math.max(d.anchor, at)
    setDrawn((prev) => (prev?.s === s && prev.e === end ? prev : { anchor: d.anchor, s, e: end }))
  }

  function drawMove(e: PointerEvent<HTMLDivElement>) {
    const d = drawing.current
    if (!d) return
    if (d.boxing) {
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < DRAG_THRESHOLD) return
      d.moved = true
      placeBox(d, e)
      return
    }
    if (!d.moved && Math.abs(e.clientY - d.y) < DRAG_THRESHOLD) return
    d.at = e.clientY
    if (!d.moved) {
      d.moved = true
      edge.start({
        column: d.column,
        place: placeDrawn,
        pull: (): Pull | null => {
          const way = wayOf(d.y, d.at)
          return way ? { edge: d.at, way } : null
        },
      })
    }
    placeDrawn()
  }

  function placeBox(d: Drawing, e: PointerEvent<HTMLDivElement>) {
    const { minH: first, maxH: last } = geometry.current
    const over = columnAt(e.clientX)
    const overDay = over?.dataset.day
    if (!over || !overDay) return
    const time = (column: Element, y: number) => clamp(timeAt(column, y), first * HOUR, last * HOUR)
    const rect = boxBetween(
      { day: d.day, time: time(d.column, d.y) },
      { day: parseLocal(`${overDay}T00:00`), time: time(over, e.clientY) },
    )
    d.rect = rect
    setBoxed(rect)
  }

  function drawStop() {
    drawing.current = null
    boxKeys.current?.abort()
    boxKeys.current = null
    edge.stop()
  }

  function drawEnd() {
    const stretch = drawn
    const d = drawing.current
    drawStop()
    if (d?.boxing) {
      setBoxed(null)
      if (d.rect) pick?.(eventsInBox(timed, d.rect), 'add')
      return
    }
    if (d && !d.moved) onClearPicks?.()
    if (!stretch) return
    const end = Math.max(stretch.e, stretch.s + 2 * SNAP)
    // After the click that ends this press: it would land outside the dialog that opens and close it at once.
    window.setTimeout(() => {
      setDrawn(null)
      onCreate?.(toLocalString(stretch.s), toLocalString(end))
    }, 50)
  }
  const press = useRef<Press | null>(null)
  // The click that follows a drag must not open the event dialog.
  const suppressClick = useRef(false)
  // An event moved with the keyboard is drawn anew in its slot, first as a preview and again when the change is
  // stored; each redraw can drop the focus, so it is given back for a short while after the key press.
  const refocus = useRef<{ key: string; slot: string; until: number } | null>(null)
  useEffect(() => {
    const wanted = refocus.current
    if (!wanted) return
    if (Date.now() > wanted.until) {
      refocus.current = null
      return
    }
    // A repeat moved out of its series comes back as a new event: it is found by its title and its slot.
    const find = (name: string, value: string) =>
      scroller.current?.querySelector<HTMLElement>(`[data-${name}="${CSS.escape(value)}"]`)
    const target = find('key', wanted.key) ?? find('slot', wanted.slot)
    if (target && document.activeElement !== target) target.focus()
  })

  // A finger that has picked an event up must move it, not scroll the grid: only a non-passive listener can say so.
  useEffect(() => {
    const element = scroller.current
    if (!element) return undefined
    const hold = (e: TouchEvent) => {
      if (press.current?.armed) e.preventDefault()
    }
    element.addEventListener('touchmove', hold, { passive: false })
    return () => element.removeEventListener('touchmove', hold)
  }, [])

  function pointerDown(e: PointerEvent<HTMLElement>, o: Occurrence, wanted: Mode) {
    if (!onMove || e.button !== 0) return
    if (picking && (e.metaKey || e.ctrlKey || e.shiftKey)) return
    const column = e.currentTarget.closest<HTMLElement>('[data-day]')
    const pressedOn = column?.dataset.day
    if (!column || !pressedOn) return
    e.stopPropagation()
    const touch = e.pointerType === 'touch'
    // The edges are too thin for a finger: there it always moves, and the length is changed in the event card.
    const mode = touch && wanted !== 'day' ? 'move' : wanted
    const begin = () => setDrag({ key: keyOf(o), o, away: false, s: o.s, e: o.e, shiftX: 0, group: null })
    const card = (e.currentTarget.closest('button') ?? e.currentTarget).getBoundingClientRect()
    const next: Press = {
      o,
      mode,
      column,
      grabDay: parseLocal(`${pressedOn}T00:00`),
      x: e.clientX,
      y: e.clientY,
      at: { x: e.clientX, y: e.clientY },
      t0: timeAt(column, e.clientY),
      above: e.clientY - card.top,
      below: card.bottom - e.clientY,
      columnWidth: column.getBoundingClientRect().width,
      moved: false,
      armed: !touch,
      wide: !touch,
      turned: false,
      // An edge changes the length of that event alone.
      group: onMoveGroup && (mode === 'move' || mode === 'day') && inGroup(o) ? picked : null,
      aimed: false,
    }
    press.current = next
    if (!touch) {
      e.currentTarget.setPointerCapture(e.pointerId)
      hear(true)
      begin()
      return
    }
    // A finger scrolls the grid; it picks an event up only after resting on it.
    next.timer = window.setTimeout(() => {
      next.armed = true
      if ('vibrate' in navigator) navigator.vibrate(8)
      begin()
    }, LONG_PRESS)
  }

  /** Where the event lands off the grid, asked only for a mouse or a pen that holds one timed event. */
  function aimOf(p: Press): { s: number; e: number } | null {
    if (!onAim || !p.wide || p.mode !== 'move' || (p.group && p.group.length > 1)) return null
    return onAim(p.o, p.at.x, p.at.y)
  }

  /** Puts the dragged event where the pointer is now, inside the hours drawn: a pull at an end adds more of them. */
  function placeDrag() {
    const p = press.current
    if (!p?.armed || !p.moved) return
    const { o, mode } = p
    const { minH: firstHour, maxH: lastHour, weekStart: firstDay, dayCount: columns } = geometry.current
    const day = startOfDay(o.s)
    const aim = aimOf(p)
    p.aimed = aim !== null
    if (aim) {
      turn.stop()
      const across = Math.round((startOfDay(aim.s) - day) / DAY)
      const time = aim.s - o.s - across * DAY
      const group = p.group && (across !== 0 || time !== 0) ? { members: p.group, shift: { days: across, time } } : null
      // Drawn from the drag in the slot itself: the pointer is not over its column.
      setDrag((prev) =>
        prev?.away && prev.s === aim.s && prev.e === aim.e
          ? prev
          : { key: keyOf(o), o, away: true, ...aim, shiftX: 0, group },
      )
      return
    }
    const first = day + firstHour * HOUR
    const last = day + lastHour * HOUR
    // The column it was pressed in goes with its period. The event stays under the pointer in the next one, whose
    // hours and scroll are its own: any column of the days on screen has the same hours.
    if (!p.column.isConnected) {
      const column = columnAt(p.at.x)
      if (!column) return
      p.column = column
      edge.start({ column, place: placeDrag, pull: pullOfDrag })
    }
    const shift = snap(timeAt(p.column, p.at.y) - p.t0)
    let { s, e } = o
    let shiftX = 0
    let away = false
    let groupShift: GroupShift | null = null
    // An edge stays in the hours of its own day: the end of an event that spans days is pulled in its last one.
    const lastDay = startOfDay(o.e - 1)
    if (mode === 'resize') e = clamp(o.e + shift, Math.max(o.s, lastDay) + SNAP, lastDay + lastHour * HOUR)
    else if (mode === 'resize-start') s = clamp(o.s + shift, first, Math.min(o.e, day + DAY) - SNAP)
    else {
      // The day is the column under the pointer, whatever days are on screen by now. Held by a later day's part,
      // the event starts as many days before that column.
      const over = columnAt(p.at.x)
      const under = over?.dataset.day ? parseLocal(`${over.dataset.day}T00:00`) : p.grabDay
      const target = under - (p.grabDay - day)
      if (p.group) {
        // The group stops as a whole: the time is the tightest that holds every member, and the days are the column's.
        const time = mode === 'day' ? 0 : groupTime(shift, p.group, { first: firstHour, last: lastHour })
        groupShift = { days: Math.round((target - day) / DAY), time }
        const landed = landing(o, groupShift)
        s = landed.s
        e = landed.e
      } else {
        const length = o.e - o.s
        // An event inside one day stays inside the hours drawn, and passes midnight where they reach it; one that
        // crosses midnight already lands where it is dropped.
        const earliest = firstHour === 0 ? day - length + SNAP : first
        const latest = lastHour === 24 ? day + DAY - SNAP : last - length
        const start = mode === 'day' ? o.s : spansDays(o.s, o.e) ? o.s + shift : clamp(o.s + shift, earliest, latest)
        s = target + (start - day)
        e = s + length
      }
      away = day < firstDay || day >= firstDay + columns * DAY
      shiftX = ((target - day) / DAY) * p.columnWidth
    }
    const group = p.group && groupShift ? { members: p.group, shift: groupShift } : null
    setDrag((prev) =>
      prev?.s === s &&
      prev.e === e &&
      prev.shiftX === shiftX &&
      prev.away === away &&
      prev.group?.shift.days === group?.shift.days &&
      prev.group?.shift.time === group?.shift.time
        ? prev
        : { key: keyOf(o), o, away, s, e, shiftX, group },
    )
  }

  /** The edge of the dragged event that leads the way it goes: an edge being resized only pulls outwards. */
  function pullOfDrag(): Pull | null {
    const p = press.current
    const way = p ? wayOf(p.y, p.at.y) : 0
    if (!p?.moved || !way || p.mode === 'day' || p.aimed) return null
    if ((p.mode === 'resize' && way < 0) || (p.mode === 'resize-start' && way > 0)) return null
    if (p.mode !== 'move') return { edge: p.at.y, way }
    if (!p.group) return { edge: way < 0 ? p.at.y - p.above : p.at.y + p.below, way }
    // A group is led by its earliest member going up and by its latest one going down.
    const beyond = leadBeyond({ s: Math.max(p.o.s, p.grabDay), e: Math.min(p.o.e, p.grabDay + DAY) }, p.group)
    const px = geometry.current.hourHeight / HOUR
    return { edge: way < 0 ? p.at.y - p.above - beyond.above * px : p.at.y + p.below + beyond.below * px, way }
  }

  function pointerMove(e: { clientX: number; clientY: number }) {
    const p = press.current
    if (!p) return
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    if (!p.armed) {
      if (Math.hypot(dx, dy) > DRAG_THRESHOLD) release()
      return
    }
    if (!p.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
    p.at = { x: e.clientX, y: e.clientY }
    if (!p.moved) {
      p.moved = true
      edge.start({ column: p.column, place: placeDrag, pull: pullOfDrag })
      // Only once it moves: a press alone is a click, which the page answers.
      if (picked.length > 0 && !pickedKeys.has(keyOf(p.o))) onClearPicks?.()
      if (p.mode === 'move') onHold?.(p.o)
    }
    // Only a mouse or a pen turns the period: a finger's drag ends when the card it holds leaves the page.
    if (onTurn && p.wide && p.mode === 'move' && !aimOf(p)) {
      const all = columnsNow()
      const box = scroller.current?.getBoundingClientRect()
      const from = all.at(0)?.getBoundingClientRect().left
      const to = all.at(-1)?.getBoundingClientRect().right
      if (box && from !== undefined && to !== undefined) {
        // An event of the first or the last day is inside the zone as it is picked up: only a pull towards the
        // edge, or a pointer past it, counts as held there.
        const left = Math.max(from, box.left) - (dx <= -TURN_PULL ? 0 : TURN_ZONE)
        const right = Math.min(to, box.right) + (dx >= TURN_PULL ? 0 : TURN_ZONE)
        turn.track(e.clientX, left, right, (direction) => {
          p.turned = true
          turning.current = true
          const { weekStart: firstDay, dayCount: columns, minH: top, maxH: bottom } = geometry.current
          const next = firstDay + direction * (columns === 1 ? 1 : 7) * DAY
          // The next period is drawn with these hours too, so the same height is the same time where it can be.
          setReach({ view: `${next}/${columns}`, top, bottom })
          onTurn(next)
        })
      }
    }
    placeDrag()
  }

  function release() {
    window.clearTimeout(press.current?.timer)
    if (press.current?.moved) onHold?.(null)
    press.current = null
    turning.current = false
    edge.stop()
    turn.stop()
    hear(false)
    setDrag(null)
  }

  function pointerUp() {
    const p = press.current
    const dropped = drag
    release()
    if (!p?.moved || !dropped) return
    const { o } = p
    suppressClick.current = true
    // Cleared on a timer too, in case the browser sends no click after this drag.
    window.setTimeout(() => (suppressClick.current = false), 50)
    if (dropped.group) {
      const { shift } = dropped.group
      if (shift.days !== 0 || shift.time !== 0) onMoveGroup?.(shift)
    } else if (dropped.s !== o.s || dropped.e !== o.e) onMove?.(o, { s: dropped.s, e: dropped.e })
  }

  /** Escape gives the drag up: the event stays where it was, and so does the period it was picked up in. */
  function giveUp() {
    const p = press.current
    if (!p) return
    release()
    // The button may still get the click of this press.
    suppressClick.current = p.moved
    window.setTimeout(() => (suppressClick.current = false), 50)
    if (p.turned) onTurn?.(startOfDay(p.o.s))
  }

  // The window's listeners are the same functions from press to drop, and call what the last render made.
  const live = useRef({ pointerMove, pointerUp, release, giveUp, placeDrag })
  useLayoutEffect(() => {
    live.current = { pointerMove, pointerUp, release, giveUp, placeDrag }
  })
  // Other days are under the pointer once the period has turned: the event goes to the one it is held over now.
  useEffect(() => {
    live.current.placeDrag()
  }, [weekStart, dayCount])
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

  /**
   * Alt + arrows move the focused event, or the picks with it when it is one of them; with Shift they change its
   * length, Delete removes it.
   */
  function keyDown(e: KeyboardEvent<HTMLElement>, o: Occurrence) {
    if (!onMove) return
    if (picking && e.shiftKey && !e.altKey && (e.key === 'Enter' || e.key === ' ')) {
      // The button would click on Enter now and on Space when it is let go.
      e.preventDefault()
      // A key held down toggles once.
      if (e.repeat) return
      spaceHeld.current = e.key === ' '
      pick([o], 'toggle')
      return
    }
    const moveGroup = inGroup(o) ? onMoveGroup : undefined
    const nudge = moveGroup && e.altKey && !e.shiftKey ? nudgeOf(e.key, o.allDay) : null
    if (moveGroup && nudge) {
      e.preventDefault()
      e.stopPropagation()
      const { s } = landing(o, nudge)
      refocus.current = { key: `${o.uid}-${s}`, slot: `${o.title}@${s}`, until: Date.now() + REFOCUS_FOR }
      moveGroup(nudge)
      return
    }
    let { s, e: end } = o
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (!onRemove) return
      onRemove(o)
    } else if (!e.altKey) {
      return
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const shift = e.key === 'ArrowLeft' ? -DAY : DAY
      s += shift
      end += shift
    } else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !o.allDay) {
      const shift = e.key === 'ArrowUp' ? -SNAP : SNAP
      if (!e.shiftKey) s += shift
      end += shift
    } else {
      return
    }
    e.preventDefault()
    e.stopPropagation()
    if ((s === o.s && end === o.e) || end - s < SNAP) return
    refocus.current = { key: `${o.uid}-${s}`, slot: `${o.title}@${s}`, until: Date.now() + REFOCUS_FOR }
    onMove(o, { s, e: end })
  }

  const carrying = drag?.group ?? null
  // A group is drawn where each member lands, and the members' cards stay unseen where they were.
  const landings = carrying ? carrying.members.map((o) => ({ o, ...landing(o, carrying.shift) })) : []
  const carriedKeys = new Set(landings.map((l) => keyOf(l.o)))
  const countAt = carrying && drag ? { key: drag.key, day: Math.max(startOfDay(drag.s), weekStart) } : null
  const countOf = (o: Occurrence, day: number) =>
    carrying && countAt?.key === keyOf(o) && countAt.day === day ? carrying.members.length : undefined
  // An event that spans days, or whose own day is off screen, is drawn from the drag in every day it covers: its
  // parts stay where they were, unseen, so the pointer keeps the one it holds.
  const lifted =
    drag &&
    !carrying &&
    !drag.o.allDay &&
    (drag.away ||
      ((spansDays(drag.o.s, drag.o.e) || spansDays(drag.s, drag.e)) && (drag.s !== drag.o.s || drag.e !== drag.o.e)))
      ? drag
      : null
  const carriedSlots: { o: Occurrence; s: number; e: number }[] = carrying
    ? landings.filter((l) => !l.o.allDay)
    : lifted
      ? [lifted]
      : []

  const changed = (uid: string) => proposed?.has(uid) === true || added?.has(uid) === true
  const lightOf = (o: Occurrence) => (changed(o.uid) ? onLight : undefined)
  const threaded = (o: Occurrence) => chains.size > 0 || (!o.allDay && spansDays(o.s, o.e))
  const handlers = (o: Occurrence, mode: Mode) => ({
    'data-key': keyOf(o),
    'data-slot': `${o.title}@${o.s}`,
    onPointerDown: (ev: PointerEvent<HTMLElement>) => pointerDown(ev, o, mode),
    // A mouse is heard by the window from the press on; these are for a finger.
    onPointerMove: (ev: PointerEvent<HTMLElement>) => {
      if (!press.current?.wide) pointerMove(ev)
    },
    onPointerUp: () => {
      if (!press.current?.wide) pointerUp()
    },
    onPointerCancel: () => {
      if (!press.current?.wide) release()
    },
    onKeyDown: (ev: KeyboardEvent<HTMLElement>) => keyDown(ev, o),
    onKeyUp: (ev: KeyboardEvent<HTMLElement>) => {
      if (ev.key === ' ' && spaceHeld.current) {
        spaceHeld.current = false
        ev.preventDefault()
      }
    },
    onBlur: () => {
      // The Space let go elsewhere never comes here: it must not swallow the next one.
      spaceHeld.current = false
      setFocused(null)
      lightOf(o)?.(null)
    },
    onClick: (ev: MouseEvent<HTMLElement>) => {
      if (suppressClick.current) suppressClick.current = false
      else if (pick && (ev.metaKey || ev.ctrlKey || ev.shiftKey)) pick([o], 'toggle')
      else onSelect(o)
    },
    ...(pickedKeys.has(keyOf(o)) && { 'data-picked': '', 'aria-description': m.event_selected() }),
    // Only a plan with a chain has a thread to draw: others are not drawn again on a hover.
    ...(threaded(o) && {
      'data-thread': threadState(o),
      onPointerEnter: () => {
        point(keyOf(o))
        lightOf(o)?.(o.uid)
      },
      onPointerLeave: () => {
        point(null)
        lightOf(o)?.(null)
      },
      // A click focuses the card too, and a closing dialog gives the focus back to it: only keyboard focus counts.
      onFocus: (ev: FocusEvent<HTMLElement>) => {
        if (ev.currentTarget.matches(':focus-visible')) setFocused(keyOf(o))
        lightOf(o)?.(o.uid)
      },
    }),
    // A moved session of a shown change lights its row, whether or not it has a thread to draw.
    ...(!threaded(o) &&
      changed(o.uid) && {
        onPointerEnter: () => lightOf(o)?.(o.uid),
        onPointerLeave: () => lightOf(o)?.(null),
        onFocus: () => lightOf(o)?.(o.uid),
      }),
    ...(changed(o.uid) && { 'aria-description': movedFrom(o.uid) }),
  })
  const movedFrom = (uid: string) => {
    const was = proposed?.get(uid)
    return was ? m.preview_was({ slot: `${fmtShort(was.s)} ${hm(was.s)}` }) : m.preview_added()
  }

  return (
    <div ref={frame} className="relative lg:h-full">
      <div
        ref={scroller}
        className={`snap-x overflow-auto rounded-2xl lg:max-h-full ${fullDay ? 'max-lg:max-h-[70dvh]' : ''}`}
        style={{ maxHeight, scrollPaddingLeft: gutter }}
      >
        <div
          ref={body}
          className={`relative grid ${fit ? 'max-md:min-w-(--lc-grid-min) lg:min-w-0' : 'max-md:min-w-(--lc-grid-min)'}`}
          style={{
            ...awayStyle(plan),
            gridTemplateColumns: `${gutter}px repeat(${dayCount}, minmax(0, 1fr))`,
            // A single day always fits; more of them scroll sideways on a narrow screen.
            '--lc-grid-min': dayCount > 1 ? `${gutter + dayCount * MIN_COLUMN}px` : '0px',
          }}
        >
          {/* One sticky block for the day names and the all-day row: its height, whatever the row holds, is what
              stays pinned. */}
          <div
            ref={header}
            data-grid-head
            className="sticky top-0 z-7 col-span-full grid grid-cols-subgrid rounded-t-2xl bg-surface"
          >
            <div
              className={`${HEAD} ${PINNED} flex items-end justify-end gap-2 rounded-tl-2xl pr-2 pb-2 text-[0.75rem]`}
            >
              {secondZone && (
                <>
                  {/* Two clocks, each over its own column of hours: the other zone with how far it is from the
                    plan, then the plan's own. */}
                  <span className="w-[42px] text-right" data-tip={secondZone.label}>
                    <span className="block truncate">{secondZone.label}</span>
                    <span className="block tabular-nums">{fmtShift(secondZone.shift) || '='}</span>
                  </span>
                  <span className="w-[38px] text-right font-semibold text-ink">
                    <span className="block truncate">{m.plan_zone()}</span>
                    <span className="block font-normal text-muted">{m.zone_plan_short()}</span>
                  </span>
                </>
              )}
            </div>
            {days.map((d) => {
              const off = awayDays.blocks(ymd(d))
              return (
                <div
                  key={d}
                  data-away={off ? '' : undefined}
                  className={`${HEAD} group/day @container relative snap-start bg-surface px-2 pt-2.5 pb-2 text-[0.8125rem] ${off ? AWAY_OFF : ''} ${d === days.at(-1) ? 'rounded-tr-2xl' : ''}`}
                >
                  <span className="flex items-center justify-between gap-1">
                    {dowShort(d)}
                    {studyHours(d) > 0 && (
                      <small
                        className={`flex items-center gap-1 rounded-full px-1.5 py-px text-[0.75rem] font-medium whitespace-nowrap tabular-nums ${long(d) ? 'bg-[color-mix(in_srgb,var(--today)_14%,var(--surface))] text-today-ink' : 'bg-surface-2'}`}
                        data-tip={long(d) ? dayOverLimit : m.study_that_day()}
                        data-red={long(d) ? 'late' : undefined}
                      >
                        {long(d) ? (
                          <TriangleAlert size={11} aria-hidden className="@max-[5.5rem]:hidden" />
                        ) : (
                          <GraduationCap size={11} aria-hidden className="@max-[5.5rem]:hidden" />
                        )}
                        <span className="sr-only">{long(d) ? dayOverLimit : m.study_that_day()}: </span>
                        {fmtHours(studyHours(d))}
                      </small>
                    )}
                  </span>
                  <b
                    aria-current={d === today ? 'date' : undefined}
                    className={`block text-[1.125rem]/[1.1] font-semibold tabular-nums ${d === today ? 'w-fit min-w-[1.6em] rounded-full bg-ink px-1.5 text-center text-surface' : 'text-ink'}`}
                  >
                    {new Date(d).getUTCDate()}
                  </b>
                  <DayMarks plan={plan} day={ymd(d)} onOpen={onDayOff} className="mt-0.5" />
                  {dayMarks?.get(ymd(d))?.map((mark) => (
                    <small
                      key={mark}
                      data-day-mark
                      className="mt-0.5 block w-fit max-w-full rounded-lg bg-surface-2 px-1.5 py-px text-[0.75rem]/[1.3] font-medium wrap-break-word text-ink"
                    >
                      {mark}
                    </small>
                  ))}
                  {onDayOff && entriesOn(plan, ymd(d)).length === 0 && (
                    <button
                      type="button"
                      data-day-off-add
                      className="absolute right-1 bottom-1 hidden size-6 place-items-center rounded-md text-muted group-hover/day:grid hover:bg-surface-2 hover:text-ink focus-visible:grid focus-visible:outline-2 focus-visible:outline-focus max-md:after:absolute max-md:after:top-1/2 max-md:after:left-1/2 max-md:after:size-11 max-md:after:-translate-1/2 max-md:after:content-[''] pointer-coarse:grid"
                      aria-label={m.days_off_mark_day({ day: fmtDay(d) })}
                      data-tip={m.days_off_new()}
                      onClick={() => onDayOff(ymd(d))}
                    >
                      <Coffee size={13} aria-hidden />
                    </button>
                  )}
                </div>
              )
            })}

            {(allDay.length > 0 ||
              allDayDraft ||
              busyDays.some((b) => b.s < weekStart + dayCount * DAY && b.e > weekStart) ||
              otherDays.some((o) => o.s < weekStart + dayCount * DAY && o.e > weekStart)) && (
              <>
                <div className={`${HEAD} ${PINNED} px-2 py-1.5 text-[0.75rem]`}>{m.all_day()}</div>
                {days.map((d) => (
                  <div
                    key={d}
                    data-day={ymd(d)}
                    className="grid min-w-0 content-start gap-1 border-b border-line-soft p-1"
                  >
                    {busyDays
                      .filter((b) => b.s <= d && d < b.e)
                      .map((b) =>
                        onKeepAway ? (
                          <button
                            key={`${b.s}-${b.title}`}
                            type="button"
                            data-busy
                            className={`${BUSY_FILL} truncate rounded-md px-1.5 py-[3px] text-left text-[0.75rem] text-muted hover:text-ink`}
                            data-tip={m.away_keep_tip({ title: busyLabel(b) })}
                            aria-label={m.away_keep({ title: busyLabel(b) })}
                            onClick={() => onKeepAway(b)}
                          >
                            <span className="rounded-sm bg-surface px-1">{busyLabel(b)}</span>
                          </button>
                        ) : (
                          <span
                            key={`${b.s}-${b.title}`}
                            data-busy
                            className={`${BUSY_FILL} truncate rounded-md px-1.5 py-[3px] text-[0.75rem] text-muted`}
                            data-tip={m.busy_from_calendar({ title: busyLabel(b), time: m.all_day() })}
                          >
                            <span className="rounded-sm bg-surface px-1">{busyLabel(b)}</span>
                          </span>
                        ),
                      )}
                    {others &&
                      otherDays
                        .filter((o) => o.s <= d && d < o.e)
                        .map((o) => (
                          <button
                            key={`${o.calendar}-${o.s}-${o.title}`}
                            type="button"
                            data-other={o.calendar}
                            className={`${o.free ? OTHER_FREE : OTHER_BUSY} truncate rounded-md px-1.5 py-[3px] text-left text-[0.75rem] focus-visible:outline-2 focus-visible:outline-focus`}
                            style={otherStyle(others.colorOf(o.calendar))}
                            aria-label={otherLabel(o, others)}
                            onClick={() => others.onOpen(o)}
                          >
                            {otherTitle(o, m.others_untitled())}
                          </button>
                        ))}
                    {allDay
                      .filter((o) => o.s <= d && d < o.e)
                      .map((o) => {
                        // A group's all-day members slide by whole columns too: a chip drawn in another day could make
                        // the row taller and move the hours under the pointer.
                        const dragged =
                          drag && (carrying ? carriedKeys.has(keyOf(o)) : drag.key === keyOf(o)) ? drag : null
                        const count =
                          carrying && dragged?.key === keyOf(o) && d === Math.max(o.s, weekStart)
                            ? carrying.members.length
                            : undefined
                        return (
                          <button
                            key={o.uid}
                            type="button"
                            className={`${TOUCH_QUIET} flex min-w-0 items-center gap-1.5 overflow-hidden rounded-md bg-[color-mix(in_srgb,var(--c)_16%,var(--surface))] px-1.5 py-[3px] text-left text-[0.75rem] font-semibold text-ink ${onMove ? 'cursor-grab' : ''} ${dragged ? 'relative z-3 cursor-grabbing opacity-85 ring-2 ring-focus' : changed(o.uid) ? `relative z-3 ring-focus ${lit === o.uid ? 'ring-[3px]' : 'ring-2'}` : threadState(o) === 'faded' ? FADED : ''} ${pickedKeys.has(keyOf(o)) ? `relative ${PICKED}` : ''}`}
                            style={{
                              ...calendarColor(colorOf(o.calendar)),
                              transform: dragged?.shiftX ? `translateX(${dragged.shiftX}px)` : undefined,
                            }}
                            data-tip={`${fmtDay(o.s)}${o.e - o.s > DAY ? `–${fmtDay(o.e - DAY)}` : ''}: ${o.title}`}
                            {...(carrying && dragged && { 'data-carried': '' })}
                            {...(changed(o.uid) ? { 'data-proposed': o.uid } : {})}
                            {...handlers(o, 'day')}
                          >
                            {pickedKeys.has(keyOf(o)) && <PickedMark />}
                            {count !== undefined && <CountBadge count={count} />}
                            <Dot className={`size-2 ${pickedKeys.has(keyOf(o)) ? 'ml-4' : ''}`} />
                            <span className={`min-w-0 truncate ${count === undefined ? '' : 'pr-5'}`}>{o.title}</span>
                          </button>
                        )
                      })}
                    {allDayDraft && allDayDraft.s <= d && d < allDayDraft.e && (
                      <span
                        data-draft
                        className="truncate rounded-md border-2 border-dashed border-focus bg-[color-mix(in_srgb,var(--focus)_16%,transparent)] px-1.5 py-px text-[0.75rem] font-semibold"
                      >
                        {allDayDraft.title || m.new_event()}
                      </span>
                    )}
                  </div>
                ))}
              </>
            )}
          </div>

          <div
            ref={hoursTop}
            data-hour-column
            className="sticky left-0 z-6 rounded-bl-2xl border-r border-line-soft bg-surface"
            style={{ height }}
          >
            {hours.map((h) => (
              <span
                key={h}
                className="absolute right-2 flex -translate-y-1/2 gap-2 text-[0.75rem] text-muted tabular-nums"
                style={{ top: (h - minH) * hourHeight }}
              >
                {secondZone && (
                  <span className="w-[42px] text-right">{hm(weekStart + h * HOUR + secondZone.shift)}</span>
                )}
                <span className={secondZone ? 'w-[38px] text-right font-medium text-ink' : ''}>
                  {String(h).padStart(2, '0')}:00
                </span>
              </span>
            ))}
          </div>

          {days.map((d) => {
            const dayItems = timed.filter((o) => startOfDay(o.s) === d)
            const lanes = layoutLanes(dayItems)
            return (
              // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the keyboard path to a new event is the toolbar button and the N key
              <div
                key={d}
                data-day={ymd(d)}
                data-column
                data-away={awayDays.blocks(ymd(d)) ? '' : undefined}
                // Clipped at the last hour: the dot of the present moment, minutes before it, would add a scroll.
                className={`relative overflow-y-clip border-r border-line-soft select-none last:border-r-0 ${isWeekend(d) ? WEEKEND : ''} ${awayDays.blocks(ymd(d)) ? AWAY_TINT : ''}`}
                style={{ height }}
                onPointerDown={(e) => drawStart(e, d)}
                onPointerMove={drawMove}
                onPointerUp={drawEnd}
                onPointerCancel={() => {
                  drawStop()
                  setBoxed(null)
                  setDrawn(null)
                }}
                onDragOver={(e) => dragOver(e, d)}
                onDragLeave={(e) => {
                  if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) setDropAt(null)
                }}
                onDrop={drop}
                onDoubleClick={(e) => {
                  if (!onCreate || (e.target instanceof Element && e.target.closest('button'))) return
                  const y = e.clientY - e.currentTarget.getBoundingClientRect().y
                  const slot = Math.floor(((y / hourHeight + minH) * HOUR) / SNAP) * SNAP
                  onCreate(toLocalString(d + clamp(slot, 0, DAY - HOUR)))
                }}
              >
                {hours.map((h) => (
                  <div
                    key={h}
                    className="absolute inset-x-0 border-t border-line-soft"
                    style={{ top: (h - minH) * hourHeight }}
                  />
                ))}
                {/* What has passed is a shade darker, up to the line of the present moment. */}
                {now !== null && now > d + minH * HOUR && (
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 bg-[color-mix(in_srgb,var(--muted)_7%,transparent)]"
                    style={{ height: Math.min(height, ((now - d) / HOUR - minH) * hourHeight) }}
                  />
                )}
                {busyTimed
                  .filter((b) => b.s < d + maxH * HOUR && b.e > d + minH * HOUR)
                  .map((b) => {
                    const upper = ((Math.max(b.s, d + minH * HOUR) - d) / HOUR - minH) * hourHeight
                    const lower = ((Math.min(b.e, d + maxH * HOUR) - d) / HOUR - minH) * hourHeight
                    const label = m.busy_from_calendar({ title: busyLabel(b), time: `${hm(b.s)}–${hm(b.e)}` })
                    return (
                      <div key={`${b.s}-${b.e}-${b.title}`} data-busy>
                        {/* The tooltip sits on the block itself: the wrapper has no size of its own to place it by. */}
                        <div
                          className={`${BUSY_FILL} absolute inset-x-0.5 overflow-hidden rounded-md px-1.5 py-0.5 text-[0.75rem]/[1.3] text-muted`}
                          style={{ top: upper + 1, height: Math.max(8, lower - upper - 2) }}
                          data-tip={label}
                        >
                          <span className="rounded-sm bg-surface px-1">{busyLabel(b)}</span>
                        </div>
                        {/* Over the events: a block they cover is still seen at the edge of the day. */}
                        <i
                          className="pointer-events-none absolute right-0 z-1 w-1 rounded-l-sm bg-muted"
                          style={{ top: upper + 1, height: Math.max(8, lower - upper - 2) }}
                        />
                      </div>
                    )
                  })}
                {/* Before the day's events: in a chain shift the old slot holds the next session's block, drawn over it. */}
                {[...(arrived?.slots ?? [])].flatMap(([uid, was]) => {
                  const event = startOfDay(was.s) === d ? plan.events.find((e) => e.uid === uid) : undefined
                  if (!event) return []
                  return (
                    <div
                      key={`left-${uid}-${arrived?.id ?? 0}`}
                      data-afterglow={uid}
                      aria-hidden
                      className="lc-afterglow pointer-events-none absolute inset-x-1 overflow-hidden rounded-lg border-[1.5px] border-dashed border-cal px-[7px] py-[3px] text-[0.75rem]/[1.3] text-muted"
                      style={{
                        ...calendarColor(colorOf(event.calendar)),
                        top: ((was.s - d) / HOUR - minH) * hourHeight + 1,
                        height: Math.max(22, ((Math.min(was.e, d + DAY) - was.s) / HOUR) * hourHeight - 3),
                      }}
                    >
                      <span className="block truncate">{event.title}</span>
                      <span className="block truncate tabular-nums">
                        {m.proposal_ghost({
                          to: `${fmtShort(parseLocal(event.start))} ${hm(parseLocal(event.start))}`,
                        })}
                      </span>
                    </div>
                  )
                })}
                {others &&
                  otherTimed
                    .filter((o) => o.s < d + maxH * HOUR && o.e > d + minH * HOUR)
                    .map((o) => {
                      const upper = ((Math.max(o.s, d + minH * HOUR) - d) / HOUR - minH) * hourHeight
                      const lower = ((Math.min(o.e, d + maxH * HOUR) - d) / HOUR - minH) * hourHeight
                      const place = { top: upper + 1, height: Math.max(8, lower - upper - 2) }
                      return (
                        <div
                          key={`${o.calendar}-${o.s}-${o.e}-${o.title}`}
                          style={otherStyle(others.colorOf(o.calendar))}
                        >
                          <button
                            type="button"
                            data-other={o.calendar}
                            className={`${o.free ? OTHER_FREE : OTHER_BUSY} absolute inset-x-0.5 flex items-start overflow-hidden rounded-md px-1.5 py-0.5 text-left text-[0.75rem]/[1.3] focus-visible:z-3 focus-visible:outline-2 focus-visible:outline-focus`}
                            style={place}
                            aria-label={otherLabel(o, others)}
                            onClick={() => others.onOpen(o)}
                          >
                            {otherTitle(o, m.others_untitled())}
                          </button>
                          {/* Over the events: one they cover is still seen at the edge of the day. */}
                          {!o.free && (
                            <i
                              className="pointer-events-none absolute left-0 z-1 w-1 rounded-r-sm bg-(--other)"
                              style={place}
                            />
                          )}
                        </div>
                      )
                    })}
                {timed
                  .filter((o) => startOfDay(o.s) < d && o.e > d)
                  .map((o) => {
                    const state = threadState(o)
                    const outcome = outcomeOf(o, now, plan.meta.studyTime)
                    const goesOn = o.e > d + DAY
                    return (
                      // The rest of an event that began on an earlier day: it carries the whole event, as its first
                      // part does.
                      <button
                        key={`rest-${keyOf(o)}`}
                        type="button"
                        data-continued
                        className={`${EVENT} ${TOUCH_QUIET} ${CUT_ABOVE} ${goesOn ? CUT_BELOW : ''} ${lookOf(outcome, o)} ${isCheckpoint(o) && !o.done ? EVENT_CHECKPOINT : ''} ${keyOf(o) === selectedKey ? 'z-3 ring-2 ring-focus' : state === 'sister' ? SISTER : pointed === keyOf(o) ? PAIRED : ''} ${pickedKeys.has(keyOf(o)) ? PICKED : ''} ${state === 'faded' ? FADED : ''} ${lifted?.key === keyOf(o) || carriedKeys.has(keyOf(o)) ? 'invisible' : ''}`}
                        style={{
                          ...calendarColor(colorOf(o.calendar)),
                          top: -minH * hourHeight,
                          height: Math.max(22, ((Math.min(o.e, d + DAY) - d) / HOUR) * hourHeight - (goesOn ? 0 : 2)),
                          left: 4,
                          width: 'calc(100% - 8px)',
                        }}
                        {...(outcome === 'missed' && { 'data-red': 'missed' })}
                        {...handlers(o, 'move')}
                      >
                        {pickedKeys.has(keyOf(o)) && <PickedMark />}
                        <b className={`relative block font-semibold ${pickedKeys.has(keyOf(o)) ? 'pl-4' : ''}`}>
                          <OutcomeMark o={o} outcome={outcome} />
                          {o.title}
                        </b>
                        <small className="text-muted tabular-nums">
                          {hm(o.s)}–{hm(o.e)}
                        </small>
                        {o.rrule && <Repeat aria-hidden size={11} className="absolute top-1.5 right-1.5 text-muted" />}
                        {onMove && !goesOn && (
                          <span
                            aria-hidden
                            className="absolute inset-x-0 bottom-0 h-1.5 cursor-ns-resize"
                            onPointerDown={(ev) => pointerDown(ev, o, 'resize')}
                          />
                        )}
                      </button>
                    )
                  })}
                {dayItems.map((o) => {
                  const dragged = drag?.key === keyOf(o) && !lifted && !carrying ? drag : null
                  const s = dragged?.s ?? o.s
                  const e = dragged?.e ?? o.e
                  const { lane, lanes: count } = lanes.get(o) ?? { lane: 0, lanes: 1 }
                  const real = dragged ? null : realLength(o)
                  const early = dragged || spansDays(s, e) ? null : earlyEnd(o)
                  const shownEnd = early ?? e
                  const group = groups.get(groupKey(o))
                  const state = threadState(o)
                  const outcome = outcomeOf(o, now, plan.meta.studyTime)
                  // Parts of one topic differ only in their counter: it is kept whole, and the topic is what gets cut.
                  const { topic, counter } = isSession(o) ? splitCounter(o.title) : { topic: o.title, counter: null }
                  const left = `calc(${(lane / count) * 100}% + 4px)`
                  const width = `calc(${100 / count}% - 8px)`
                  const slotEnd = ((e - d) / HOUR - minH) * hourHeight
                  const goesOn = spansDays(s, e)
                  return [
                    <button
                      key={keyOf(o)}
                      type="button"
                      className={`${EVENT} ${TOUCH_QUIET} @container ${lookOf(outcome, o)} ${isCheckpoint(o) && !o.done ? EVENT_CHECKPOINT : ''} ${dragged ? 'z-3 cursor-grabbing opacity-85 ring-2 ring-focus' : lit === o.uid && changed(o.uid) ? LIT : keyOf(o) === selectedKey || changed(o.uid) ? 'z-3 ring-2 ring-focus' : state === 'sister' ? SISTER : goesOn && pointed === keyOf(o) ? PAIRED : ''} ${goesOn ? CUT_BELOW : ''} ${pickedKeys.has(keyOf(o)) ? PICKED : ''} ${state === 'faded' ? FADED : ''} ${lifted?.key === keyOf(o) || carriedKeys.has(keyOf(o)) ? 'invisible' : ''} ${landedHere(arrived, o) ? 'lc-landed' : ''}`}
                      style={{
                        ...calendarColor(colorOf(o.calendar)),
                        top: ((s - startOfDay(s)) / HOUR - minH) * hourHeight + 1,
                        height: Math.max(
                          22,
                          ((Math.min(shownEnd, startOfDay(s) + DAY) - s) / HOUR) * hourHeight - (goesOn ? 1 : 3),
                        ),
                        left,
                        width,
                        transform: dragged?.shiftX ? `translateX(${dragged.shiftX}px)` : undefined,
                      }}
                      {...(changed(o.uid) ? { 'data-proposed': o.uid } : {})}
                      {...(lit === o.uid && changed(o.uid) ? { 'data-lit': true } : {})}
                      {...(landedHere(arrived, o) ? { 'data-landed': o.uid } : {})}
                      {...(outcome === 'missed' && { 'data-red': 'missed' })}
                      {...handlers(o, 'move')}
                    >
                      {real !== null && real < e - s && early === null && (
                        <span aria-hidden className={SLOT_LEFT} style={{ height: `${(1 - real / (e - s)) * 100}%` }} />
                      )}
                      {group && (
                        <span className="absolute inset-x-0 top-0">
                          <SittingBar bar={groupBar(group)} current={o.uid} size="strip" label={sittingLabel(group)} />
                        </span>
                      )}
                      {justDone.has(keyOf(o)) && (
                        <span aria-hidden className="lc-done-glow pointer-events-none absolute inset-0 bg-done/35" />
                      )}
                      {group && (
                        <span className="relative float-right ml-1 text-[0.75rem] whitespace-nowrap">
                          <PartMark
                            index={group.sittings.findIndex((sitting) => sitting.uid === o.uid) + 1}
                            count={group.sittings.length}
                            fit
                          />
                        </span>
                      )}
                      {counter && (
                        <span
                          aria-hidden
                          data-part
                          className="relative float-right ml-1 text-[0.75rem]/[1.5] font-medium whitespace-nowrap text-muted tabular-nums"
                        >
                          {counter.slice(1, -1)}
                        </span>
                      )}
                      {pickedKeys.has(keyOf(o)) && <PickedMark />}
                      <b className={`relative block font-semibold ${pickedKeys.has(keyOf(o)) ? 'pl-4' : ''}`}>
                        <OutcomeMark o={o} outcome={outcome} fresh={justDone.has(keyOf(o))} />
                        {topic}
                        {counter && <span className="sr-only"> {counter}</span>}
                      </b>
                      <small className="relative text-muted tabular-nums">
                        {hm(s)}–{hm(shownEnd)}
                        {real !== null && real !== e - s && (
                          <span className="ml-1 inline-flex items-center gap-0.5">
                            <Timer aria-hidden size={10} />
                            <span aria-hidden>
                              {clock(real)} {fmtDirection(real / (e - s))}
                            </span>
                            <span className="sr-only">
                              {m.grid_took({ time: fmtDuration(real) })} · {fmtRatio(real / (e - s))}
                            </span>
                          </span>
                        )}
                      </small>
                      {o.rrule && !group && (
                        <Repeat aria-hidden size={11} className="absolute top-1.5 right-1.5 text-muted" />
                      )}
                      {now !== null && !dragged && o.s <= now && now < o.e && (
                        <i
                          aria-hidden
                          className="absolute bottom-0 left-0 h-[3px] rounded-r-full bg-cal"
                          style={{ width: `${((now - o.s) / (o.e - o.s)) * 100}%` }}
                        />
                      )}
                      {onMove && (
                        <>
                          <span
                            aria-hidden
                            className="absolute inset-x-0 top-0 h-1.5 cursor-ns-resize"
                            onPointerDown={(ev) => pointerDown(ev, o, 'resize-start')}
                          />
                          {!goesOn && (
                            <span
                              aria-hidden
                              className="absolute inset-x-0 bottom-0 h-1.5 cursor-ns-resize"
                              onPointerDown={(ev) => pointerDown(ev, o, 'resize')}
                            />
                          )}
                        </>
                      )}
                    </button>,
                    proposed?.has(o.uid) && !dragged && (
                      // Outside the block, whose content is clipped, and straddling its ring.
                      <div
                        key={`${keyOf(o)}-from`}
                        aria-hidden
                        data-from={o.uid}
                        className="pointer-events-none absolute z-5 flex h-3.5 justify-end pr-1.5"
                        style={{ top: ((s - startOfDay(s)) / HOUR - minH) * hourHeight - 6, left, width }}
                      >
                        <span className="rounded-[4px] bg-focus px-1 text-[0.75rem]/[14px] font-semibold whitespace-nowrap text-surface tabular-nums">
                          {cameFrom(proposed.get(o.uid)?.s ?? s, s, weekStart, dayCount)}
                        </span>
                      </div>
                    ),
                    early !== null && (
                      <div
                        key={`${keyOf(o)}-freed`}
                        aria-hidden
                        data-freed={o.uid}
                        className={FREED}
                        style={{
                          ...calendarColor(colorOf(o.calendar)),
                          top: ((early - startOfDay(s)) / HOUR - minH) * hourHeight - 1,
                          height: ((e - early) / HOUR) * hourHeight - 1,
                          left,
                          width,
                        }}
                      />
                    ),
                    real !== null && real > e - s && (
                      <div
                        key={`${keyOf(o)}-over`}
                        aria-hidden
                        className={`${OVERRUN} ${state === 'faded' ? FADED : ''} ${carriedKeys.has(keyOf(o)) ? 'invisible' : ''}`}
                        style={{
                          ...calendarColor(colorOf(o.calendar)),
                          top: slotEnd - 2,
                          height: Math.min(((real - (e - s)) / HOUR) * hourHeight, height - slotEnd + 2),
                          left,
                          width,
                        }}
                      />
                    ),
                  ]
                })}
                {[...(proposed ?? [])].flatMap(([uid, was]) => {
                  const event = startOfDay(was.s) === d ? plan.events.find((e) => e.uid === uid) : undefined
                  if (!event) return []
                  const why = moveCauseNote(was.cause)
                  const place = {
                    ...calendarColor(colorOf(event.calendar)),
                    top: ((was.s - d) / HOUR - minH) * hourHeight + 1,
                    height: Math.max(22, ((Math.min(was.e, d + DAY) - was.s) / HOUR) * hourHeight - 3),
                  }
                  const says = (
                    <>
                      <span className="block truncate">{event.title}</span>
                      <span className="block truncate tabular-nums">
                        {m.proposal_ghost({
                          to: `${fmtShort(parseLocal(event.start))} ${hm(parseLocal(event.start))}`,
                        })}
                      </span>
                      {why && <span className="block truncate italic">{why}</span>}
                    </>
                  )
                  const ghost = (
                    <div
                      key={`was-${uid}`}
                      data-ghost={uid}
                      aria-hidden
                      {...(lit === uid ? { 'data-lit': true } : {})}
                      className={`absolute inset-x-1 z-1 overflow-hidden rounded-lg border-[1.5px] px-[7px] py-[3px] text-[0.75rem]/[1.3] text-muted ${lit === uid ? GHOST_LIT : 'border-dashed border-cal'} ${onLight ? '' : 'pointer-events-none'}`}
                      onPointerEnter={onLight && (() => onLight(uid))}
                      onPointerLeave={onLight && (() => onLight(null))}
                      style={place}
                    >
                      {says}
                    </div>
                  )
                  if (lit !== uid) return [ghost]
                  return [
                    ghost,
                    <div key={`over-${uid}`} data-ghost-over={uid} aria-hidden className={GHOST_OVER} style={place}>
                      {says}
                    </div>,
                  ]
                })}
                {carriedSlots
                  .filter((c) => c.s < d + DAY && c.e > d)
                  .map((c) => (
                    <CarriedPart
                      key={`carried-${keyOf(c.o)}`}
                      o={c.o}
                      s={c.s}
                      e={c.e}
                      day={d}
                      minH={minH}
                      hourHeight={hourHeight}
                      color={colorOf(c.o.calendar)}
                      count={countOf(c.o, d)}
                    />
                  ))}
                {[drawn && { ...drawn, title: '', calendar: '' }, dropping, timedDraft]
                  .flatMap((slot) => (slot !== null && slot.e > slot.s && startOfDay(slot.s) === d ? [slot] : []))
                  .slice(0, 1)
                  .map((slot) => (
                    <div
                      key="draft"
                      data-draft
                      className="pointer-events-none absolute inset-x-1 z-4 overflow-hidden rounded-lg border-2 border-dashed border-focus bg-[color-mix(in_srgb,var(--focus)_16%,transparent)] px-[7px] py-[3px] text-[0.75rem]/[1.3]"
                      style={{
                        top: ((slot.s - d) / HOUR - minH) * hourHeight + 1,
                        height: Math.max(22, ((slot.e - slot.s) / HOUR) * hourHeight - 3),
                      }}
                    >
                      <b className="block truncate font-semibold">{slot.title || m.new_event()}</b>
                      <small className="text-ink tabular-nums">
                        {hm(slot.s)}–{hm(slot.e)}
                      </small>
                    </div>
                  ))}
                {boxed && d >= boxed.fromDay && d <= boxed.toDay && (
                  <div
                    data-box
                    className="pointer-events-none absolute inset-x-0.5 z-4 border-2 border-dashed border-focus bg-[color-mix(in_srgb,var(--focus)_12%,transparent)]"
                    style={{
                      top: (boxed.from / HOUR - minH) * hourHeight,
                      height: Math.max(2, ((boxed.to - boxed.from) / HOUR) * hourHeight),
                    }}
                  />
                )}
                {now !== null && startOfDay(now) === d && (now - d) / HOUR >= minH && (now - d) / HOUR <= maxH && (
                  <div
                    data-red="now"
                    className="absolute inset-x-0 z-2 h-0.5 bg-today before:absolute before:-top-[3px] before:-left-1 before:size-2 before:rounded-full before:bg-today before:content-[''] after:absolute after:-top-[3px] after:-left-1 after:size-2 after:rounded-full after:bg-today after:content-[''] motion-safe:after:animate-ping motion-safe:after:[animation-iteration-count:3]"
                    style={{ top: ((now - d) / HOUR - minH) * hourHeight }}
                  />
                )}
              </div>
            )
          })}
          {thread && (
            <SittingThread
              key={thread.key}
              scroller={scroller}
              header={header}
              points={threadPoints(thread.events, { from: weekStart, to: weekStart + dayCount * DAY })}
              color={colorOf(thread.calendar)}
              gutter={gutter}
              marks={thread.marks}
              around={thread}
            />
          )}
          {line && (
            // Above the blocks, cased in the surface colour: in a chain shift it crosses the borders of the blocks
            // between the ghost and its session, and must read across them.
            <svg
              aria-hidden
              data-lit-line
              className="pointer-events-none absolute inset-0 z-5 size-full overflow-visible"
            >
              <line {...line} stroke="var(--surface)" strokeWidth={6} strokeLinecap="round" />
              <line {...line} stroke="var(--focus)" strokeWidth={2} strokeDasharray="5 4" strokeLinecap="round" />
              <circle cx={line.x2} cy={line.y2} r={3.5} fill="var(--focus)" />
            </svg>
          )}
        </div>
      </div>
      {turn.waiting !== 0 && (
        <>
          <div
            aria-hidden
            data-turn={turn.waiting < 0 ? 'back' : 'forward'}
            className={`pointer-events-none absolute inset-y-0 z-7 w-8 bg-focus motion-safe:animate-[lc-turn_500ms_linear_both] motion-reduce:opacity-40 ${turn.waiting < 0 ? 'rounded-l-2xl' : 'right-0 rounded-r-2xl'}`}
            style={turn.waiting < 0 ? { left: gutter } : undefined}
          />
          <span role="status" className="sr-only">
            {turn.waiting < 0 ? m.turn_soon_back() : m.turn_soon_forward()}
          </span>
        </>
      )}
      {/* Over the grid, not under it: the grid already ends where the window does. */}
      {!items.length && (
        <div className="pointer-events-none absolute inset-x-4 top-24 mx-auto w-fit max-w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-center text-[0.84375rem] text-muted shadow-card">
          {m.no_events_this_week()}
        </div>
      )}
    </div>
  )
}

/** The sign of a past outcome before a block's title: ✓, the word for skipped, or the red ring of a miss. */
function OutcomeMark({ o, outcome, fresh }: { o: Occurrence; outcome: Outcome; fresh?: boolean | undefined }) {
  if (outcome === 'done' || outcome === 'skipped') {
    return (
      <DoneMark
        unlogged={doneWithoutTime(o)}
        skipped={outcome === 'skipped'}
        fresh={fresh}
        className="mr-1 inline-block"
      />
    )
  }
  // In a block narrower than 6 rem the word would fill the line and push the title out: only a screen reader gets it.
  if (outcome === 'waiting') return <WaitingMark className="mr-1 @max-[6rem]:sr-only" />
  return outcome === 'missed' ? <MissedMark className="mr-1" /> : null
}
