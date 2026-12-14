import type { Plan } from '@lc/plan-domain'
import { CALENDAR_PALETTE as PALETTE } from '@lc/ui'

/** Offered for a new calendar: the first color no calendar uses yet. */
export function freeColor(plan: Plan): string {
  const used = new Set(plan.calendars.map((c) => c.color.toLowerCase()))
  return PALETTE.find((color) => !used.has(color)) ?? PALETTE[0]
}
