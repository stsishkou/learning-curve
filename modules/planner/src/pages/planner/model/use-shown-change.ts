import { fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal, type Plan, type PlanChange } from '@lc/plan-domain'
import { previewUpdate, type UpdatePreview } from '@lc/plan-domain/protocol'
import { dayBindings } from '@lc/plan-domain/rebalance'
import { useMemo, useState } from 'react'

import type { ChangePrice, ShownChange, ShownSource } from '../../../shared/ui'
import type { ProposedSlot } from '../../../widgets/week-grid'

/** The words under the days of the week on screen: where the day limit bound, a day off was stepped over, a deadline */
function marksOf(plan: Plan, price: ChangePrice | null): Map<string, string[]> | undefined {
  if (!price) return undefined
  const marks = new Map<string, string[]>()
  const add = (day: string, text: string) => marks.set(day, [...(marks.get(day) ?? []), text])
  for (const [day, binding] of dayBindings(price.reports))
    add(
      day,
      binding.kind === 'day-limit' ? m.preview_mark_limit({ hours: fmtHours(binding.hours) }) : m.preview_mark_off(),
    )
  for (const { calendar, deadline } of price.courses) {
    const found = plan.calendars.find((c) => c.id === calendar)
    if (deadline) add(deadline, m.preview_mark_deadline({ name: found?.short ?? found?.name ?? calendar }))
  }
  return marks
}

export interface Storing {
  busy: boolean
  error: string | null
}

/**
 * A change shown on the calendar before it is stored: what the views draw instead of the plan, the old slot and the
 * cause of each moved session, the words under the days, the session lit with its row, and storing it.
 */
export function useShownChange(wholePlan: Plan) {
  const [shown, setShown] = useState<ShownChange | null>(null)
  const [lit, setLit] = useState<string | null>(null)
  const [storing, setStoring] = useState<Storing>({ busy: false, error: null })
  const preview = useMemo<UpdatePreview | null>(() => {
    const worked = shown ? previewUpdate(wholePlan, shown.changes) : null
    return worked && !worked.problem ? worked : null
  }, [wholePlan, shown])
  const proposed = useMemo<ReadonlyMap<string, ProposedSlot> | undefined>(
    () =>
      preview
        ? new Map(
            preview.diff.changed
              .filter(({ before, after }) => before.start !== after.start)
              .map(({ before }) => [
                before.uid,
                { s: parseLocal(before.start), e: parseLocal(before.end), cause: shown?.price?.causes[before.uid] },
              ]),
          )
        : undefined,
    [preview, shown],
  )
  const dayMarks = useMemo<Map<string, string[]> | undefined>(
    () => (preview && shown ? marksOf(wholePlan, shown.price) : undefined),
    [wholePlan, preview, shown],
  )

  const show = (changes: PlanChange[], price: ChangePrice | null, source: ShownSource) => {
    setShown({ changes, price, source })
    setLit(null)
    setStoring({ busy: false, error: null })
  }
  const drop = () => {
    setShown(null)
    setLit(null)
    setStoring({ busy: false, error: null })
  }
  /**
   * Stores the shown change; true when it was stored, false when it failed and stays shown with the reason.
   * `stored` runs in the same update that drops it, so that nothing is drawn between the two.
   */
  async function store(changeAll: (changes: PlanChange[]) => Promise<void>, stored?: () => void): Promise<boolean> {
    if (!shown) return false
    setStoring({ busy: true, error: null })
    try {
      await changeAll(shown.changes)
      stored?.()
      drop()
      return true
    } catch (err) {
      setStoring({ busy: false, error: err instanceof Error ? err.message : String(err) })
      return false
    }
  }

  return { shown: preview ? shown : null, preview, proposed, dayMarks, lit, setLit, storing, show, drop, store }
}
