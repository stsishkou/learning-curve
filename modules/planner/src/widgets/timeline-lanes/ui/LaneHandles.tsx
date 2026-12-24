import { fmtDay, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { addDays, DAY, ymd } from '@lc/plan-domain'
import { clampLaneMove, laneMoveBounds, type CalendarLane, type LaneSession } from '@lc/plan-domain/insights'
import type { ReactNode } from 'react'

import { clampPct, dayMs, type Scale } from '../lib/scale'
import { useNudge } from '../model/use-nudge'
import { BAND, signed, spareDays, spareText, span } from './lane-parts'

interface Common {
  lane: CalendarLane
  scale: Scale
  /** Day ms of today */
  today: number
}

interface SliderProps extends Common {
  /** Id of the text that tells the keys */
  describedBy: string
}

// A short course is a narrow bar: its hit area grows past it to 24 px, and to 44 on a phone, without moving the bar.
const REACH =
  "after:absolute after:top-1/2 after:left-1/2 after:h-[max(100%,24px)] after:w-[max(100%,24px)] after:-translate-1/2 after:content-[''] max-md:after:h-[max(100%,44px)] max-md:after:w-[max(100%,44px)]"
const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus'
const HANDLE = `absolute inset-y-0 w-6 cursor-ew-resize rounded-md touch-none ${FOCUS}`

/** The result of a drag in words, over the place it points at. */
function Tip({ at, children }: { at: number; children: ReactNode }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute bottom-full z-30 mb-1 -translate-x-1/2 rounded-md bg-ink px-1.5 py-0.5 text-[0.75rem] font-medium whitespace-nowrap text-surface"
      style={{ left: `${Math.max(8, Math.min(92, at))}%` }}
    >
      {children}
    </span>
  )
}

const valueOf = (scale: Scale, t: number) => Math.round((t - scale.start) / DAY)

/**
 * The bar of a course: a click selects it; a drag moves its sessions that are not done by whole weeks, so each keeps
 * its weekday, and its deadline with them unless that is `fixed`.
 */
export function LaneBody({
  lane,
  scale,
  today,
  moving,
  fixed,
  selected,
  onSelect,
  onMove,
}: Common & {
  moving: LaneSession[]
  /** The deadline stays where it is when the course moves */
  fixed: boolean
  selected: boolean
  onSelect: () => void
  onMove?: ((days: number) => void) | undefined
}) {
  const [head] = moving
  const firstMoved = head ? dayMs(head.day) : null
  const bounds = laneMoveBounds(lane, ymd(today))
  const canMove = onMove !== undefined && firstMoved !== null && bounds !== null
  const nudge = useNudge({
    days: scale.days,
    step: 7,
    min: bounds?.min ?? 0,
    max: bounds?.max ?? 0,
    clamp: (offset) => (bounds ? clampLaneMove(bounds, offset) : 0),
    onCommit: (days) => onMove?.(days),
  })
  const start = dayMs(lane.first)
  const end = dayMs(lane.last) + DAY
  const shift = nudge.offset * DAY
  const left = clampPct(scale.at(start))
  const deadline = lane.deadline === null ? null : dayMs(lane.deadline)
  const late = deadline === null || !fixed ? 0 : spareDays(end - DAY + shift, deadline)
  return (
    <>
      <button
        type="button"
        aria-label={m.timeline_lane({
          name: lane.calendar.name,
          from: fmtDay(start),
          to: fmtDay(end - DAY),
          done: lane.done,
          total: lane.total,
        })}
        aria-pressed={selected}
        className={`absolute inset-y-1 rounded-md ${REACH} ${FOCUS} ${canMove ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
        style={{ left: `${left}%`, width: `${clampPct(scale.at(end)) - left}%` }}
        onClick={() => {
          if (!nudge.afterDrop()) onSelect()
        }}
        onPointerDown={canMove ? nudge.onPointerDown : undefined}
        onPointerMove={nudge.onPointerMove}
        onPointerUp={nudge.onPointerUp}
        onPointerCancel={nudge.onPointerCancel}
      />
      {shift !== 0 && firstMoved !== null && (
        <>
          <div data-ghost aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
            <div
              className={`${BAND} rounded-full border border-dashed border-cal bg-[color-mix(in_srgb,var(--c)_30%,transparent)]`}
              style={span(scale, firstMoved + shift, end + shift)}
            />
            {moving.map((session) => (
              <i
                key={session.uid}
                className="absolute top-1/2 size-1.5 -translate-1/2 rounded-full bg-cal"
                style={{ left: `${scale.at(dayMs(session.day) + DAY / 2 + shift)}%` }}
              />
            ))}
          </div>
          <Tip at={scale.at(firstMoved + shift)}>
            {m.timeline_shift_weeks({ weeks: signed(nudge.offset / 7) })} ·{' '}
            {m.timeline_sessions({ count: moving.length })} ·{' '}
            {m.timeline_dates({ from: fmtShort(firstMoved + shift), to: fmtShort(end - DAY + shift) })}
            {deadline !== null && !fixed && ` · ${m.deadline_on({ date: fmtShort(deadline + shift) })}`}
            {late < 0 && ` · ${spareText(late)}`}
          </Tip>
        </>
      )}
    </>
  )
}

/**
 * The start of what is left of a course, moved by days to ask for it to go on from the day it points at and finish
 * when it does now. It lies before the day, so that on a short course it never covers the end.
 */
export function StartHandle({
  lane,
  scale,
  today,
  describedBy,
  from,
  moving,
  onStart,
}: SliderProps & { from: string; moving: number; onStart: (day: string) => void }) {
  const first = dayMs(from)
  const last = dayMs(lane.last)
  const nudge = useNudge({
    days: scale.days,
    step: 1,
    min: Math.round((today - first) / DAY),
    max: Math.round((last - first) / DAY),
    onCommit: (days) => onStart(addDays(from, days)),
  })
  const day = first + nudge.offset * DAY
  const at = scale.at(day)
  return (
    <>
      <span
        role="slider"
        tabIndex={0}
        aria-label={m.timeline_start({ name: lane.calendar.name })}
        aria-valuemin={valueOf(scale, Math.min(today, first))}
        aria-valuemax={valueOf(scale, last)}
        aria-valuenow={valueOf(scale, day)}
        aria-valuetext={fmtDay(day)}
        aria-describedby={describedBy}
        className={`${HANDLE} z-10 -ml-6 flex items-center justify-end`}
        style={{ left: `${clampPct(at)}%` }}
        onPointerDown={nudge.onPointerDown}
        onPointerMove={nudge.onPointerMove}
        onPointerUp={nudge.onPointerUp}
        onPointerCancel={nudge.onPointerCancel}
        onKeyDown={nudge.onKeyDown}
        onBlur={nudge.onBlur}
      >
        <i className="-mr-0.5 h-3.5 w-1 rounded-full bg-cal" />
      </span>
      {nudge.offset !== 0 && (
        <>
          <i
            aria-hidden
            className="pointer-events-none absolute inset-y-0 -ml-px w-0.5 bg-cal"
            style={{ left: `${clampPct(at)}%` }}
          />
          <Tip at={at}>
            {m.timeline_start_day({ day: fmtShort(day) })} · {m.timeline_finish_stays({ day: fmtShort(last) })} ·{' '}
            {m.timeline_sessions({ count: moving })}
          </Tip>
        </>
      )}
    </>
  )
}

/** The end of a course, moved by days to ask for a re-balance that finishes by the day it points at. */
export function FinishHandle({
  lane,
  scale,
  today,
  describedBy,
  moving,
  onFinish,
}: SliderProps & { moving: number; onFinish: (day: string) => void }) {
  const last = dayMs(lane.last)
  const earliest = Math.max(today, lane.openFrom === null ? today : dayMs(lane.openFrom))
  const nudge = useNudge({
    days: scale.days,
    step: 1,
    min: Math.round((earliest - last) / DAY),
    max: Math.round((scale.end - DAY - last) / DAY),
    onCommit: (days) => onFinish(addDays(lane.last, days)),
  })
  const day = last + nudge.offset * DAY
  const at = scale.at(day + DAY)
  return (
    <>
      <span
        role="slider"
        tabIndex={0}
        aria-label={m.timeline_finish({ name: lane.calendar.name })}
        aria-valuemin={valueOf(scale, earliest)}
        aria-valuemax={valueOf(scale, scale.end - DAY)}
        aria-valuenow={valueOf(scale, day)}
        aria-valuetext={fmtDay(day)}
        aria-describedby={describedBy}
        className={`${HANDLE} z-10 -ml-6 flex items-center justify-end`}
        style={{ left: `${clampPct(at)}%` }}
        onPointerDown={nudge.onPointerDown}
        onPointerMove={nudge.onPointerMove}
        onPointerUp={nudge.onPointerUp}
        onPointerCancel={nudge.onPointerCancel}
        onKeyDown={nudge.onKeyDown}
        onBlur={nudge.onBlur}
      >
        <i className="-mr-0.5 h-3.5 w-1 rounded-full bg-cal" />
      </span>
      {nudge.offset !== 0 && (
        <>
          <i
            aria-hidden
            className="pointer-events-none absolute inset-y-0 -ml-px w-0.5 bg-cal"
            style={{ left: `${clampPct(at)}%` }}
          />
          <Tip at={at}>
            {m.timeline_finish_by({ day: fmtShort(day) })} · {m.timeline_sessions({ count: moving })}
          </Tip>
        </>
      )}
    </>
  )
}

/** The deadline of a course, moved by days. */
export function DeadlineHandle({
  lane,
  scale,
  today,
  describedBy,
  deadline: day0,
  exam,
  onDeadline,
}: SliderProps & { deadline: string; exam: boolean; onDeadline: (day: string) => void }) {
  const deadline = dayMs(day0)
  const nudge = useNudge({
    days: scale.days,
    step: 1,
    min: Math.round((today - deadline) / DAY),
    max: Math.round((scale.end - DAY - deadline) / DAY),
    onCommit: (days) => onDeadline(addDays(day0, days)),
  })
  const day = deadline + nudge.offset * DAY
  return (
    <>
      {nudge.offset !== 0 && (
        <i
          aria-hidden
          className="pointer-events-none absolute top-1/2 size-2.5 -translate-1/2 rotate-45 rounded-[2px] bg-ink opacity-30"
          style={{ left: `${scale.at(deadline)}%` }}
        />
      )}
      {/* Over the end of the course when the two meet, under the names the days scroll past (z-20). */}
      <span
        role="slider"
        tabIndex={0}
        aria-label={m.timeline_deadline({ name: lane.calendar.name })}
        aria-valuemin={valueOf(scale, Math.min(today, deadline))}
        aria-valuemax={valueOf(scale, scale.end - DAY)}
        aria-valuenow={valueOf(scale, day)}
        aria-valuetext={fmtDay(day)}
        aria-describedby={describedBy}
        data-tip={exam ? m.exam_on({ date: fmtDay(day) }) : m.deadline_on({ date: fmtDay(day) })}
        className={`${HANDLE} z-[15] -ml-3 grid place-items-center`}
        style={{ left: `${clampPct(scale.at(day))}%` }}
        onPointerDown={nudge.onPointerDown}
        onPointerMove={nudge.onPointerMove}
        onPointerUp={nudge.onPointerUp}
        onPointerCancel={nudge.onPointerCancel}
        onKeyDown={nudge.onKeyDown}
        onBlur={nudge.onBlur}
      >
        <i
          data-deadline
          data-exam={exam || undefined}
          className={`size-2.5 rounded-[2px] bg-ink ring-2 ring-surface ${exam ? '' : 'rotate-45'}`}
        />
      </span>
      {nudge.offset !== 0 && (
        <Tip at={scale.at(day)}>
          {m.deadline_on({ date: fmtShort(day) })} · {spareText(spareDays(dayMs(lane.last), day))}
        </Tip>
      )}
    </>
  )
}
