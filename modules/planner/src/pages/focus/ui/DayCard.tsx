import { fmtDay, fmtDuration, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  countdown,
  hm,
  isSession,
  outcomeOf,
  parseLocal,
  type Occurrence,
  type Plan,
  type PlanChange,
  ymd,
} from '@lc/plan-domain'
import type { DayEase, EasedDay, LateDay } from '@lc/plan-domain/focus'
import { dayClose, dayLoad, dayRows, lighterDay } from '@lc/plan-domain/insights'
import { calendarColor, Check, Dot } from '@lc/ui'
import { useState } from 'react'

import { DoneMark, MissedMark, MoveResult, WaitingMark, type MoveOutcome } from '../../../shared/ui'
import { DayClose } from '../../../widgets/now-next'
import { EaseOffer } from './EaseOffer'
import { LateOffer } from './LateOffer'

interface Props {
  plan: Plan
  /** Minsk wall-clock ms */
  now: number
  /** The session on the stopwatch card */
  picked: string | undefined
  /** The session whose time the stopwatch holds: Finish answers it, not a tick */
  timed: string | null
  /** A running stopwatch belongs to its session: no other can be picked */
  running: boolean
  busy: boolean
  onPick: (uid: string) => void
  /** Present where the plan can be changed; false when it was refused */
  onChange?: ((change: PlanChange) => Promise<boolean>) | undefined
  /** A tick was pressed: marking done goes the way every tick does, through the time dialog (FOC-tick-same-path) */
  onTick?: ((uid: string) => void) | undefined
  /** Moves today's last session to a later day, clear of the person's calendars; null when nothing is free */
  onLighten?: (() => Promise<{ outcome: MoveOutcome; back: PlanChange | null }>) | undefined
  /** What easing today in one way would move (CAP-light-step); present where the plan can be changed */
  onEase?: ((mode: DayEase) => Promise<EasedDay | null>) | undefined
  /** What a late start pushes on; null while the day keeps its hours */
  late: LateDay | null
  /** The plan's last step, by the moment it was made */
  lastStep: string | undefined
  /** Takes the plan's last step back */
  onMoveBack?: (() => Promise<void>) | undefined
}

/** Today by the clock: what is done, what is left and until when, the free time between, and the close of the day. */
export function DayCard(props: Props) {
  const {
    plan,
    now,
    picked,
    timed,
    running,
    busy,
    onPick,
    onChange,
    onTick,
    onLighten,
    onEase,
    late,
    lastStep,
    onMoveBack,
  } = props
  const [moved, setMoved] = useState<{ outcome: MoveOutcome; back: PlanChange | null } | null>(null)
  const rows = dayRows(plan, now)
  const load = dayLoad(plan, now)
  const close = dayClose(plan, now)
  const lighter = onLighten && !running && lighterDay(plan, now) !== null
  const easeable = rows.some((r) => r.kind === 'event' && isSession(r.event) && !r.event.done)
  const colorOf = (id: string) => plan.calendars.find((c) => c.id === id)?.color

  function mark(o: Occurrence) {
    const state = outcomeOf(o, now, plan.meta.studyTime)
    if (state === 'done') return <DoneMark unlogged={false} className="inline-block" />
    if (state === 'missed') return <MissedMark />
    if (state === 'waiting') return <WaitingMark />
    if (state === 'skipped') return m.skipped_mark()
    return state === 'now' ? m.now_short() : null
  }

  function row(o: Occurrence) {
    const session = isSession(o)
    const text = (
      <>
        <span className="w-10 flex-none text-[0.78125rem] text-muted tabular-nums">{hm(o.s)}</span>
        <Dot className="size-2 flex-none -translate-y-px" />
        <span className={`min-w-0 flex-1 ${o.done ? 'text-muted' : session ? 'font-semibold' : 'text-muted'}`}>
          {o.title}
        </span>
        <span className="flex-none text-[0.75rem] text-muted-ink">{mark(o)}</span>
      </>
    )
    const line = 'flex min-w-0 flex-1 items-baseline gap-2 rounded-lg px-2 py-1.5 text-left text-[0.84375rem]/[1.35]'
    return (
      <li key={`${o.uid}-${o.s}`} className="flex items-start" style={calendarColor(colorOf(o.calendar))}>
        {session && !o.done ? (
          <button
            type="button"
            className={`${line} hover:bg-surface-2 aria-pressed:bg-surface-2 pointer-coarse:min-h-11`}
            aria-pressed={o.uid === picked}
            disabled={running && o.uid !== picked}
            onClick={() => onPick(o.uid)}
          >
            {text}
          </button>
        ) : (
          <span className={line}>{text}</span>
        )}
        {onTick && session && !o.done && o.uid !== timed && (
          <button
            type="button"
            className="grid size-8 flex-none place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-done-ink disabled:opacity-40 pointer-coarse:size-11"
            aria-label={m.tick_done({ title: o.title })}
            data-tip={m.tick_done({ title: o.title })}
            disabled={busy}
            data-tick
            onClick={() => onTick(o.uid)}
          >
            <Check size={15} aria-hidden />
          </button>
        )}
      </li>
    )
  }

  async function lighten() {
    if (onLighten) setMoved(await onLighten())
  }
  async function takeBack(back: PlanChange) {
    if (await onChange?.(back)) setMoved(null)
  }

  // An exam is named plainly, in the muted ink at every distance: nearing it changes nothing about the colour.
  const next = countdown(plan, now)
  const exam = next?.exam && next.day !== null && next.day >= ymd(now) ? next : null
  return (
    <section aria-label={m.today_title()}>
      <h2 className="flex flex-wrap items-baseline justify-between gap-x-3 text-[0.75rem] font-semibold tracking-wide text-muted uppercase">
        {m.today_title()}
        {load && (
          <span className="font-medium tracking-normal normal-case tabular-nums" data-day-load>
            {m.day_left({ hours: fmtHours(load.hours), time: hm(load.end) })}
          </span>
        )}
      </h2>
      {exam?.exam && exam.day !== null && (
        <p className="mt-1.5 text-[0.8125rem] text-muted" data-exam-line>
          {m.exam_line({
            name: plan.calendars.find((c) => c.id === exam.calendar)?.name ?? '',
            date: fmtDay(parseLocal(`${exam.day}T00:00`)),
            material: fmtDay(parseLocal(`${exam.exam.materialBy}T00:00`)),
          })}
        </p>
      )}
      {onChange && <LateOffer late={late} busy={busy} lastStep={lastStep} onMove={onChange} onMoveBack={onMoveBack} />}
      {rows.length === 0 && <p className="mt-2 text-[0.8125rem] text-muted">{m.today_none()}</p>}
      <ul className="mt-2 grid gap-0.5">
        {rows.map((r) =>
          r.kind === 'event' ? (
            row(r.event)
          ) : (
            <li key={`free-${r.e}`} className="px-2 py-0.5 pl-[3.75rem] text-[0.78125rem] text-muted tabular-nums">
              {m.day_free({ time: fmtDuration(r.e - r.s) })}
            </li>
          ),
        )}
      </ul>
      {lighter && !moved && (
        <button
          type="button"
          className="mt-1.5 rounded-md px-2 py-1 text-[0.78125rem] font-medium text-focus hover:underline disabled:opacity-40 pointer-coarse:min-h-11"
          disabled={busy}
          title={m.day_lighten_hint()}
          onClick={() => void lighten()}
        >
          {m.day_lighten()}
        </button>
      )}
      {onChange && onEase && easeable && (
        <EaseOffer ease={onEase} busy={busy} lastStep={lastStep} onMove={onChange} onMoveBack={onMoveBack} />
      )}
      <div className="flex flex-wrap items-baseline gap-x-3 px-2">
        <MoveResult outcome={moved?.outcome ?? null} />
        {moved?.back && (
          <button
            type="button"
            className="hit text-[0.78125rem] font-semibold text-focus hover:underline disabled:opacity-40"
            disabled={busy}
            onClick={() => {
              if (moved.back) void takeBack(moved.back)
            }}
          >
            {m.undo()}
          </button>
        )}
      </div>
      {close && <DayClose close={close} home={false} />}
    </section>
  )
}
