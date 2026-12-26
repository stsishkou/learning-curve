import { fmtDay, fmtHours, fmtPercent, fmtRatio, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  MIN_LOGGED,
  countdown,
  courseProgress,
  doneWithoutTime,
  parseLocal,
  ymd,
  type Accuracy,
  type Plan,
} from '@lc/plan-domain'
import {
  MIN_WEEKS,
  ODDS_GOAL,
  finishOdds,
  finishRange,
  forecastAccuracy,
  forecastGap,
  forecastPools,
  paceForecast,
  scheduleStatus,
  weekShare,
  type FinishRange,
  type NoRange,
  type PaceBasis,
  type ScheduleStatus,
  type Target,
  type WeekShare,
} from '@lc/plan-domain/insights'
import { calendarColor, Dot, Hint } from '@lc/ui'
import { useMemo, type MouseEvent } from 'react'

import { forecastNote, gapText, noDateLine, useQuiet } from '../../../shared/lib'
import { Card, DATA_TABLE, CARD_ID } from '../../../shared/ui'

interface Props {
  plan: Plan
  /** Wall-clock ms; null before the clock is known */
  now: number | null
  /** Present when the host can open the done sessions without a time to fill them in */
  onFillTimes?: (() => void) | undefined
  /** Present when the host can open Reschedule: offered for a course whose forecast passes its deadline */
  onReschedule?: ((calendar: string) => void) | undefined
}

/**
 * Прогноз к цели (`docs/specs/schedule.md`) for a forecast that ends on `finish`, in words: against the course's
 * deadline or planned finish, else against its own plan.
 */
function Verdict({ gap, target, percent }: { gap: number; target: Target | null; percent: number | null }) {
  const quiet = useQuiet()
  if (quiet) {
    const plain = target
      ? gapText(gap, target, true)
      : gap === 0
        ? m.forecast_on_time()
        : gap < 0
          ? m.forecast_quiet_after({ count: -gap })
          : m.forecast_quiet_before({ count: gap })
    return <span className="text-muted">{plain}</span>
  }
  if (gap < 0) {
    return <span className="text-today-ink">▼ {target ? gapText(gap, target) : m.forecast_late({ count: -gap })}</span>
  }
  // A tick or a margin is a claim the forecast's own goal must back (FO-on-time): below it the row leads with the chance.
  if (percent !== null && percent < ODDS_GOAL * 100) {
    return (
      <span className="text-muted">
        {m.forecast_chance({ percent })} ·{' '}
        {gap === 0 ? m.forecast_median_tight() : m.forecast_median_spare({ count: gap })}
      </span>
    )
  }
  const bare = percent === null
  if (gap > 0) {
    return (
      <span className="text-done-ink">
        ▲ {target ? gapText(gap, target) : m.forecast_early({ count: gap })}
        {bare && ` · ${m.forecast_by_plan()}`}
      </span>
    )
  }
  return (
    <span className="text-muted">
      ✓ {target ? gapText(0, target) : m.forecast_on_time()}
      {bare && ` · ${m.forecast_by_plan()}`}
    </span>
  )
}

/**
 * The pool a forecast took, under its date and range (SC-forecast-pool-named); nothing for the course's own pace. The
 * week share is one for every row, so the card says it once, under the table.
 */
function Basis({ basis }: { basis: PaceBasis | null }) {
  const note = forecastNote(basis)
  if (!note) return null
  return (
    <span className="block text-[0.75rem] text-muted" data-basis={basis}>
      {note}
    </span>
  )
}

/** The share of its plan a week ahead gets done in every forecast of the card, said once under the table (SC-forecast-week-named). */
function weekLine(week: WeekShare, byPlan: boolean): string {
  if (week.basis === 'worked') return m.dash_forecast_week_worked({ share: fmtPercent(week.share), count: week.weeks })
  if (byPlan) return m.dash_forecast_week_plan()
  return m.dash_forecast_week_budget({ count: week.weeks, needed: MIN_WEEKS })
}

/**
 * A course's pace with the logged sessions it rests on; no pace until there are enough of them. Its notes stand under
 * it in the table's column, and follow it on its line where the row folds it.
 */
function Pace({ accuracy, inline = false }: { accuracy: Accuracy; inline?: boolean }) {
  if (!accuracy.done) return '—'
  const note = inline ? 'text-muted before:content-["_·_"]' : 'block text-[0.75rem] text-muted'
  return (
    <>
      {accuracy.pace === null ? '—' : fmtRatio(accuracy.pace)}
      <span className={note}>{m.dash_pace_logged({ logged: accuracy.logged, done: accuracy.done })}</span>
      {accuracy.pace === null ? (
        <span className={note}>{m.dash_pace_wait({ count: MIN_LOGGED })}</span>
      ) : (
        accuracy.ifPlanned !== null && (
          <span className={note}>{m.dash_pace_if_planned({ pace: fmtRatio(accuracy.ifPlanned) })}</span>
        )
      )}
    </>
  )
}

/** What a pace's hours come to, no finer than its spread allows: a half hour, a whole one from ten (FO-estimate). */
const roundedNeed = (hours: number): number => {
  const step = hours >= 10 ? 1 : 0.5
  return Math.round(hours / step) * step
}

/** A cell of the columns a table narrower than 560 px folds into the second line of its row (PRG-forecast-phone). */
const WIDE_ONLY = 'hidden @min-[560px]:table-cell'

/** Runs an action offered inside a help note, and closes the note it was pressed in. */
const act = (run: () => void) => (e: MouseEvent<HTMLElement>) => {
  e.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover()
  run()
}

interface HelpProps {
  /** Done sessions without a logged time */
  unlogged: number
  /** Logged sessions in all */
  logged: number
  /** The first course forecast past its deadline */
  late: { id: string; name: string } | undefined
  onFillTimes?: (() => void) | undefined
  onReschedule?: ((calendar: string) => void) | undefined
}

/**
 * The note behind the card's help mark: how to read each column, what the forecast assumes, and the one thing worth
 * doing now with its button, so the note answers "what is this and what do I do" without another screen.
 */
function ForecastHelp({ unlogged, logged, late, onFillTimes, onReschedule }: HelpProps) {
  const quiet = useQuiet()
  const action = 'mt-1 block font-semibold text-focus hover:underline'
  return (
    <>
      <b>{m.help_forecast_read()}</b>
      <ul>
        <li>{m.help_forecast_legend_pace({ count: MIN_LOGGED })}</li>
        <li>{m.help_forecast_legend_left()}</li>
        <li>{m.help_forecast_legend_dates()}</li>
        <li>{m.help_forecast_legend_range()}</li>
        <li>{m.help_forecast_legend_week({ count: MIN_WEEKS })}</li>
      </ul>
      <b>{m.help_forecast_expect()}</b>
      <p>{m.help_forecast_expect_text()}</p>
      <b>{m.help_forecast_advice()}</b>
      <p data-advice>
        {unlogged > 0 ? (
          <>
            {m.help_forecast_advice_fill({ count: unlogged })}
            {onFillTimes && (
              <button type="button" className={action} onClick={act(onFillTimes)}>
                {m.unlogged_fill()}
              </button>
            )}
          </>
        ) : late && quiet ? (
          m.help_forecast_advice_quiet()
        ) : late ? (
          <>
            {m.help_forecast_advice_late({ name: late.name })}
            {onReschedule && (
              <button type="button" className={action} onClick={act(() => onReschedule(late.id))}>
                {m.reschedule()}
              </button>
            )}
          </>
        ) : logged < MIN_LOGGED ? (
          m.help_forecast_advice_wait({ count: MIN_LOGGED })
        ) : (
          m.help_forecast_advice_ok()
        )}
      </p>
    </>
  )
}

/**
 * The plan corrected by reality: how long a planned hour takes in each course, judged by the time logged on done
 * sessions, and the day the rest will be finished at that pace.
 */
export function PaceForecast({ plan, now, onFillTimes, onReschedule }: Props) {
  const quiet = useQuiet()
  const ranges = useMemo(
    () =>
      new Map<string, FinishRange | NoRange | null>(
        now === null
          ? []
          : courseProgress(plan).map((c) => [c.calendar.id, finishRange(plan, now, { calendar: c.calendar.id })]),
      ),
    [plan, now],
  )
  if (now === null) return null
  const courses = courseProgress(plan)
  const rows = courses.map((course) => ({
    course,
    forecast: paceForecast(plan, now, course.calendar.id),
    accuracy: forecastAccuracy(plan, now, course.calendar.id),
  }))
  const logged = rows.reduce((sum, row) => sum + row.forecast.logged, 0)
  const unlogged = plan.events.filter(doneWithoutTime).length
  const statuses = new Map<string, ScheduleStatus>(
    courses.map((course) => [course.calendar.id, scheduleStatus(plan, now, course.calendar.id)]),
  )
  const gapOf = (calendar: string, finish: number | null) => {
    const status = statuses.get(calendar)
    return status && finish !== null ? forecastGap(status, ymd(finish)) : null
  }
  const next = countdown(plan, now)
  const towards = next?.day ? rows.find((row) => row.course.calendar.id === next.calendar) : undefined
  const deadline = next?.day ? parseLocal(`${next.day}T00:00`) : null
  const margin = towards ? gapOf(towards.course.calendar.id, towards.forecast.finish) : null
  const name = towards ? towards.course.calendar.name : ''
  const lateRow = rows.find(({ course, forecast }) => {
    const gap = gapOf(course.calendar.id, forecast.finish)
    return statuses.get(course.calendar.id)?.target?.kind === 'deadline' && gap !== null && gap < 0
  })
  const lateCourse = lateRow && { id: lateRow.course.calendar.id, name: lateRow.course.calendar.name }
  const week = weekShare(plan, now)
  const chances = new Map(
    quiet ? [] : finishOdds(plan, now, { advice: false }).map((odds) => [odds.calendar, odds.percent] as const),
  )
  // The footer's words are a claim too: the same rule as the row's (FO-on-time).
  const claimed = (text: string, gap: number, percent: number | null): string => {
    if (quiet || gap < 0) return text
    if (percent === null) return `${text} · ${m.forecast_by_plan()}`
    if (percent >= ODDS_GOAL * 100) return text
    return `${m.forecast_chance({ percent })} · ${gap === 0 ? m.forecast_median_tight() : m.forecast_median_spare({ count: gap })}`
  }
  const open = rows.some((row) => row.forecast.basis !== null)
  // A course with work left and no date: the reason is the plan's, so the card says it once and the rows a dash.
  const undated = (forecast: (typeof rows)[number]['forecast']) =>
    forecast.basis !== null && forecast.planned !== null && forecast.finish === null
  const towardsNote = towards ? forecastNote(towards.forecast.basis) : ''

  return (
    <Card
      id={CARD_ID.forecast}
      name="forecast"
      title={m.dash_forecast_title()}
      hint={m.dash_forecast_hint()}
      help={
        <Hint title={m.help_forecast_title()}>
          <ForecastHelp
            unlogged={unlogged}
            logged={logged}
            late={lateCourse}
            onFillTimes={onFillTimes}
            onReschedule={onReschedule}
          />
        </Hint>
      }
    >
      {!logged && <p className="mb-3 text-[0.8125rem] text-muted">{m.dash_forecast_none()}</p>}
      {unlogged > 0 && (
        <p className="mb-3 flex flex-wrap items-baseline gap-x-3 text-[0.8125rem] text-muted">
          <span>{m.unlogged_bar({ count: unlogged })}</span>
          {onFillTimes && (
            <button type="button" className="hit font-semibold text-focus hover:underline" onClick={onFillTimes}>
              {m.unlogged_fill()}
            </button>
          )}
        </p>
      )}
      {rows.some((row) => undated(row.forecast)) && (
        <p className="mb-3 text-[0.8125rem] text-muted" data-no-date>
          {noDateLine(week)}
        </p>
      )}
      {/* Like a missing date, a missing range has the plan's reason: said once, and the rows keep their dates. */}
      {rows.some((row) => !undated(row.forecast) && ranges.get(row.course.calendar.id)?.beyond) && (
        <p className="mb-3 text-[0.8125rem] text-muted" data-no-range>
          {m.dash_forecast_no_range_card()}
        </p>
      )}
      {/* Narrower than 560 px, the pace and what is left fold under each row, so По плану and Прогноз stay in view. */}
      <div className="@container overflow-x-auto">
        <table className={`${DATA_TABLE} @min-[560px]:min-w-[560px]`}>
          <thead>
            <tr className="border-b border-line text-left text-muted">
              {[
                m.dash_forecast_course(),
                m.dash_forecast_pace(),
                m.dash_forecast_left(),
                m.dash_forecast_plan(),
                m.dash_forecast_real(),
              ].map((label, i) => (
                <th
                  key={label}
                  scope="col"
                  className={`py-1.5 font-medium ${i ? 'pl-3' : 'pr-3'} ${i === 1 || i === 2 ? WIDE_ONLY : ''}`}
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          {rows.map(({ course, forecast, accuracy }) => {
            const range = ranges.get(course.calendar.id)
            const target = statuses.get(course.calendar.id)?.target ?? null
            const gap = gapOf(course.calendar.id, forecast.finish)
            const late = target?.kind === 'deadline' && gap !== null && gap < 0
            const left =
              forecast.basis === null
                ? m.dash_forecast_done()
                : Math.abs(roundedNeed(forecast.needed) - forecast.remaining) < 0.05
                  ? fmtHours(forecast.remaining)
                  : m.dash_forecast_left_value({
                      planned: fmtHours(forecast.remaining),
                      needed: fmtHours(roundedNeed(forecast.needed)),
                    })
            // A course's two rows are one group; the second shows only where the table folds.
            return (
              <tbody key={course.calendar.id} className="border-b border-line-soft last:border-b-0">
                <tr className="align-top">
                  <th
                    scope="row"
                    className="py-2 pr-3 text-left font-medium"
                    style={calendarColor(course.calendar.color)}
                  >
                    <span className="flex items-baseline gap-2">
                      <Dot className="size-2.5 -translate-y-px" />
                      {course.calendar.name}
                    </span>
                  </th>
                  <td className={`py-2 pl-3 ${WIDE_ONLY}`}>
                    <Pace accuracy={accuracy} />
                  </td>
                  <td className={`py-2 pl-3 ${WIDE_ONLY}`}>{left}</td>
                  <td className="py-2 pl-3">{forecast.planned === null ? '—' : fmtShort(forecast.planned)}</td>
                  <td className="py-2 pl-3">
                    {forecast.basis === null || forecast.planned === null || forecast.finish === null ? (
                      '—'
                    ) : (
                      <>
                        {fmtShort(forecast.finish)}
                        {gap !== null && (
                          <span className="block text-[0.75rem]">
                            <Verdict
                              gap={gap}
                              target={target}
                              percent={target?.kind === 'deadline' ? (chances.get(course.calendar.id) ?? null) : null}
                            />
                          </span>
                        )}
                        {range && !range.beyond && (
                          <span className="block text-[0.75rem] text-muted">
                            {range.likely === range.late
                              ? m.dash_forecast_range_one({ date: fmtShort(range.likely) })
                              : m.dash_forecast_range({ likely: fmtShort(range.likely), late: fmtShort(range.late) })}
                          </span>
                        )}
                        <Basis basis={forecast.basis} />
                        {target && (
                          <span className="mt-0.5 flex flex-wrap gap-x-2 text-[0.75rem] text-muted">
                            {target.kind === 'deadline'
                              ? m.target_deadline({ date: fmtShort(parseLocal(`${target.day}T00:00`)) })
                              : m.target_planned({ date: fmtShort(parseLocal(`${target.day}T00:00`)) })}
                            {late && onReschedule && (
                              <button
                                type="button"
                                className="hit font-semibold text-focus hover:underline"
                                aria-label={m.reschedule_course({ name: course.calendar.name })}
                                onClick={() => onReschedule(course.calendar.id)}
                              >
                                {m.reschedule()}
                              </button>
                            )}
                          </span>
                        )}
                      </>
                    )}
                  </td>
                </tr>
                <tr className="@min-[560px]:hidden">
                  <td colSpan={3} className="pb-2 text-[0.75rem]">
                    <span className="text-muted">{m.dash_forecast_pace()}</span> <Pace accuracy={accuracy} inline />
                    <span className="ml-3 inline-block">
                      <span className="text-muted">{m.dash_forecast_left()}</span> {left}
                    </span>
                  </td>
                </tr>
              </tbody>
            )
          })}
        </table>
      </div>
      {open && (
        <p className="mt-3 text-[0.8125rem] text-muted" data-week={week.basis}>
          {weekLine(week, forecastPools(plan, now).basis([]) === 'plan')}
        </p>
      )}
      {deadline !== null && (margin !== null || (towards && undated(towards.forecast))) && (
        <p
          className={`mt-3 text-[0.8125rem] ${!quiet && margin !== null && margin < 0 ? 'text-today-ink' : 'text-muted'}`}
        >
          {m.dash_forecast_deadline({
            name,
            date: fmtDay(deadline),
            verdict:
              margin === null || !towards
                ? m.gap_unknown()
                : claimed(
                    gapText(margin, statuses.get(towards.course.calendar.id)?.target ?? null, quiet),
                    margin,
                    chances.get(towards.course.calendar.id) ?? null,
                  ),
          })}
          {towardsNote && ` · ${towardsNote}`}
        </p>
      )}
    </Card>
  )
}
