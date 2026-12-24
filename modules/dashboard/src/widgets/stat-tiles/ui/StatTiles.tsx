import { fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, countdown, parseLocal, startOfDay, ymd, type Plan } from '@lc/plan-domain'
import {
  finishRange,
  forecastGap,
  paceForecast,
  scheduleStatus,
  streakShown,
  type PlanStats,
} from '@lc/plan-domain/insights'
import { ArrowDown, calendarColor, ProgressRing } from '@lc/ui'
import { useMemo, type ReactNode } from 'react'

import { gapText, noDateText, useQuiet, weekShareText } from '../../../shared/lib'
import { CARD_ID } from '../../../shared/ui'

interface Props {
  plan: Plan
  /** `planStats(plan, now)`: the page computes it once for all its widgets */
  stats: PlanStats
  /** Wall-clock ms; null before the clock is known */
  now: number | null
  /** Present when the host can open Catch up: offered while the plan is behind */
  onCatchUp?: (() => void) | undefined
}

// Less than a quarter hour either way is the plan kept, not a lead or a debt.
const EVEN = 0.25

const signed = (value: number) => (value > 0 ? '+' : '−')

/**
 * The headline numbers: how much is done, Сделано к плану (`docs/specs/schedule.md`) in days of the plan's own
 * schedule with the hours under it, and how much time is left.
 */
export function StatTiles({ plan, stats, now, onCatchUp }: Props) {
  const quiet = useQuiet()
  const share = stats.planned ? stats.done / stats.planned : 0
  const status = now === null ? null : scheduleStatus(plan, now)
  const hours = status?.hours ?? 0
  const target = now === null ? null : countdown(plan, now)
  const deadline = target?.day ? parseLocal(`${target.day}T00:00`) : null
  const daysLeft = now === null || deadline === null ? null : Math.ceil((deadline - startOfDay(now)) / DAY)
  // The forecast of the course the days count to, not of the whole plan: Прогноз к цели of that course.
  const forecast = now === null || !target ? null : paceForecast(plan, now, target.calendar)
  const finish = forecast?.finish ?? null
  // Read from the props alone, so the thousand simulated futures run again only when the plan or the day changes.
  const range = useMemo(() => {
    const course = now === null ? null : countdown(plan, now)?.calendar
    return now === null || course === undefined || course === null ? null : finishRange(plan, now, { calendar: course })
  }, [plan, now])
  // A date whose futures do not all end within three years keeps its verdict and says why it has no range (SC-forecast-no-range).
  const noRange = finish !== null && range?.beyond ? ` · ${m.dash_forecast_no_range()}` : ''
  const course = now === null || !target ? null : scheduleStatus(plan, now, target.calendar)
  const gap = course === null || finish === null ? null : forecastGap(course, ymd(finish))
  // A date the course's own logged time does not back says so (SC-forecast-pool-named), and so does the share of the
  // week it took (SC-forecast-week-named). The verdict leads, so a narrow tile never cuts it.
  const weekly = weekShareText(forecast?.week)
  const vsTarget = ({ verdict }: { verdict: string }) =>
    forecast?.basis === 'plan'
      ? m.dash_forecast_vs_target_plan({ verdict })
      : forecast?.basis === 'all'
        ? weekly === null
          ? m.dash_forecast_vs_target_all({ verdict })
          : m.dash_forecast_vs_target_all_week({ share: weekly, verdict })
        : weekly === null
          ? m.dash_forecast_vs_target({ verdict })
          : m.dash_forecast_vs_target_week({ share: weekly, verdict })

  const deadlineNote =
    gap !== null && deadline !== null
      ? vsTarget({
          verdict: gapText(gap, course?.target ?? null, quiet),
        }) + noRange
      : forecast !== null && forecast.basis !== null && finish === null
        ? noDateText(forecast.week)
        : deadline !== null
          ? fmtDay(deadline)
          : undefined
  // An exam says both dates, plainly: the forecast above is against the day its material must end before.
  const exam = target?.exam
  const dated =
    exam && deadline !== null
      ? [
          deadlineNote,
          `${m.exam_on({ date: fmtDay(deadline) })} · ${m.exam_material_by({ date: fmtDay(parseLocal(`${exam.materialBy}T00:00`)) })}`,
        ]
          .filter(Boolean)
          .join(' · ')
      : deadlineNote
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      <Tile label={m.dash_progress()} to={CARD_ID.courses} className="col-span-2 lg:col-span-1">
        <span className="flex items-center gap-3">
          <span style={calendarColor('var(--done)')}>
            <ProgressRing value={share} size={46} label={m.dash_progress()} />
          </span>
          <b className="font-display text-[1.625rem]/[1.1] font-semibold tabular-nums">{Math.round(share * 100)}%</b>
        </span>
      </Tile>
      <Tile label={m.dash_hours()} to={CARD_ID.hours} note={m.dash_of({ total: fmtHours(stats.planned) })}>
        {fmtHours(stats.done)}
      </Tile>
      <Tile
        label={m.dash_sessions()}
        to={streakShown(plan) ? CARD_ID.streak : CARD_ID.courses}
        note={m.dash_of({ total: stats.sessions })}
      >
        {stats.doneSessions}
      </Tile>
      <Tile
        label={m.dash_done_vs_plan()}
        to={CARD_ID.weeks}
        note={
          Math.abs(hours) < EVEN
            ? m.dash_on_track()
            : status?.days === 0
              ? m.dash_days_even()
              : m.dash_in_hours({ hours: `${signed(hours)}${fmtHours(Math.abs(hours))}` })
        }
        action={
          hours <= -EVEN &&
          !quiet &&
          onCatchUp && (
            <button type="button" className="hit font-semibold text-focus hover:underline" onClick={onCatchUp}>
              {m.catchup()}
            </button>
          )
        }
      >
        {/* The arrow and the sign carry the meaning; the color only repeats it. */}
        {status === null ? (
          '—'
        ) : status.days === 0 ? (
          // Even by the days is not a tick while the hours are short: the tile's figure and its note must agree.
          Math.abs(hours) < EVEN ? (
            '✓'
          ) : (
            <span className={quiet ? '' : hours > 0 ? 'text-done-ink' : 'text-today-ink'}>
              {`${quiet ? '' : `${hours > 0 ? '▲' : '▼'}\u00a0`}${signed(hours)}${fmtHours(Math.abs(hours))}`}
            </span>
          )
        ) : (
          <span className={quiet ? '' : status.days > 0 ? 'text-done-ink' : 'text-today-ink'}>
            {`${quiet ? '' : `${status.days > 0 ? '▲' : '▼'}\u00a0`}${signed(status.days)}${m.dash_days({ count: Math.abs(status.days) })}`}
          </span>
        )}
      </Tile>
      <Tile label={m.dash_deadline()} to={CARD_ID.forecast} note={dated}>
        {daysLeft === null ? '—' : m.dash_days({ count: Math.max(0, daysLeft) })}
      </Tile>
    </div>
  )
}

function Tile({
  label,
  to,
  note,
  action,
  className = '',
  children,
}: {
  label: string
  /** The id of the card that explains the number: the tile is a link that scrolls to it */
  to: string
  note?: ReactNode
  /** A way to act on the number, under the note */
  action?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={`group relative min-w-0 rounded-2xl border border-line bg-surface px-4 py-3.5 transition-[border-color,box-shadow,translate] duration-150 focus-within:border-focus hover:border-focus hover:shadow-card motion-safe:hover:-translate-y-0.5 ${className}`}
    >
      {/* The label is the link, stretched over the tile, so the action under it stays a control of its own. */}
      <a
        href={`#${to}`}
        className="flex min-h-6 items-center justify-between gap-2 text-[0.78125rem] text-muted outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:outline-focus"
      >
        {label}
        <ArrowDown
          size={13}
          aria-hidden
          className="flex-none opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100"
        />
      </a>
      <div className="mt-1 font-display text-[1.375rem]/[1.2] font-semibold tabular-nums">{children}</div>
      {note && <div className="mt-1 text-[0.78125rem] break-words text-muted">{note}</div>}
      {action && <div className="relative z-1 mt-1.5 text-[0.8125rem]">{action}</div>}
    </div>
  )
}
