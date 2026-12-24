import { fmtDay, fmtDuration } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  hm,
  isSession,
  outcomeOf,
  splitCounter,
  startOfDay,
  type Occurrence,
  type Outcome,
  type Plan,
  type PlanEvent,
} from '@lc/plan-domain'
import { dayClose } from '@lc/plan-domain/insights'
import { Button, calendarColor, Check, Dot, Hint, Menu, Timer, type MenuItem } from '@lc/ui'
import { useState, type ReactNode } from 'react'

import { startsText, type SessionActions } from '../../../shared/lib'
import { DoneMark, MissedMark, MoveResult, SessionBrief, WaitingMark, type MoveOutcome } from '../../../shared/ui'
import { closeLine, DayClose } from './DayClose'

interface Props {
  plan: Plan
  /**
   * Whether the close of the day is read out here when it comes; off where the page says it in the message of the
   * answer that closed the day, so one answer is one message
   */
  sayClose?: boolean | undefined
  /** Timed events from today on, in order */
  upcoming: Occurrence[]
  /** Minsk wall-clock ms; null before the clock is known, as on the server */
  now: number | null
  /** Called with the event that was clicked: the page opens its dialog */
  onSelect: (e: PlanEvent) => void
  /** Present when there is a focus page: called with the uid of the session to time there, and `start` to start it */
  onFocus?: ((uid: string, start?: boolean) => void) | undefined
  actions?: SessionActions | undefined
  /** A further section of the card, under today's events */
  children?: ReactNode
  /** What stands before the session the card shows starts (its brief); the card adds nothing of its own to it */
  prep?: ((uid: string) => ReactNode) | undefined
  /** A moment to show under today's close, such as a course just finished */
  moment?: ReactNode
  /**
   * `panel` in the side column; `home` at the top of the page on a phone: 44 px controls, a row's focus in its menu,
   * and a link to the calendar
   */
  layout?: 'panel' | 'home' | undefined
  /** The id of the calendar's controls, which the home links to */
  calendarId?: string | undefined
}

interface Sizes {
  title: string
  action: string
  row: string
  /** A square control: the tick's target, the row's focus button and its menu */
  control: string
  /** The tick's ring inside its target */
  tick: string
  menu: string
  /** The columns the parts of one topic stand in, as many as have room for a tick, a time and a menu */
  parts: string
  /** The line a one-click move leaves under the list */
  note: string
}

/** Sizes per layout: the home is for a thumb, the panel for a pointer (PH-touch). */
const SIZES: Record<'panel' | 'home', Sizes> = {
  panel: {
    title: 'text-[0.90625rem]/[1.35]',
    action: 'text-[0.84375rem]',
    row: 'py-1 text-[0.8125rem]/[1.35]',
    control: 'size-7',
    tick: 'size-4',
    menu: 'size-7! rounded-md! border-0! bg-transparent! text-[0.9375rem]! shadow-none!',
    parts: 'grid-cols-[repeat(auto-fill,minmax(7.25rem,1fr))]',
    note: 'text-[0.78125rem]',
  },
  home: {
    title: 'text-[1rem]/[1.35]',
    action: 'min-h-11 text-[0.9375rem]',
    row: 'min-h-11 py-2 text-[0.9375rem]/[1.35]',
    control: 'size-11',
    tick: 'size-[22px]',
    menu: 'size-11! rounded-lg! border-0! bg-transparent! text-[1.0625rem]! shadow-none!',
    parts: 'grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))]',
    note: 'text-[0.875rem]/[1.4]',
  },
}

/** Only a session that is not done can be timed: a gym slot or a finished session has nothing to log. */
const canFocus = (o: Occurrence) => isSession(o) && !o.done

/**
 * The day in runs: parts of one topic that follow each other are one run, everything else stands alone. Only
 * neighbours join, so the day still reads by the clock.
 */
function runsOf(day: Occurrence[]): [Occurrence, ...Occurrence[]][] {
  const runs: [Occurrence, ...Occurrence[]][] = []
  for (const o of day) {
    const last = runs.at(-1)
    const { topic, counter } = splitCounter(o.title)
    if (last && counter && last[0].calendar === o.calendar && splitCounter(last[0].title).topic === topic) last.push(o)
    else runs.push([o])
  }
  return runs
}

/** A session done or skipped before its time is up is behind you: the card goes on to the one still ahead. */
const stillOpen = (o: Occurrence) => !o.done && !o.skipped

/**
 * The session in progress with the time left, or the next one with the time until it starts, and under it every
 * event of today with its state: done, skipped, now, missed or its time. Every session that is not done has its own
 * way into the focus page, so the one to sit down with is picked here: the next by the clock is not always the one.
 * With `actions`, each open session of today has a tick, and a menu that skips it or moves it.
 * Once the day's last session is answered, the close of the day sits under the rows (REW-close-when).
 *
 * One component in two places (PH-one-widget): the side panel, and the home a phone opens on (`layout="home"`).
 */
export function NowNext({
  plan,
  upcoming,
  now,
  onSelect,
  onFocus,
  actions,
  children,
  prep,
  moment,
  layout = 'panel',
  calendarId,
  sayClose = true,
}: Props) {
  const [moved, setMoved] = useState<MoveOutcome>(null)
  if (now === null) return null
  const home = layout === 'home'
  const size = SIZES[layout]
  const today = startOfDay(now)
  const current = upcoming.find((o) => stillOpen(o) && o.s <= now && now < o.e)
  const next = upcoming.find((o) => stillOpen(o) && o.s > now)
  const shown = current ?? next
  const colorOf = (o: Occurrence | undefined) => plan.calendars.find((c) => c.id === o?.calendar)?.color
  // Every event of the day, done and skipped ones too: the day reads as a whole, with what is left of it.
  const todays = upcoming.filter((o) => startOfDay(o.s) === today)
  const close = dayClose(plan, now)
  // Ticking a session days ahead is taking it early: that stays in its menu, not under the thumb.
  const doneNow = actions && shown && isSession(shown) && startOfDay(shown.s) === today ? actions : undefined

  function menuOf(o: Occurrence, state: Outcome, part: boolean): MenuItem[] {
    if (!actions || !isSession(o)) return []
    if (state === 'skipped') return [{ id: 'unskip', label: m.unskip_session(), run: () => actions.unskip(o.uid) }]
    if (state === 'done') return []
    const touch = home ? 'min-h-11' : undefined
    return [
      ...((home || part) && onFocus
        ? [{ id: 'focus', label: m.focus_start_this(), run: () => onFocus(o.uid, true), className: touch }]
        : []),
      { id: 'skip', label: m.skip_session(), run: () => actions.skip(o.uid), className: touch },
      { id: 'move', label: m.move_next_free(), run: () => setMoved(actions.move(o) ?? 'none'), className: touch },
    ]
  }

  /** One event of today. A `part` of a topic whose name stands over its run shows its number and its time. */
  function row(o: Occurrence, part: boolean) {
    const state = outcomeOf(o, now, plan.meta.studyTime)
    const menu = menuOf(o, state, part)
    // Its state is a word, which half a line has no room for.
    const worded = state === 'missed' || state === 'waiting' || state === 'skipped'
    const closed = state === 'done' || state === 'skipped'
    const quiet = closed ? 'text-muted' : ''
    const tick = actions && isSession(o) && !closed ? actions : undefined
    // Parts of one long topic differ only in their counter, so it is kept whole and the topic is cut.
    const { topic, counter } = splitCounter(o.title)
    return (
      <li
        key={`${o.uid}-${o.s}`}
        className={`flex min-w-0 items-center ${part ? (worded ? 'col-span-full' : '') : 'gap-1'}`}
        style={calendarColor(colorOf(o))}
      >
        {tick ? (
          <button
            type="button"
            className={`-ml-1.5 grid flex-none place-items-center rounded-full hover:bg-surface-2 ${size.control}`}
            aria-label={m.tick_done({ title: o.title })}
            data-tip={m.tick_done({ title: o.title })}
            data-tick
            onClick={() => tick.done(o.uid)}
          >
            <span aria-hidden className={`rounded-full border-2 border-cal ${size.tick}`} />
          </button>
        ) : (
          <span aria-hidden className={`-ml-1.5 grid flex-none place-items-center ${size.control}`}>
            <Dot className="size-2" />
          </span>
        )}
        <button
          type="button"
          className={`flex min-w-0 flex-1 items-baseline rounded-md text-left hover:bg-surface-2 ${part ? 'gap-1.5 px-1' : 'gap-2 px-1.5'} ${size.row} ${state === 'now' ? 'bg-surface-2 font-semibold' : ''}`}
          data-tip={o.title}
          onClick={() => onSelect(o)}
        >
          <span className={part ? 'flex-none' : 'flex min-w-0 flex-1 gap-1'}>
            <span className={part ? 'sr-only' : `min-w-0 truncate ${quiet}`}>{topic}</span>
            {counter && (
              <span className={`flex-none tabular-nums ${quiet}`}>{part ? counter.slice(1, -1) : counter}</span>
            )}
          </span>
          <span
            className={`flex flex-none items-center gap-1 text-[0.75rem] tabular-nums ${state === 'now' ? 'text-focus' : 'text-muted-ink'}`}
          >
            {state === 'done' && <DoneMark unlogged={false} className="inline-block" />}
            {state === 'missed' ? (
              <MissedMark />
            ) : state === 'waiting' ? (
              <WaitingMark />
            ) : state === 'skipped' ? (
              m.skipped_mark()
            ) : state === 'now' ? (
              m.now_short()
            ) : (
              hm(o.s)
            )}
          </span>
        </button>
        {!home && !(part && menu.length > 0) && onFocus && canFocus(o) && (
          <button
            type="button"
            className={`grid flex-none place-items-center rounded-md text-focus hover:bg-surface-2 ${size.control}`}
            aria-label={m.focus_on({ title: o.title })}
            data-tip={m.focus_on({ title: o.title })}
            onClick={() => onFocus(o.uid)}
          >
            <Timer size={15} aria-hidden />
          </button>
        )}
        {menu.length > 0 && <Menu label={m.session_actions({ title: o.title })} items={menu} className={size.menu} />}
      </li>
    )
  }

  return (
    <section
      className="min-w-0 rounded-2xl border border-line bg-surface p-4"
      style={calendarColor(colorOf(shown))}
      data-layout={layout}
    >
      <h2 className="flex items-center gap-2 text-[0.75rem] font-semibold tracking-wide text-muted uppercase">
        {current && (
          // A few beats when the session starts, not for its whole length: blinking that goes on distracts.
          <i
            data-red="now"
            className="size-2 rounded-full bg-today motion-safe:animate-pulse motion-safe:[animation-iteration-count:2]"
          />
        )}
        {current ? m.now_label() : m.next_label()}
        <Hint title={m.help_next_title()} text={m.help_next()} touch={home} />
        {shown && (
          <em className="ml-auto font-medium tracking-normal normal-case not-italic tabular-nums">
            {current ? m.ends_in({ time: fmtDuration(current.e - now) }) : startsText(shown.s, now)}
          </em>
        )}
      </h2>
      {shown ? (
        <>
          <button type="button" className="mt-2 block w-full text-left" onClick={() => onSelect(shown)}>
            <b className={`flex items-baseline gap-2 font-semibold ${size.title}`}>
              <Dot className="size-2.5 -translate-y-px" />
              <span className="min-w-0">{shown.title}</span>
            </b>
            <span className="mt-1 block pl-[18px] text-[0.78125rem] text-muted tabular-nums">
              {startOfDay(shown.s) === today ? m.today() : fmtDay(shown.s)}, {hm(shown.s)}–{hm(shown.e)}
            </span>
            {isSession(shown) && !prep && (
              <span className="mt-1 block pl-[18px] empty:hidden">
                <SessionBrief event={shown} density="line" />
              </span>
            )}
            {current && (
              <span className="mt-2.5 block h-1.5 overflow-hidden rounded bg-line-soft">
                <i
                  className="block h-full rounded bg-cal"
                  style={{ width: `${((now - current.s) / (current.e - current.s)) * 100}%` }}
                />
              </span>
            )}
          </button>
          {prep && isSession(shown) && prep(shown.uid)}
          {((onFocus && canFocus(shown)) || doneNow) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {onFocus && canFocus(shown) && (
                <Button
                  className={`flex flex-[1_1_9rem] items-center justify-center gap-1.5 ${size.action}`}
                  icon={<Timer size={15} aria-hidden />}
                  label={m.focus_start_this()}
                  onClick={() => onFocus(shown.uid, true)}
                />
              )}
              {doneNow && (
                <Button
                  className={`flex flex-[1_1_7rem] items-center justify-center gap-1.5 ${size.action}`}
                  icon={<Check size={15} aria-hidden />}
                  label={m.mark_done()}
                  onClick={() => doneNow.done(shown.uid)}
                />
              )}
            </div>
          )}
        </>
      ) : (
        <p className="mt-2 text-[0.84375rem] text-muted">{m.nothing_planned()}</p>
      )}
      {(todays.length > 0 || shown) && (
        <>
          {/* Where focus goes when a finish card under the day is closed */}
          <h3
            tabIndex={-1}
            data-today-heading
            className="mt-3.5 flex items-baseline border-t border-line-soft pt-3 text-[0.75rem] font-semibold tracking-wide text-muted uppercase focus-visible:outline-2 focus-visible:outline-focus"
          >
            {m.today_title()}
          </h3>
          {todays.length === 0 && <p className="mt-1.5 text-[0.8125rem] text-muted">{m.today_none()}</p>}
          <ul className="mt-1 grid grid-cols-[minmax(0,1fr)] gap-0.5">
            {runsOf(todays).map((run) => {
              const [first] = run
              if (run.length === 1) return row(first, false)
              return (
                <li key={`${first.uid}-${first.s}`} data-topic-run>
                  <p className={`truncate font-semibold ${size.row}`} data-tip={splitCounter(first.title).topic}>
                    {splitCounter(first.title).topic}
                  </p>
                  <ul className={`grid gap-x-1 gap-y-0.5 ${size.parts}`}>{run.map((o) => row(o, true))}</ul>
                </li>
              )
            })}
          </ul>
          <MoveResult outcome={moved} size={size.note} />
          {close && <DayClose close={close} home={home} />}
        </>
      )}
      {/* There before the close comes: a region added with its text is not always read. */}
      <p role="status" className="sr-only" data-close-status>
        {close && sayClose ? closeLine(close) : ''}
      </p>
      {moment}
      {children && <div className="mt-3.5 border-t border-line-soft pt-3">{children}</div>}
      {home && calendarId && (
        <a
          href={`#${calendarId}`}
          className="mt-2 -mb-2 flex min-h-11 items-center justify-end text-[0.875rem] font-semibold text-focus"
        >
          {m.to_calendar()}
        </a>
      )}
    </section>
  )
}
