// Locale-aware text for plan times. The values are UTC-naive wall-clock ms (see @lc/plan-domain dates),
// hence `timeZone: 'UTC'` everywhere.
import { m } from './paraglide/messages.js'
import { getLocale } from './paraglide/runtime.js'

type Style = 'month' | 'monthName' | 'monthShort'

const OPTIONS: Record<Style, Intl.DateTimeFormatOptions> = {
  month: { month: 'long', year: 'numeric' },
  monthName: { month: 'long' },
  monthShort: { month: 'short' },
}

const formatters = new Map<string, Intl.DateTimeFormat>()

function format(style: Style, t: number): string {
  const locale = getLocale()
  const key = `${locale}:${style}`
  let formatter = formatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, { ...OPTIONS[style], timeZone: 'UTC' })
    formatters.set(key, formatter)
  }
  // Abbreviations carry a dot in ru ("нояб."), which reads as a full stop mid-sentence.
  const text = formatter.format(t).replaceAll('.', '')
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1)
}

/**
 * The short names of weekdays and months are our messages, not the engine's: ICU builds disagree on them (Safari's
 * writes «10 марта» and «Вт» where Node's writes «10 мар.» and «вт»), and a date the server renders has to read the
 * same in the browser that hydrates it.
 */
function names(t: number) {
  const date = new Date(t)
  return {
    weekday: m.date_weekday_short({ weekday: date.getUTCDay() }),
    day: String(date.getUTCDate()),
    month: m.date_month_short({ month: date.getUTCMonth() + 1 }),
  }
}

/** `Пн, 23 нояб` / `Mon, Nov 23` / `Lun, 23 nov` */
export const fmtDay = (t: number): string => m.date_day(names(t))
/** `23 нояб` / `Nov 23` / `23 nov` */
export const fmtShort = (t: number): string => m.date_short(names(t))
/** `Пн` / `Mon` / `Lun` */
export const dowShort = (t: number): string => names(t).weekday
/** `Ноябрь 2026 г` / `November 2026` / `Noviembre de 2026` */
export const fmtMonth = (t: number) => format('month', t)
/** `Ноябрь` / `November` / `Noviembre` */
export const fmtMonthName = (t: number) => format('monthName', t)
export const fmtMonthShort = (t: number) => format('monthShort', t)

export const fmtHours = (h: number) =>
  m.hours_short({ value: new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }).format(h) })

/** A bare number as the language writes it: `0,5` in ru and es, `0.5` in en (for text that has a number in it). */
export const fmtNumber = (value: number, maximumFractionDigits = 1) =>
  new Intl.NumberFormat(getLocale(), { maximumFractionDigits }).format(value)

/** What lowers a week's capacity below the weekly budget: its weekdays off, and the person's own lowering. */
export interface CapacityWhy {
  /** Start of each weekday off, UTC-naive wall-clock ms */
  daysOff: readonly number[]
  /** The person's own lowering of the week, if there is one */
  lowered: object | null
}

/** The reason in a few words: `выходной 7 янв`, `выходные 22 дек, 23 дек`; empty when the week holds the budget. */
export function fmtCapacityWhy({ daysOff, lowered }: CapacityWhy): string {
  const days = daysOff.map(fmtShort).join(', ')
  const parts = [
    ...(daysOff.length === 1
      ? [m.week_why_day_off({ days })]
      : daysOff.length > 1
        ? [m.week_why_days_off({ days })]
        : []),
    ...(lowered !== null ? [m.week_why_lowered()] : []),
  ]
  return parts.join('; ')
}

/** A week's capacity with its reason where it is below the budget: `9,5 ч (выходной 7 янв)`. */
export function fmtCapacity(capacity: number, why: CapacityWhy): string {
  const text = fmtCapacityWhy(why)
  return text ? `${fmtHours(capacity)} (${text})` : fmtHours(capacity)
}

const MINUTE = 60_000

/** A span of time in the largest sensible units: `25 min`, `2 h 10 min`, `3 d`. */
export function fmtDuration(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / MINUTE))
  if (minutes >= 48 * 60) return m.duration_d({ count: Math.round(minutes / (24 * 60)) })
  if (minutes < 60) return m.duration_m({ minutes })
  const hours = Math.floor(minutes / 60)
  return minutes % 60 ? m.duration_hm({ hours, minutes: minutes % 60 }) : m.duration_h({ hours })
}

/**
 * What people call the time of an IANA zone in the current language: `Польша` / `Poland Time` for
 * `Europe/Warsaw`. Empty when the zone is not known here.
 */
export function fmtZoneRegion(zone: string): string {
  try {
    const parts = new Intl.DateTimeFormat(getLocale(), { timeZone: zone, timeZoneName: 'shortGeneric' }).formatToParts(
      0,
    )
    return parts.find((part) => part.type === 'timeZoneName')?.value ?? ''
  } catch {
    return ''
  }
}

/**
 * Real time per planned time: `×1.25 · 25% longer`, `×0.8 · 20% shorter`. Never a bare percent, which makes ×2 look
 * twice as far from the plan as ×0.5 (docs/estimate-accuracy-research.md, 5.3).
 */
export function fmtRatio(ratio: number): string {
  const off = Math.round(Math.abs(ratio - 1) * 100)
  const percent = new Intl.NumberFormat(getLocale(), { style: 'percent' }).format(off / 100)
  if (!off) return `${fmtFactor(ratio)} · ${m.ratio_as_planned()}`
  return `${fmtFactor(ratio)} · ${ratio > 1 ? m.ratio_longer({ percent }) : m.ratio_shorter({ percent })}`
}

/** A share as a whole percent: `25 %`, `25%`. */
export const fmtPercent = (share: number) => new Intl.NumberFormat(getLocale(), { style: 'percent' }).format(share)

/** ▲ for a time longer than its plan, ▼ for a shorter one, nothing where `fmtRatio` reads as planned. */
export const fmtDirection = (ratio: number) =>
  Math.round(Math.abs(ratio - 1) * 100) === 0 ? '' : ratio > 1 ? '▲' : '▼'

/**
 * The factor alone, `×1.25`, where the words of `fmtRatio` stand next to it already. Always two decimals, so `×0.80`
 * and `×3.02` are one kind of number and the factor agrees with the whole percent beside it (`×1.25`, 25 % longer).
 */
export const fmtFactor = (ratio: number) =>
  `×${new Intl.NumberFormat(getLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(ratio)}`

/** How far a clock is from the plan's own, as a signed number of hours: `+2 ч`, `−5,5 ч`; empty for no difference. */
export const fmtShift = (ms: number) => (ms ? `${ms > 0 ? '+' : '−'}${fmtHours(Math.abs(ms) / 3_600_000)}` : '')
