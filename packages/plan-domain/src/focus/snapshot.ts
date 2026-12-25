import {
  awayDays,
  DAY,
  hiddenCalendarIds,
  isSession,
  occurrences,
  parseLocal,
  startOfDay,
  toLocalString,
  toMinsk,
  ymd,
  type AwayKind,
  type BusyBlock,
  type Plan,
  type PlanEvent,
  type Reminder,
  type StudyProgress,
} from '../core'
import { blockOf } from './blocks'
import { mayBePushed } from './postpone'
import { putOffOf, type FocusPutOff } from './put-off'
import { focusQueue, sessionToTime } from './queue'
import { elapsedAt, type FocusState } from './state'

const MINUTE = 60_000

/** What a row is: a session to time, one finished or given up, or something on the day that is no session */
export type FocusRowState = 'open' | 'done' | 'skipped' | 'event'

/** A session as a row of the queue shows it; in `today`, any event of the day */
export interface FocusSession {
  uid: string
  title: string
  /** The calendar's id */
  calendar: string
  calendarName: string
  /** The calendar's labels, such as a provider or a program; a screen may group by them */
  labels: string[]
  /** The calendar's colour, as the plan holds it */
  color: string
  /** Minsk wall-clock, `YYYY-MM-DDTHH:mm` */
  start: string
  end: string
  /** Planned minutes */
  planned: number
  /** Only an `open` row can be timed */
  state: FocusRowState
  allDay: boolean
  /** The event's own reminder: minutes before its start, or `off`; absent, it takes the lead a screen keeps */
  reminder?: Reminder
  /** In `today`, for who may command: what the next put-off may be; absent, the screen's own first step and no limit */
  putOff?: FocusPutOff
}

/** The block under way, as data: a screen works out how much of it has run from its own reading of the time. */
export interface FocusBlock {
  kind: 'work' | 'rest'
  /** ms of the whole block */
  length: number
  /** Stopwatch ms at which a work block began; for a rest, where work stopped */
  from: number
  /** Epoch ms when a rest ends; null at work */
  until: number | null
  /** Names the block: a new one turns the glass over */
  key: string
}

/** Everything a screen needs to draw the stopwatch and the queue, so it holds no rule of its own. */
/** A day away among the days a screen shows: today and the six after it */
export interface FocusAway {
  /** `YYYY-MM-DD` */
  day: string
  kind: AwayKind
  /** Its own name; without one, a screen names it by its kind */
  name?: string
  /** It keeps study off the day */
  blocks: boolean
}

/** How many days from today the snapshot's days away reach, today included */
export const AWAY_DAYS = 7

export interface FocusSnapshot {
  state: FocusState
  /** The server's clock when this was made: a screen measures against it, not against its own */
  now: number
  /** Today's list as the Focus page shows it, the timed session included */
  queue: FocusSession[]
  /** The open sessions after the queue, by start: a screen shows them when asked for more */
  more: FocusSession[]
  /** Everything on today's page of the plan, by start: sessions open or done, repeats, all-day marks */
  today: FocusSession[]
  /** The uid the page would time now; null when no session is open */
  current: string | null
  /** null when nothing is timed */
  block: FocusBlock | null
  /** false for a reader and on a read-only host: the state is then empty */
  canCommand: boolean
  /** How the day and the last two weeks stand against the plan; absent from a planner older than the field */
  progress?: StudyProgress
  /** The days away from today through the next six, by day; absent when there are none or from an older planner */
  away?: FocusAway[]
}

const plannedMs = (event: PlanEvent) => parseLocal(event.end) - parseLocal(event.start)

/**
 * The snapshot of `plan` and `state` at `now`, UTC epoch ms; `progress` is carried as given, and `busy`, the time taken
 * outside the plan, is what a put-off to another day goes around.
 */
export function focusSnapshot(
  plan: Plan,
  state: FocusState,
  now: number,
  canCommand: boolean,
  progress?: StudyProgress,
  busy: readonly BusyBlock[] = [],
): FocusSnapshot {
  const { watch } = state
  const lists = focusQueue(plan, toMinsk(now))
  const timed = watch ? plan.events.find((e) => e.uid === watch.uid) : undefined
  const listed = timed && !lists.queue.includes(timed) ? [timed, ...lists.queue] : lists.queue
  const calendars = new Map(plan.calendars.map((c) => [c.id, c]))
  const row = (e: PlanEvent): FocusSession => {
    const calendar = calendars.get(e.calendar)
    return {
      uid: e.uid,
      title: e.title,
      calendar: e.calendar,
      calendarName: calendar?.name ?? '',
      labels: [...(calendar?.labels ?? [])],
      color: calendar?.color ?? '',
      start: e.start,
      end: e.end,
      planned: plannedMs(e) / MINUTE,
      state: !isSession(e) ? 'event' : !e.done ? 'open' : e.skipped ? 'skipped' : 'done',
      allDay: e.allDay === true,
      ...(e.reminder === undefined ? {} : { reminder: e.reminder }),
    }
  }
  const day = startOfDay(toMinsk(now))
  // A repeat is written once in the plan, on its first day: the row carries the hours of today's.
  const today = occurrences(plan, day, day + DAY, hiddenCalendarIds(plan)).map((o) => {
    const { s, e, ...event } = o
    const putOff =
      canCommand && mayBePushed(event, watch?.uid ?? null) ? putOffOf(plan, state, o, now, busy) : undefined
    return {
      // What began on an earlier day is on today from its first minute: a screen sorts the day's rows by their start.
      ...row({ ...event, start: toLocalString(Math.max(s, day)), end: toLocalString(e) }),
      ...(putOff ? { putOff } : {}),
    }
  })
  const current = sessionToTime(lists, {
    now: toMinsk(now),
    picked: undefined,
    timed: watch?.uid ?? null,
    running: watch !== null && watch.startedAt !== null,
  })
  const block = watch
    ? blockOf({
        rhythm: state.rhythm,
        sitting: state.sitting,
        uid: watch.uid,
        planned: timed ? plannedMs(timed) : 0,
        elapsed: elapsedAt(watch, now),
        now,
      })
    : null
  const own = watch && state.sitting?.uid === watch.uid ? state.sitting : null
  const away = [...awayDays(plan, ymd(day), ymd(day + (AWAY_DAYS - 1) * DAY)).values()]
    .flat()
    .map(({ day: on, kind, name, blocks }): FocusAway => ({
      day: on,
      kind,
      ...(name === undefined ? {} : { name }),
      blocks,
    }))
  return {
    state,
    now,
    queue: listed.map(row),
    more: lists.more.filter((e) => e !== timed).map(row),
    today,
    current: current?.uid ?? null,
    block: block && {
      kind: block.kind,
      length: block.length,
      from: block.kind === 'work' ? elapsedAt(watch, now) - block.run : (own?.from ?? 0),
      until: block.kind === 'rest' ? (own?.restUntil ?? null) : null,
      key: block.key,
    },
    canCommand,
    ...(progress ? { progress } : {}),
    ...(away.length ? { away } : {}),
  }
}
