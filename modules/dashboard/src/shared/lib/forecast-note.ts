import { fmtPercent } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import type { PaceBasis, WeekShare } from '@lc/plan-domain/insights'

/**
 * The pool a forecast's date or range took, in the words beside it: every course's records or the plan
 * (SC-forecast-pool-named). Empty for a course's own pace.
 */
export function forecastNote(basis: PaceBasis | null): string {
  return basis === 'all' ? m.dash_forecast_range_all() : basis === 'plan' ? m.dash_forecast_by_plan() : ''
}

/** The share of its plan each week ahead gets done once it is the worked weeks', as a percent; null while it is all (SC-forecast-week-named) */
export function weekShareText(week: WeekShare | undefined): string | null {
  return week?.basis === 'worked' ? fmtPercent(week.share) : null
}

/** Why a forecast with work left has no date: weeks that did none of their plan, or no room within three years (SC-forecast-no-date) */
export function noDateText(week: WeekShare): string {
  return week.basis === 'worked' && week.share === 0 ? m.dash_forecast_no_date_share() : m.dash_forecast_no_date_room()
}

/**
 * The same, said once above a card's rows, with the next step while the share comes from the worked weeks: marking
 * the sessions done is what raises it (SC-forecast-no-date).
 */
export function noDateLine(week: WeekShare): string {
  const why =
    week.basis === 'worked' && week.share === 0
      ? m.dash_forecast_no_date_share_card()
      : m.dash_forecast_no_date_room_card()
  return week.basis === 'worked' ? `${why} ${m.dash_forecast_no_date_next()}` : why
}
