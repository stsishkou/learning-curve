import { fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import type { PaceBasis, WeekHours } from '@lc/plan-domain/insights'

/**
 * What a forecast's date or range took, in the words beside it: every course's records or the plan
 * (SC-forecast-pool-named), and the hours a week once they are the worked weeks' (SC-forecast-week-named). Empty for
 * a course's own pace at the budget.
 */
export function forecastNote(basis: PaceBasis | null, week: WeekHours | undefined): string {
  const pool = basis === 'all' ? m.dash_forecast_range_all() : basis === 'plan' ? m.dash_forecast_by_plan() : ''
  const hours = week?.basis === 'worked' ? m.dash_forecast_week_at({ hours: fmtHours(week.hours) }) : ''
  return [pool, hours].filter(Boolean).join(', ')
}
