import { fmtDay, fmtDuration, fmtFactor, fmtPercent } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { clockOf, spanOf, type Plan } from '@lc/plan-domain'
import {
  BEST_HOURS_AT,
  bestHours,
  measuredSittings,
  NIGHT_ENDS,
  nightMinutes,
  studyHoursOffer,
  type BandId,
  type MeasuredSitting,
} from '@lc/plan-domain/insights'
import { Hint } from '@lc/ui'

import { Card, DATA_TABLE, DISCLOSURE, LegendKey } from '../../../shared/ui'

interface Props {
  plan: Plan
  /** Wall-clock ms; null before the clock is known */
  now: number | null
  /** Present when the host can open the planner's Settings at the study time */
  onStudyTime?: (() => void) | undefined
}

const MINUTE = 60_000
const DAY_MINUTES = 24 * 60
const TICKS = [0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => h * 60)
const LANE = 7
const INSIDE = 'var(--done)'
/** Grey, not red: red says now, late and missed (LOOK-red-roles), and a session started off the hours is none. */
const OUTSIDE = 'var(--muted)'
const WINDOW = 'color-mix(in srgb, var(--focus) 16%, var(--surface))'

/** Where on the strip, 05:00 to 05:00, a span of the day lies: its left edge and width in percent. */
function place(open: number, close: number) {
  const from = Math.max(0, open - NIGHT_ENDS)
  const to = Math.min(DAY_MINUTES, close - NIGHT_ENDS)
  return { left: `${(from / DAY_MINUTES) * 100}%`, width: `${(Math.max(0, to - from) / DAY_MINUTES) * 100}%` }
}

/** Each sitting on the first lane it does not overlap, so sittings at the same hours stack instead of hiding. */
function lanes(sittings: readonly MeasuredSitting[]) {
  const ends: number[] = []
  return sittings
    .map((s) => ({ s, open: nightMinutes(s.start), close: nightMinutes(s.start) + (s.end - s.start) / MINUTE }))
    .toSorted((a, b) => a.open - b.open)
    .map((mark) => {
      const free = ends.findIndex((end) => end <= mark.open)
      const lane = free === -1 ? ends.length : free
      ends[lane] = mark.close
      return { ...mark, lane }
    })
}

const BAND_NAME: Record<BandId, () => string> = {
  morning: () => m.dash_best_morning(),
  day: () => m.dash_best_day(),
  evening: () => m.dash_best_evening(),
}

function sittingText(s: MeasuredSitting, title: string) {
  const from = clockOf(nightMinutes(s.start) % DAY_MINUTES)
  const to = clockOf(nightMinutes(s.end) % DAY_MINUTES)
  return m.dash_hours_sitting({
    date: fmtDay(s.start),
    from,
    to,
    title,
    time: fmtDuration(s.actual * MINUTE),
    place: s.inside ? m.dash_hours_inside() : m.dash_hours_outside_place(),
  })
}

/**
 * When the measured sessions were really started against the study time, on a strip from 05:00 to 05:00 so a night
 * stays with its evening, and «Лучшие часы»: three parts of the day compared, only shown, named only once settled.
 */
export function StudyHours({ plan, now, onStudyTime }: Props) {
  const sittings = measuredSittings(plan)
  const offer = studyHoursOffer(plan, now ?? 0)
  const best = bestHours(plan)
  const titles = new Map(plan.events.map((e) => [e.uid, e.title]))
  const windows = [...new Map(offer.current.map((w) => [`${w.from}–${w.to}`, spanOf(w)])).entries()]
  const shown = windows.map(([text]) => text).join(', ')
  const marks = lanes(sittings)
  const height = Math.max(1, ...marks.map((mk) => mk.lane + 1)) * LANE

  return (
    <Card
      title={m.dash_hours_title()}
      hint={m.dash_hours_hint()}
      aside={
        sittings.length > 0 && (
          <span className="flex min-w-0 flex-wrap gap-x-3.5 gap-y-1">
            <LegendKey color={WINDOW} label={m.dash_hours_legend_window()} />
            <LegendKey color={INSIDE} label={m.dash_hours_legend_inside()} />
            <LegendKey color={OUTSIDE} label={m.dash_hours_legend_outside()} />
          </span>
        )
      }
    >
      <p className="text-[0.84375rem]">
        {sittings.length
          ? m.study_hours_outside({ outside: offer.outside, measured: offer.measured })
          : m.dash_hours_none()}{' '}
        <span className="text-muted">
          {offer.guessed ? m.dash_hours_windows_guess({ windows: shown }) : m.dash_hours_windows({ windows: shown })}
        </span>
        {onStudyTime && (
          <>
            {' · '}
            <button type="button" className="hit font-semibold text-focus hover:underline" onClick={onStudyTime}>
              {m.dash_hours_set()}
            </button>
          </>
        )}
      </p>

      {sittings.length > 0 && (
        <>
          <div className="mt-4" aria-hidden>
            <div className="relative h-3 rounded-[4px] bg-surface-2">
              {windows.flatMap(([text, span]) =>
                (['day', 'night'] as const).map((part) => (
                  <span
                    key={`${text}-${part}`}
                    className="absolute inset-y-0 rounded-[4px]"
                    style={{
                      ...(part === 'day'
                        ? place(span.open, span.close)
                        : place(span.open + DAY_MINUTES, span.close + DAY_MINUTES)),
                      background: WINDOW,
                    }}
                    data-tip={m.dash_hours_legend_window()}
                  />
                )),
              )}
            </div>
            <div className="relative mt-1" style={{ height }}>
              {marks.map(({ s, open, close, lane }) => (
                <span
                  key={s.uid}
                  className="absolute h-[5px] min-w-[3px] rounded-full"
                  style={{
                    ...place(open, close),
                    top: lane * LANE,
                    background: s.inside ? INSIDE : OUTSIDE,
                  }}
                  data-tip={sittingText(s, titles.get(s.uid) ?? '')}
                />
              ))}
            </div>
            <div className="relative mt-1 h-4 text-[0.75rem] text-muted tabular-nums">
              {TICKS.map((tick) => (
                <span
                  key={tick}
                  className={`absolute ${tick === 0 ? '' : tick === DAY_MINUTES ? '-translate-x-full' : '-translate-x-1/2'}`}
                  style={{ left: `${(tick / DAY_MINUTES) * 100}%` }}
                >
                  {clockOf((tick + NIGHT_ENDS) % DAY_MINUTES).slice(0, 2)}
                </span>
              ))}
            </div>
          </div>
          <details className="mt-2 text-[0.8125rem]">
            <summary className={DISCLOSURE}>{m.dash_hours_list({ count: sittings.length })}</summary>
            <ol className="mt-2 grid gap-1 text-muted tabular-nums">
              {sittings.map((s) => (
                <li key={s.uid}>{sittingText(s, titles.get(s.uid) ?? '')}</li>
              ))}
            </ol>
          </details>

          <div className="mt-5 flex items-center gap-1.5">
            <h4 className="text-[0.84375rem] font-semibold">{m.dash_best_title()}</h4>
            <Hint title={m.help_best_title()} text={m.help_best()} />
          </div>
          <div className="mt-2 overflow-x-auto">
            <table className={`${DATA_TABLE} min-w-[420px]`}>
              <thead>
                <tr className="border-b border-line text-left text-muted">
                  <th scope="col" className="py-1.5 pr-3 font-medium">
                    {m.dash_best_part()}
                  </th>
                  {[m.dash_best_sittings(), m.dash_best_ratio(), m.dash_best_paused(), m.dash_best_unfinished()].map(
                    (label) => (
                      <th key={label} scope="col" className="py-1.5 pl-3 text-right font-medium">
                        {label}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {best.bands.map((band) => (
                  <tr key={band.band} className="border-b border-line-soft last:border-b-0">
                    <th scope="row" className="py-1.5 pr-3 text-left font-normal whitespace-nowrap">
                      {BAND_NAME[band.band]()}
                    </th>
                    <td className="py-1.5 pl-3 text-right">{band.sittings}</td>
                    <td className="py-1.5 pl-3 text-right">{band.ratio === null ? '—' : fmtFactor(band.ratio)}</td>
                    <td className="py-1.5 pl-3 text-right">
                      {band.pausedPerHour === null ? '—' : fmtDuration(band.pausedPerHour * MINUTE)}
                    </td>
                    <td className="py-1.5 pl-3 text-right">
                      {band.unfinished === null ? '—' : fmtPercent(band.unfinished)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[0.8125rem] text-muted">
            {!best.settled
              ? m.dash_best_unclear({ count: best.measured, need: BEST_HOURS_AT })
              : best.best
                ? m.dash_best_named({
                    band: BAND_NAME[best.best.band](),
                    ratio: fmtFactor(best.best.ratio),
                    others: fmtFactor(best.best.others),
                    count: best.measured,
                  })
                : m.dash_best_no_gap({ count: best.measured })}
          </p>
        </>
      )}
    </Card>
  )
}
