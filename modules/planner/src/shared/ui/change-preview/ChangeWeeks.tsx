import { fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import type { WeekBinding } from '@lc/plan-domain/rebalance'
import { ChevronLeft, ChevronRight } from '@lc/ui'

import { weekText } from './ChangeList'
import type { WeekRow } from './rows'

interface Props {
  weeks: WeekRow[]
  /** The Monday of the week on screen, `YYYY-MM-DD` */
  current: string | null
  /** Present where a week can be chosen: the calendar turns to it */
  onChoose?: ((week: string) => void) | undefined
  /** `list`: a row per week; `stepper`: the week on screen between buttons that walk the weeks of the change */
  variant?: 'list' | 'stepper' | undefined
}

const number = (hours: number) => String(Math.round(hours * 10) / 10)

/** What used a week's room up, said of the week: «упёрлось в бюджет». */
export function bindingText(binding: WeekBinding): string {
  switch (binding) {
    case 'budget':
      return m.preview_bound_budget()
    case 'day-limit':
      return m.preview_bound_day_limit()
    case 'days-off':
      return m.preview_bound_days_off()
    case 'hours':
      return m.preview_bound_hours()
    default:
      return binding satisfies never
  }
}

/** «ушло 1 · пришло 1 · внутри 4»: what leaves the week, arrives and moves inside it, a count of none left out. */
function Moves({ week }: { week: WeekRow }) {
  if (week.skipped) return <span className="text-muted">{m.preview_week_skipped()}</span>
  const words = [
    week.out > 0 ? m.preview_week_out({ count: week.out }) : null,
    week.in > 0 ? m.preview_week_in({ count: week.in }) : null,
    week.within > 0 ? m.preview_week_within({ count: week.within }) : null,
  ].filter((word) => word !== null)
  return <span className="text-muted tabular-nums">{words.join(' · ')}</span>
}

/** The week's hours after the change against its budget, with a tick where they were before; past the budget in red. */
function Meter({ week }: { week: WeekRow }) {
  const scale = Math.max(week.budget, week.after, week.before, 0.5)
  const within = Math.min(week.after, week.budget)
  const over = Math.max(0, week.after - week.budget)
  return (
    <span className="relative block h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
      <span
        className="absolute inset-y-0 left-0 bg-[color-mix(in_srgb,var(--ink)_45%,var(--surface))]"
        style={{ width: `${(within / scale) * 100}%` }}
      />
      {over > 0 && (
        <span
          data-red="late"
          className="absolute inset-y-0 bg-today"
          style={{ left: `${(week.budget / scale) * 100}%`, width: `${(over / scale) * 100}%` }}
        />
      )}
      <span
        className="absolute inset-y-0 w-0.5 bg-focus"
        style={{ left: `calc(${(week.before / scale) * 100}% - 1px)` }}
      />
    </span>
  )
}

function Hours({ week }: { week: WeekRow }) {
  const over = week.after > week.budget + 1e-6
  return (
    <span
      data-hours
      className={`tabular-nums ${over ? 'text-today-ink' : 'text-ink'}`}
      {...(over ? { 'data-red': 'late' } : {})}
    >
      {week.budgetBefore === week.budget
        ? m.preview_week_hours({
            before: number(week.before),
            after: number(week.after),
            budget: fmtHours(week.budget),
          })
        : m.preview_week_hours_both({
            before: number(week.before),
            budgetBefore: fmtHours(week.budgetBefore),
            after: number(week.after),
            budget: fmtHours(week.budget),
          })}
    </span>
  )
}

function Room({ week }: { week: WeekRow }) {
  return (
    <span className="text-[0.75rem] text-muted" data-room>
      {week.binding ? (
        <b className="font-medium text-ink" data-binding={week.binding}>
          {bindingText(week.binding)}
        </b>
      ) : (
        m.preview_week_room({ hours: fmtHours(week.room) })
      )}
    </span>
  )
}

/** The week and its hours, each kept to one line: the words wrap under them instead. */
function Head({ week, here }: { week: WeekRow; here: boolean }) {
  return (
    <span className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2">
      <b data-week-name className={`font-semibold whitespace-nowrap tabular-nums ${here ? 'text-ink' : 'text-muted'}`}>
        {weekText(week.week)}
      </b>
      <span className="whitespace-nowrap">
        <Hours week={week} />
      </span>
    </span>
  )
}

/** What moved in the week, and its room or what used it up. */
function Foot({ week }: { week: WeekRow }) {
  return (
    <span className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 text-[0.75rem]">
      <Moves week={week} />
      <Room week={week} />
    </span>
  )
}

/**
 * The weeks of a change: for each, what leaves and arrives, its hours before and after against its budget, and the
 * room left or what used it up. As a list every week is a row; as a stepper only the week on screen shows, between
 * buttons that turn the calendar to the week of the change before or after it.
 */
export function ChangeWeeks({ weeks, current, onChoose, variant = 'list' }: Props) {
  if (!weeks.length) return null
  if (variant === 'stepper') {
    const at = weeks.findIndex((w) => w.week === current)
    const before = weeks.findLast((w) => current !== null && w.week < current)
    const after = weeks.find((w) => current === null || w.week > current)
    const shown = weeks[at] ?? after ?? before
    if (!shown) return null
    const step =
      'grid size-9 flex-none place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink disabled:opacity-40'
    return (
      <div className="flex min-w-0 items-center gap-1" data-weeks="stepper">
        <button
          type="button"
          className={step}
          disabled={!before}
          aria-label={m.preview_week_prev()}
          onClick={() => before && onChoose?.(before.week)}
        >
          <ChevronLeft size={16} aria-hidden />
        </button>
        <div className="grid min-w-0 flex-1 gap-1 text-[0.78125rem]" aria-live="polite">
          <Head week={shown} here />
          <Meter week={shown} />
          <Foot week={shown} />
          <span className="sr-only">{m.preview_week_of({ index: weeks.indexOf(shown) + 1, count: weeks.length })}</span>
        </div>
        <button
          type="button"
          className={step}
          disabled={!after}
          aria-label={m.preview_week_next()}
          onClick={() => after && onChoose?.(after.week)}
        >
          <ChevronRight size={16} aria-hidden />
        </button>
      </div>
    )
  }
  return (
    <ol className="grid min-w-0 gap-1" data-weeks="list">
      {weeks.map((week) => {
        const here = week.week === current
        const body = (
          <>
            <Head week={week} here={here} />
            <Meter week={week} />
            <Foot week={week} />
          </>
        )
        const look = `grid w-full min-w-0 gap-1 rounded-lg px-2 py-1.5 text-left text-[0.78125rem] ${here ? 'bg-surface-2 shadow-[inset_3px_0_0_var(--focus)]' : ''}`
        return (
          <li key={week.week} className="min-w-0">
            {onChoose ? (
              <button
                type="button"
                className={`${look} cursor-pointer hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-focus`}
                data-week={week.week}
                {...(here ? { 'aria-current': 'date' as const } : {})}
                onClick={() => onChoose(week.week)}
              >
                {body}
              </button>
            ) : (
              <div className={look} data-week={week.week}>
                {body}
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}
