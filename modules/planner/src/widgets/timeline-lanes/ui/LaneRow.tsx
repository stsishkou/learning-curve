import { fmtDay, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { courseShort, DAY, startOfDay } from '@lc/plan-domain'
import { laneSpare, type CalendarLane, type LaneChange, type LaneSessionState } from '@lc/plan-domain/insights'
import { calendarColor, Dot } from '@lc/ui'
import type { CSSProperties } from 'react'

import type { AwayRun } from '../../../shared/ui'
import { clampPct, dayMs, type Scale, type Ticks } from '../lib/scale'
import type { LaneEditing } from '../model/editing'
import { BAND, signed, spareText, span, targetText } from './lane-parts'
import { DeadlineHandle, FinishHandle, LaneBody, StartHandle } from './LaneHandles'

interface Props {
  /** The course as it is, or as the draft would leave it */
  lane: CalendarLane
  /** How the draft changes it: the course as it was is drawn under it */
  change?: LaneChange | undefined
  showBefore: boolean
  /** Sessions the draft gives another time */
  moved: ReadonlySet<string>
  scale: Scale
  ticks: Ticks
  /** Lines at each Monday, where weeks are wide enough to tell apart */
  weekLines: boolean
  /** Minsk wall-clock ms; null before the clock is known */
  now: number | null
  selected: boolean
  /** A re-balance of the course is being worked out */
  working: boolean
  /** Without it the lane only shows; it also waits for the clock, which says what "from today on" is */
  edit?: LaneEditing | undefined
  /** The draft keeps or sets the course's deadline: a drag does not take it along */
  fixedDeadline: boolean
  /** Id of the text that tells the slider keys */
  keysHint: string
  /** The days away that keep study off: the same band on every lane */
  away: readonly AwayRun[]
}

const MARK: Record<LaneSessionState, string> = {
  done: 'bg-cal',
  open: 'bg-[color-mix(in_srgb,var(--c)_55%,var(--surface))]',
  skipped: 'bg-surface ring-[1.5px] ring-muted',
  missed: 'bg-surface ring-[1.5px] ring-today',
}
const FADE = 24
const DIAMOND = 'absolute top-1/2 size-2.5 -translate-1/2 rotate-45 rounded-[2px]'
const SQUARE = 'absolute top-1/2 size-2.5 -translate-1/2 rounded-[2px]'

type Cut = 'start' | 'end' | 'both'

/** A bar cut by an edge of the drawn days fades out there instead of ending as if the course did. */
function fadeOf(cut: Cut | undefined): CSSProperties {
  if (cut === 'start') return { maskImage: `linear-gradient(to right, transparent, black ${FADE}px)` }
  if (cut === 'end') return { maskImage: `linear-gradient(to left, transparent, black ${FADE}px)` }
  if (cut === 'both') {
    return {
      maskImage: `linear-gradient(to right, transparent, black ${FADE}px, black calc(100% - ${FADE}px), transparent)`,
    }
  }
  return {}
}

/** The days a change moves the course by, at the place it shows best: its end, its start, or its deadline. */
function deltaOf(change: LaneChange): { days: number; at: number } | null {
  const { before, after } = change
  if (change.endDays) return { days: change.endDays, at: dayMs(after.last) + DAY }
  if (change.startDays) return { days: change.startDays, at: dayMs(after.first) }
  if (before.deadline !== null && after.deadline !== null && before.deadline !== after.deadline) {
    return { days: Math.round((dayMs(after.deadline) - dayMs(before.deadline)) / DAY), at: dayMs(after.deadline) }
  }
  return null
}

/** One course on the timeline: its name and dates, and a track with its sessions, spare or late days and deadline. */
export function LaneRow(props: Props) {
  const { lane, change, showBefore, moved, scale, ticks, weekLines, now, selected, working, edit, keysHint, away } =
    props
  const { fixedDeadline } = props
  const { calendar } = lane
  const color = calendarColor(calendar.color)
  const start = dayMs(lane.first)
  const end = dayMs(lane.last) + DAY
  const deadline = lane.deadline === null ? null : dayMs(lane.deadline)
  const planned = lane.target?.kind === 'planned' ? dayMs(lane.target.day) : null
  const exam = lane.exam ?? null
  const materialBy = exam === null ? null : dayMs(exam.materialBy)
  // Where the course's allowed days end: the start of the day its material must end before, of its deadline day, or
  // the end of its planned finish.
  const limit = materialBy ?? deadline ?? (planned === null ? null : planned + DAY)
  const from = scale.at(start)
  const to = scale.at(end)
  const cut: Cut | undefined = from < 0 ? (to > 100 ? 'both' : 'start') : to > 100 ? 'end' : undefined
  const today = now === null ? null : startOfDay(now)
  const todayAt = now === null ? null : scale.at(now)
  // The sessions a move takes along: every one still open, the missed ones with the rest.
  const moving = today === null ? [] : lane.sessions.filter((s) => s.state === 'open' || s.state === 'missed')
  const pause = lane.pause && lane.openFrom !== null ? { from: dayMs(lane.pause.from), to: dayMs(lane.openFrom) } : null
  const bar = `${BAND} rounded-full bg-[color-mix(in_srgb,var(--c)_24%,var(--surface))] ${working ? 'motion-safe:animate-pulse' : ''}`
  const handles = edit && today !== null ? { lane, scale, today } : null
  const { onStart, onFinish, onDeadline, onMove } = edit ?? {}
  const spare = laneSpare(lane)
  const short = courseShort(calendar)
  const before = change && showBefore ? change.before : null
  const oldDeadline = before?.deadline !== lane.deadline && before?.deadline ? dayMs(before.deadline) : null
  const delta = change ? deltaOf(change) : null

  return (
    <>
      <div
        className={`sticky left-0 z-20 flex min-w-0 flex-col justify-center gap-0.5 border-b border-line-soft px-3 py-1.5 md:px-4 ${selected ? 'bg-surface-2' : 'bg-surface'}`}
        style={color}
      >
        <div className="flex min-w-0 items-center gap-2 text-[0.8125rem]">
          <Dot className="size-2.5" />
          {/* The names column is 8.5 rem (136 px at the default size) under md: the course's short name stands there, where the full one is cut. */}
          {short === calendar.name ? (
            <span className="truncate font-medium" data-tip={calendar.name}>
              {calendar.name}
            </span>
          ) : (
            <>
              <span className="truncate font-medium md:hidden" data-tip={calendar.name}>
                {short}
              </span>
              <span className="hidden truncate font-medium md:inline" data-tip={calendar.name}>
                {calendar.name}
              </span>
            </>
          )}
          {change && (
            <span className="size-1.5 flex-none rounded-full bg-focus" data-tip={m.timeline_changed()}>
              <span className="sr-only">{m.timeline_changed()}</span>
            </span>
          )}
          <span className="ml-auto flex-none text-[0.75rem] text-muted tabular-nums">
            {lane.done}/{lane.total}
          </span>
        </div>
        <div className="truncate text-[0.75rem] text-muted tabular-nums">
          {m.timeline_dates({ from: fmtShort(start), to: fmtShort(end - DAY) })}
          {spare !== null && (
            <>
              {' · '}
              <span
                className={spare < 0 ? 'font-medium text-today-ink' : ''}
                data-red={spare < 0 ? 'late' : undefined}
                data-tip={lane.target ? targetText(lane.target) : undefined}
              >
                {spareText(spare)}
              </span>
            </>
          )}
        </div>
      </div>
      <div
        data-track
        aria-busy={working}
        className={`group/track relative h-12 border-b border-line-soft ${selected ? 'bg-[color-mix(in_srgb,var(--c)_7%,transparent)]' : ''}`}
        style={color}
      >
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          {away.map((run) => (
            <i
              key={run.from}
              data-away
              className="absolute inset-y-0 bg-[color-mix(in_srgb,var(--away)_14%,transparent)]"
              style={span(scale, run.from, run.to)}
            />
          ))}
          {weekLines &&
            ticks.mondays.map((t) => (
              <i key={t} className="absolute inset-y-0 w-px bg-line-soft" style={{ left: `${scale.at(t)}%` }} />
            ))}
          {ticks.months.map((t) => (
            <i key={t} className="absolute inset-y-0 w-px bg-line" style={{ left: `${scale.at(t)}%` }} />
          ))}
          {before && (
            <div
              data-before
              className="absolute top-[calc(50%+10px)] h-0 border-t-2 border-dashed border-cal opacity-70"
              style={span(scale, dayMs(before.first), dayMs(before.last) + DAY)}
            />
          )}
          {oldDeadline !== null && (
            <i
              data-before-deadline
              className={`${DIAMOND} border-[1.5px] border-ink opacity-45`}
              style={{ left: `${scale.at(oldDeadline)}%` }}
            />
          )}
          {/* Fades while the course is dragged: the ghost shows where it would go. */}
          <div data-course className="absolute inset-0 group-has-[[data-ghost]]/track:opacity-40">
            {pause ? (
              <>
                <div data-bar className={bar} style={span(scale, start, pause.from)} />
                <div
                  data-pause
                  className="absolute top-1/2 h-0 -translate-y-1/2 border-t-2 border-dotted border-cal opacity-60"
                  style={span(scale, pause.from, pause.to)}
                />
                <div data-bar className={bar} style={span(scale, pause.to, end)} />
              </>
            ) : (
              <div data-bar data-cut={cut} className={bar} style={{ ...span(scale, start, end), ...fadeOf(cut) }} />
            )}
            {materialBy !== null && deadline !== null && deadline > materialBy && (
              <div
                data-recall-margin
                className={`${BAND} bg-[color-mix(in_srgb,var(--c)_10%,transparent)]`}
                style={span(scale, materialBy, deadline)}
              />
            )}
            {limit !== null && limit > end && (
              <div
                className={`${BAND} bg-[repeating-linear-gradient(135deg,transparent_0_4px,var(--line)_4px_6px)]`}
                style={span(scale, end, limit)}
              />
            )}
            {limit !== null && limit < end && (
              <div
                data-red="late"
                className={`${BAND} bg-[color-mix(in_srgb,var(--today)_40%,transparent)]`}
                style={span(scale, Math.max(limit, start), end)}
              />
            )}
            {lane.sessions.map((session) => (
              <i
                key={session.uid}
                data-state={session.state}
                data-moved={moved.has(session.uid) || undefined}
                data-red={session.state === 'missed' ? 'missed' : undefined}
                className={`absolute top-1/2 size-2 -translate-1/2 rounded-full ${MARK[session.state]} ${moved.has(session.uid) ? 'outline-[1.5px] outline-offset-1 outline-focus outline-solid' : ''}`}
                style={{ left: `${scale.at(dayMs(session.day) + DAY / 2)}%` }}
              />
            ))}
          </div>
        </div>
        {delta && (
          <span
            aria-hidden
            className="pointer-events-none absolute top-0.5 z-10 ml-1.5 rounded-full bg-[color-mix(in_srgb,var(--focus)_14%,var(--surface))] px-1.5 text-[0.75rem]/[16px] font-semibold whitespace-nowrap text-focus tabular-nums"
            style={{ left: `${Math.min(92, clampPct(scale.at(delta.at)))}%` }}
          >
            {m.timeline_delta_days({ days: signed(delta.days) })}
          </span>
        )}
        {handles && edit && (
          <LaneBody
            {...handles}
            moving={moving}
            fixed={fixedDeadline}
            selected={selected}
            onSelect={() => edit.onSelect(calendar.id)}
            onMove={onMove && ((days) => onMove(calendar.id, days))}
          />
        )}
        {/* A course that ended before today has no day left to start on and still finish when it did. */}
        {handles && onStart && moving.length > 0 && lane.openFrom !== null && end > handles.today && (
          <StartHandle
            {...handles}
            describedBy={keysHint}
            from={lane.openFrom}
            moving={moving.length}
            onStart={(day) => onStart(calendar.id, day)}
          />
        )}
        {handles && onFinish && moving.length > 0 && (
          <FinishHandle
            {...handles}
            describedBy={keysHint}
            moving={moving.length}
            onFinish={(day) => onFinish(calendar.id, day)}
          />
        )}
        {lane.deadline !== null &&
          (handles && onDeadline ? (
            <DeadlineHandle
              {...handles}
              describedBy={keysHint}
              deadline={lane.deadline}
              exam={exam !== null}
              onDeadline={(day) => onDeadline(calendar.id, day)}
            />
          ) : (
            deadline !== null && (
              <span
                data-deadline
                data-exam={exam !== null || undefined}
                role="img"
                aria-label={exam ? m.exam_on({ date: fmtDay(deadline) }) : m.deadline_on({ date: fmtDay(deadline) })}
                data-tip={exam ? m.exam_on({ date: fmtDay(deadline) }) : m.deadline_on({ date: fmtDay(deadline) })}
                // A square for an exam, a diamond for a "finish by": the shape says which, not the colour.
                className={`${exam ? SQUARE : DIAMOND} bg-ink ring-2 ring-surface`}
                style={{ left: `${scale.at(deadline)}%` }}
              />
            )
          ))}
        {materialBy !== null && (
          <span
            data-material-by
            role="img"
            aria-label={m.exam_material_by({ date: fmtDay(materialBy) })}
            data-tip={m.exam_material_by({ date: fmtDay(materialBy) })}
            className="absolute inset-y-3 -ml-px w-0 border-l-2 border-ink/70"
            style={{ left: `${scale.at(materialBy)}%` }}
          />
        )}
        {planned !== null && (
          // Dashed, not a diamond: a day the course is meant to end by, which no rule holds it to.
          <span
            data-planned-finish
            role="img"
            aria-label={m.planned_finish_on({ date: fmtDay(planned) })}
            data-tip={m.planned_finish_on({ date: fmtDay(planned) })}
            className="absolute inset-y-2 -ml-px w-0 border-l-2 border-dashed border-ink/60"
            style={{ left: `${scale.at(planned + DAY)}%` }}
          />
        )}
        {todayAt !== null && todayAt >= 0 && todayAt <= 100 && (
          <i
            data-today
            aria-hidden
            className="pointer-events-none absolute inset-y-0 -ml-px w-0.5 bg-ink"
            style={{ left: `${todayAt}%` }}
          />
        )}
      </div>
    </>
  )
}
