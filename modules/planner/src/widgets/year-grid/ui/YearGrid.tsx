import { dowShort, fmtDay, fmtHours, fmtMonth, fmtMonthName } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  countsToBudget,
  DAY,
  durationHours,
  mondayOf,
  startOfDay,
  startOfMonth,
  ymd,
  type Occurrence,
  type Plan,
} from '@lc/plan-domain'

import { AWAY_TINT, awayName, awayStyle, useAwayDays } from '../../../shared/ui'

interface Props {
  plan: Plan
  /** The first day of the first of the twelve months shown, wall-clock ms */
  from: number
  /** The occurrences of those months, with the hidden calendars already left out */
  items: Occurrence[]
  /** Minsk wall-clock ms; null before the clock is known, as on the server */
  now: number | null
  /** Called with the day that was clicked, wall-clock ms: the page opens its week */
  onPickDay: (day: number) => void
  /** Called with the first day of the month whose name was clicked */
  onPickMonth: (month: number) => void
}

/** Study hours of a day from which each deeper shade starts */
const STEPS = [0, 1, 2]
// One hue, light to dark: the more hours, the deeper. The text stays ink on every step.
const SHADE = [
  '',
  'bg-[color-mix(in_srgb,var(--focus)_14%,var(--surface))]',
  'bg-[color-mix(in_srgb,var(--focus)_27%,var(--surface))]',
  'bg-[color-mix(in_srgb,var(--focus)_42%,var(--surface))]',
]
const shadeOf = (hours: number) => SHADE[STEPS.filter((from) => hours > from).length]

/**
 * Twelve months on one screen, from the month `from` names. A day is shaded by its study hours, so the heavy and the empty
 * stretches of the plan show at a glance; a dot marks a day with an all-day event, such as a deadline.
 */
export function YearGrid({ plan, from, items, now, onPickDay, onPickMonth }: Props) {
  const hours = new Map<number, number>()
  const marked = new Set<number>()
  for (const o of items) {
    const day = startOfDay(o.s)
    if (o.allDay && o.away === undefined) marked.add(day)
    else if (countsToBudget(o)) hours.set(day, (hours.get(day) ?? 0) + durationHours(o))
  }
  const today = now === null ? null : startOfDay(now)
  const months = Array.from({ length: 12 }, (_, i) => startOfMonth(from, i))
  const weekdays = Array.from({ length: 7 }, (_, i) => mondayOf(from) + i * DAY)
  const away = useAwayDays(plan, ymd(from), ymd(startOfMonth(from, 12) - DAY))

  return (
    <div className="overflow-y-auto rounded-2xl p-4 lg:max-h-full" style={awayStyle(plan)}>
      <div className="sm:grid-cols-2 grid grid-cols-1 gap-x-6 gap-y-5 lg:grid-cols-3 xl:grid-cols-4">
        {months.map((month) => {
          const first = mondayOf(month)
          const weeks = Math.ceil((startOfMonth(month, 1) - first) / (7 * DAY))
          return (
            <section key={month} className="min-w-0">
              <h3 className="mb-1.5">
                <button
                  type="button"
                  className="-ml-1.5 rounded-md px-1.5 py-0.5 text-[13.5px] font-semibold hover:bg-surface-2"
                  onClick={() => onPickMonth(month)}
                >
                  {/* Where the twelve months run over a new year, the year is named where each begins. */}
                  {month === from || new Date(month).getUTCMonth() === 0 ? fmtMonth(month) : fmtMonthName(month)}
                </button>
              </h3>
              <div className="grid grid-cols-7 gap-0.5 text-center text-[11.5px] tabular-nums">
                {weekdays.map((d) => (
                  <span key={d} aria-hidden className="pb-0.5 text-[10.5px] text-muted">
                    {dowShort(d).slice(0, 2)}
                  </span>
                ))}
                {Array.from({ length: weeks * 7 }, (_, i) => first + i * DAY).map((d) => {
                  // A day of the neighbouring month keeps its cell empty, so the weeks stay aligned.
                  if (startOfMonth(d) !== month) return <span key={d} />
                  const studied = hours.get(d) ?? 0
                  const off = away.blocks(ymd(d))
                  const names = away.days.get(ymd(d))?.map(awayName)
                  const tip = [
                    studied ? `${fmtDay(d)}: ${fmtHours(studied)}` : fmtDay(d),
                    ...(names ? [names.join(', ')] : []),
                  ].join(' · ')
                  return (
                    <button
                      key={d}
                      type="button"
                      data-day={ymd(d)}
                      data-away={off ? '' : undefined}
                      className={`relative grid h-7 place-items-center rounded-md hover:ring-2 hover:ring-line ${shadeOf(studied)} ${off ? AWAY_TINT : ''} ${d === today ? 'font-bold text-today-ink ring-2 ring-today' : off ? 'text-muted' : ''}`}
                      aria-label={tip}
                      data-tip={tip}
                      onClick={() => onPickDay(d)}
                    >
                      {new Date(d).getUTCDate()}
                      {marked.has(d) && (
                        <i aria-hidden className="absolute bottom-[3px] size-1 rounded-full bg-today" />
                      )}
                    </button>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
      <p className="mt-4 flex items-center justify-end gap-1.5 text-[12px] text-muted">
        {m.year_less()}
        {SHADE.map((shade) => (
          <i key={shade} aria-hidden className={`size-3.5 rounded-sm border border-line-soft ${shade}`} />
        ))}
        {m.year_more()}
        <span className="ml-1">· {m.study_that_day()}</span>
      </p>
    </div>
  )
}
