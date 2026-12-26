import { dowShort, fmtDay, fmtHours, fmtMonthName, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, mondayOf, startOfDay, type Plan } from '@lc/plan-domain'
import { studyStreak, weekStreak, type StreakWeek, type StudyDay, type WeekStreak } from '@lc/plan-domain/insights'
import { Flame, Hint } from '@lc/ui'
import { useState } from 'react'

import { useCardView } from '../../../shared/lib'
import { Card, LegendKey, CARD_ID } from '../../../shared/ui'

interface Props {
  plan: Plan
  /** Wall-clock ms; null before the clock is known */
  now: number | null
  /** Present when the host can change the plan: offers to pause the current week, or to count it again */
  onPauseWeek?: ((monday: number, paused: boolean) => Promise<void>) | undefined
}

const DONE: readonly [string, string, string] = [
  'var(--done)',
  'color-mix(in srgb, var(--done) 70%, var(--surface))',
  'color-mix(in srgb, var(--done) 40%, var(--surface))',
]
// A past day with nothing done is history, not a fault: a neutral hatch, never the red of lateness (REW-no-shame).
const NOT_DONE = 'repeating-linear-gradient(135deg, var(--line) 0 2px, transparent 2px 5px)'
const AHEAD = 'var(--line)'

/** One hue from light to dark for the share of the day that is done; a day not done and a day ahead have their own. */
function fill(day: StudyDay, today: number | null): string | undefined {
  if (day.planned === 0) return undefined
  if (day.done > 0) return DONE[day.done >= day.planned ? 0 : day.done * 2 >= day.planned ? 1 : 2]
  return today !== null && day.day < today ? NOT_DONE : AHEAD
}

function label(day: StudyDay, today: number | null): string {
  const date = fmtDay(day.day)
  if (day.planned === 0) return date
  const planned = fmtHours(day.planned)
  if (day.done > 0) return m.streak_done({ date, done: fmtHours(day.done), planned })
  return today !== null && day.day < today ? m.streak_missed({ date, planned }) : m.streak_ahead({ date, planned })
}

const datesOf = (monday: number) => `${fmtShort(monday)} – ${fmtShort(monday + 6 * DAY)}`

const STATE_WORD = {
  met: () => m.streak_state_met(),
  spare: () => m.streak_state_spare(),
  short: () => m.streak_state_short(),
  open: () => m.streak_state_open(),
  paused: () => m.streak_state_paused(),
} as const

function weekLabel(week: StreakWeek): string {
  const dates = datesOf(week.monday)
  if (week.state === 'empty') return m.streak_week_empty({ dates })
  if (week.state === 'paused') return m.streak_week_paused({ dates })
  return m.streak_week({ dates, done: fmtHours(week.done), bar: fmtHours(week.bar), state: STATE_WORD[week.state]() })
}

/** The mark under a week's column: a bar for a week in the run, an outline for the spare, a dashed one while open. */
const MARK: Record<StreakWeek['state'], string> = {
  met: 'bg-done',
  spare: 'border-[1.5px] border-done',
  open: 'border-[1.5px] border-dashed border-muted',
  short: '',
  empty: '',
  paused: 'border-[1.5px] border-dotted border-muted',
}

function ThisWeek({ streak }: { streak: WeekStreak }) {
  const week = streak.thisWeek
  if (!week) return null
  if (week.state === 'empty') return <span>{m.streak_this_week_empty()}</span>
  if (week.state === 'paused') return <span>{m.streak_this_week_paused()}</span>
  if (week.state === 'met') return <span>{m.streak_this_week_met({ done: fmtHours(week.done) })}</span>
  return (
    <span>
      {m.streak_this_week({
        done: fmtHours(week.done),
        bar: fmtHours(week.bar),
        plan: fmtHours(week.plan),
        capacity: fmtHours(week.budget),
      })}
    </span>
  )
}

function Spare({ spare }: { spare: WeekStreak['spare'] }) {
  if (spare.ready || spare.used === null || spare.back === null) return <span>{m.streak_spare_ready()}</span>
  return <span>{m.streak_spare_used({ dates: datesOf(spare.used), back: fmtShort(spare.back) })}</span>
}

/**
 * The habit at a glance: the run of weeks that met half their plan (`docs/specs/rewards.md`), with the rule, this week
 * against its bar and the spare week, and every day of the plan as a cell, a column per week with the week's mark under
 * it. A run that ended reads as 0 beside the best, in ink: nothing points at the break.
 */
export function StudyStreak({ plan, now, onPauseWeek }: Props) {
  const { large } = useCardView()
  const [error, setError] = useState<string | null>(null)
  async function pause(paused: boolean) {
    if (!onPauseWeek || now === null) return
    setError(null)
    try {
      await onPauseWeek(mondayOf(now), paused)
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    }
  }
  const days = now === null ? [] : studyStreak(plan, now).days
  const streak = now === null ? null : weekStreak(plan, now)
  const today = now === null ? null : startOfDay(now)
  const byMonday = new Map(streak?.weeks.map((week) => [week.monday, week]))
  const weeks = days.flatMap((monday, i) => (i % 7 === 0 ? [{ monday: monday.day, days: days.slice(i, i + 7) }] : []))

  return (
    <Card
      id={CARD_ID.streak}
      name="streak"
      title={m.dash_streak()}
      hint={m.dash_streak_hint()}
      help={<Hint title={m.help_streak_title()} text={m.help_streak()} />}
      aside={
        <span className="flex min-w-0 flex-wrap gap-x-3.5 gap-y-1">
          <LegendKey color={DONE[0]} label={m.streak_legend_done()} />
          <LegendKey color={NOT_DONE} label={m.streak_legend_missed()} />
          <LegendKey color={AHEAD} label={m.streak_legend_ahead()} />
          <LegendKey color={DONE[0]} shape="line" label={m.streak_legend_week()} />
          <LegendKey color={DONE[0]} shape="outline" label={m.streak_legend_spare()} />
          <LegendKey color="var(--muted)" shape="dashed" label={m.streak_legend_open()} />
          <LegendKey color="var(--muted)" shape="dotted" label={m.streak_legend_paused()} />
        </span>
      }
    >
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
        <div className="flex items-center gap-3" data-streak="run">
          <Flame size={30} aria-hidden className={streak?.current ? 'text-done-ink' : 'text-muted'} />
          <div>
            <b className="block font-display text-[1.625rem]/[1.1] font-semibold tabular-nums">
              {streak ? m.dash_weeks({ count: streak.current }) : '—'}
            </b>
            <span className="text-[0.78125rem] text-muted">
              {streak ? m.streak_best({ weeks: m.dash_weeks({ count: streak.best }) }) : ''}
            </span>
          </div>
        </div>
        {streak && (
          <p className="grid min-w-0 flex-1 basis-60 gap-0.5 text-[0.8125rem] text-muted" data-streak="lines">
            <ThisWeek streak={streak} />
            <Spare spare={streak.spare} />
          </p>
        )}
        {streak && onPauseWeek && now !== null && (
          <button
            type="button"
            className="rounded-lg border border-line px-3 py-1.5 text-[0.8125rem] font-semibold hover:border-focus max-md:min-h-11"
            onClick={() => void pause(streak.thisWeek?.state !== 'paused')}
          >
            {streak.thisWeek?.state === 'paused' ? m.streak_resume() : m.streak_pause()}
          </button>
        )}
      </div>
      {error && (
        <p className="mt-2 text-[0.8125rem] text-muted" role="alert">
          {error}
        </p>
      )}
      <div className="mt-4 min-w-0 overflow-x-auto pb-1">
        <div className="flex gap-[3px]">
          <div className="mt-[18px] mr-1 grid flex-none grid-rows-7 gap-[3px] text-[0.75rem] text-muted" aria-hidden>
            {weeks[0]?.days.map((d, i) => (
              <span key={d.day} className="flex items-center">
                {i % 2 === 0 ? dowShort(d.day) : ''}
              </span>
            ))}
          </div>
          {weeks.map((week, i) => {
            const mark = byMonday.get(week.monday)
            return (
              <div
                key={week.monday}
                className={`grid min-w-5 flex-1 gap-[3px] ${large ? 'max-w-[min(72px,7.5dvh)]' : 'max-w-[26px]'}`}
              >
                {/* The month is named over the week it starts in. */}
                <span className="h-[15px] text-[0.75rem]/[15px] whitespace-nowrap text-muted" aria-hidden>
                  {i === 0 || new Date(week.monday).getUTCMonth() !== new Date(week.monday - 7 * DAY).getUTCMonth()
                    ? fmtMonthName(week.monday).slice(0, 3)
                    : ''}
                </span>
                {week.days.map((d) => (
                  <i
                    key={d.day}
                    role="img"
                    aria-label={label(d, today)}
                    data-tip={label(d, today)}
                    className={`block aspect-square w-full rounded-[5px] transition-transform duration-100 motion-safe:hover:scale-110 ${d.planned === 0 ? 'border border-line-soft' : ''} ${d.day === today ? 'outline-2 outline-offset-1 outline-ink' : ''}`}
                    style={{ background: fill(d, today) }}
                  />
                ))}
                {mark ? (
                  <i
                    role="img"
                    aria-label={weekLabel(mark)}
                    data-tip={weekLabel(mark)}
                    data-week={mark.state}
                    className={`mt-0.5 block h-1.5 w-full rounded-full ${MARK[mark.state]}`}
                  />
                ) : (
                  <i aria-hidden className="mt-0.5 block h-1.5" />
                )}
              </div>
            )
          })}
        </div>
      </div>
    </Card>
  )
}
