import { fmtShort } from '@lc/i18n/format'
import { parseLocal } from '@lc/plan-domain'

const label = (day: string) => fmtShort(parseLocal(`${day}T00:00`))

/** Days (`YYYY-MM-DD`, in order) as a short text: up to three named, more as the first and the last. */
export function daysText(days: readonly string[]): string {
  const [first, ...rest] = days
  const last = rest.at(-1)
  if (!first) return ''
  return rest.length > 2 && last ? `${label(first)} – ${label(last)}` : days.map(label).join(', ')
}
