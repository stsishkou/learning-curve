import { fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { blocksStudy, entriesOn, type Plan } from '@lc/plan-domain'
import { dayBindings } from '@lc/plan-domain/rebalance'

import type { ChangePrice } from '../../../shared/ui'

/**
 * The words under the days of the week on screen: where the day limit bound, a day off the header does not name was
 * stepped over, a deadline. `plan` is the plan as the change leaves it, whose days the header names.
 */
export function marksOf(plan: Plan, price: ChangePrice | null): Map<string, string[]> | undefined {
  if (!price) return undefined
  const marks = new Map<string, string[]>()
  const add = (day: string, text: string) => marks.set(day, [...(marks.get(day) ?? []), text])
  for (const [day, binding] of dayBindings(price.reports)) {
    // The header names a day set apart already: «Рождество» says why nothing was put there.
    if (binding.kind === 'day-off' && entriesOn(plan, day).some((entry) => blocksStudy(entry, plan.meta.away))) continue
    add(
      day,
      binding.kind === 'day-limit' ? m.preview_mark_limit({ hours: fmtHours(binding.hours) }) : m.preview_mark_off(),
    )
  }
  for (const { calendar, deadline } of price.courses) {
    const found = plan.calendars.find((c) => c.id === calendar)
    if (deadline) add(deadline, m.preview_mark_deadline({ name: found?.short ?? found?.name ?? calendar }))
  }
  return marks
}
