import { dowShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, type DayPart, type Plan, type PlanChange } from '@lc/plan-domain'
import { goodHours, hasVerdict, type HourBand, type HourVerdict } from '@lc/plan-domain/insights'
import { useMemo } from 'react'

import { useQuiet } from '../../../shared/lib'
import { Card } from '../../../shared/ui'

interface Props {
  plan: Plan
  /** Wall-clock ms; null before the clock is known */
  now: number | null
  /** Present when the host can change the plan: the card offers the switch through it */
  onApply?: ((changes: PlanChange[]) => Promise<void>) | undefined
  /** Present when the host can open the planner's Settings at the study time */
  onStudyTime?: (() => void) | undefined
}

const PART: Record<DayPart, () => string> = {
  morning: () => m.dash_good_part_morning(),
  day: () => m.dash_good_part_day(),
  evening: () => m.dash_good_part_evening(),
  late: () => m.dash_good_part_late(),
}
const ONE: Record<DayPart, () => string> = {
  morning: () => m.dash_good_one_morning(),
  day: () => m.dash_good_one_day(),
  evening: () => m.dash_good_one_evening(),
  late: () => m.dash_good_one_late(),
}

/** 1970-01-04 was a Sunday, so day 0 of the week is that many days past the epoch. */
const weekdayName = (day: number) => dowShort((3 + day) * DAY)

const cellName = (day: number, part: DayPart) => m.dash_good_cell({ weekday: weekdayName(day), part: ONE[part]() })

/** The bands of one verdict as a list: the parts of the day first, then the weekday bands a part does not say. */
function listOf(bands: readonly HourBand[], verdict: HourVerdict): string {
  const called = bands.filter((b) => b.verdict === verdict)
  const parts = called.filter((b) => b.weekday === null)
  const cells = called.filter((b) => b.weekday !== null && !parts.some((p) => p.part === b.part))
  return [...parts, ...cells]
    .map((b) =>
      m.dash_good_band({
        name: b.weekday === null ? PART[b.part]() : cellName(b.weekday, b.part),
        done: b.held + b.cut,
        planned: b.planned,
      }),
    )
    .join(', ')
}

/**
 * Where the person's sessions get done, from the days that are over: the hours that usually hold and the ones that tend
 * to slip, said once there are enough sessions to say so and counts, never a percent (GH-thin, GH-shown). It offers
 * "Prefer my good hours" once a band is called (GH-offer), and a window in a weak band beside a band that holds
 * (GH-window-offer). With quiet mode on it is not drawn (GH-quiet).
 */
export function GoodHours({ plan, now, onApply, onStudyTime }: Props) {
  const quiet = useQuiet()
  const hours = useMemo(() => (now === null || quiet ? null : goodHours(plan, now)), [plan, now, quiet])
  if (!hours || hours.sessions === 0) return null
  const bands = [...hours.parts, ...hours.cells]
  const holds = listOf(bands, 'good')
  const slips = listOf(bands, 'weak')
  const enough = hours.sessions >= hours.minAll
  const on = plan.meta.goodHours === true
  const { offer } = hours
  return (
    <Card name="good" title={m.dash_good_title()} hint={m.dash_good_hint()}>
      <div className="grid gap-1.5 text-[0.84375rem]" data-good-hours>
        {!enough && (
          <p className="text-muted" data-good-thin>
            {m.dash_good_thin({ count: hours.sessions, all: hours.minAll, band: hours.minBand })}
          </p>
        )}
        {enough && !hasVerdict(hours) && (
          <p className="text-muted" data-good-none>
            {m.dash_good_none()}
          </p>
        )}
        {holds && <p data-good-holds>{m.dash_good_holds({ bands: holds })}</p>}
        {slips && <p data-good-slips>{m.dash_good_slips({ bands: slips })}</p>}
        {offer && (
          <p className="text-muted" data-good-offer>
            {m.dash_good_offer({
              weak: cellName(offer.weak.weekday, offer.weak.part),
              good: cellName(offer.good.weekday, offer.good.part),
            })}
            {onStudyTime && (
              <>
                {' '}
                <button type="button" className="hit font-semibold text-focus hover:underline" onClick={onStudyTime}>
                  {m.dash_hours_set()}
                </button>
              </>
            )}
          </p>
        )}
        {onApply && on && (
          <p className="text-muted" data-good-on>
            {m.dash_good_on()}{' '}
            <button
              type="button"
              className="hit font-semibold text-focus hover:underline"
              onClick={() => void onApply([{ type: 'plan.goodHours', on: false }])}
            >
              {m.dash_good_off()}
            </button>
          </p>
        )}
        {onApply && !on && hasVerdict(hours) && (
          <p className="text-muted" data-good-switch>
            {m.dash_good_switch_hint()}{' '}
            <button
              type="button"
              className="hit font-semibold text-focus hover:underline"
              onClick={() => void onApply([{ type: 'plan.goodHours', on: true }])}
            >
              {m.dash_good_switch()}
            </button>
          </p>
        )}
      </div>
    </Card>
  )
}
