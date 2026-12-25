import { fmtMonthName, fmtMonthShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, ymd } from '@lc/plan-domain'
import { useRootFontScale } from '@lc/ui'
import type { Ref } from 'react'

import type { Scale, Ticks } from '../lib/scale'

interface Props {
  scale: Scale
  ticks: Ticks
  now: number | null
  /** Width of a day on screen; 0 before it is measured */
  pxPerDay: number
  ref?: Ref<HTMLDivElement> | undefined
}

// A month whose name would not fit is named short; Monday numbers closer than this are thinned out.
const LONG_MONTH_PX = 80
const MONDAY_PX = 26
// The first month is named at the left edge only when this much of it shows: less would leave a stub of its name.
const EDGE_PX = 64
// Half the word for today, and the width of a Monday number, in px.
const TODAY_PX = 30
// What a month's name and its year take at the default text size, in px.
const NAME_AND_YEAR_PX = 120
const SHORT_AND_YEAR_PX = 80
const TICK_PX = 22

/** Months and Mondays over the lanes, and where today is. */
export function TimelineAxis({ scale, ticks, now, pxPerDay, ref }: Props) {
  const rem = useRootFontScale()
  const longName = pxPerDay * 30 >= LONG_MONTH_PX
  const monthName = longName ? fmtMonthName : fmtMonthShort
  // The year follows the name only where the month is wide enough for both: a year cut in half is a wrong year.
  const yearPx = (longName ? NAME_AND_YEAR_PX : SHORT_AND_YEAR_PX) * rem
  const step = [1, 2, 4].find((k) => pxPerDay * 7 * k >= MONDAY_PX)
  const [next] = ticks.months
  const edge = next === undefined ? Infinity : ((next - scale.start) / DAY) * pxPerDay
  const months = edge < EDGE_PX ? ticks.months : [scale.start, ...ticks.months]
  const todayAt = now === null ? null : scale.at(now)
  // The word for today stands over the ticks near it: a Monday number it would cover is left out, not hidden. The
  // word is kept inside the axis, so it is the kept place, not today's own, that the numbers are measured against.
  const half = TODAY_PX * rem
  const width = scale.days * pxPerDay
  const wordAt = todayAt === null ? null : Math.min(Math.max((todayAt / 100) * width, half), width - half)
  const underToday = (t: number) => {
    if (wordAt === null) return false
    // The number starts a little right of its tick.
    const from = ((t - scale.start) / DAY) * pxPerDay + 4
    return from < wordAt + half && from + TICK_PX * rem > wordAt - half
  }
  return (
    <div
      ref={ref}
      data-axis
      aria-hidden
      className="sticky top-0 z-[25] h-12 overflow-hidden border-b border-line bg-surface text-[0.75rem] text-muted"
    >
      {ticks.months.map((t) => (
        <i key={t} className="absolute inset-y-0 w-px bg-line" style={{ left: `${scale.at(t)}%` }} />
      ))}
      <div className="absolute inset-x-0 top-1.5">
        {months.map((t, i) => {
          const [year, month] = ymd(t).split('-')
          const to = months[i + 1]
          return (
            // Kept to its own month: on a narrow chart the year is cut short rather than run into the next name.
            <span
              key={t}
              data-month
              className="absolute overflow-hidden pl-1.5 font-medium whitespace-nowrap text-ink"
              style={{ left: `${scale.at(t)}%`, maxWidth: `${(to === undefined ? 100 : scale.at(to)) - scale.at(t)}%` }}
            >
              {monthName(t)}
              {(month === '01' || (i === 0 && (to === undefined || ((to - t) / DAY) * pxPerDay >= yearPx))) && (
                <span className="ml-1 font-normal text-muted">{year}</span>
              )}
            </span>
          )
        })}
      </div>
      <div className="absolute inset-x-0 bottom-1.5 h-4 tabular-nums">
        {step !== undefined &&
          ticks.mondays
            .filter((t, i) => i % step === 0 && !underToday(t))
            .map((t) => (
              <span key={t} className="absolute pl-1" style={{ left: `${scale.at(t)}%` }}>
                {Number(ymd(t).slice(8))}
              </span>
            ))}
        {todayAt !== null && todayAt >= 0 && todayAt <= 100 && (
          <span
            className="absolute z-10 -translate-x-1/2 rounded bg-surface px-1 font-semibold whitespace-nowrap text-ink"
            // Kept inside the axis: at its edge the word would be cut, as «годня» was.
            style={{ left: `clamp(${half}px, ${todayAt}%, calc(100% - ${half}px))` }}
          >
            {m.today()}
          </span>
        )}
      </div>
    </div>
  )
}
