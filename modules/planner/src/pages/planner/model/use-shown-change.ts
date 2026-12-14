import { fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal, type Plan, type PlanChange } from '@lc/plan-domain'
import { previewUpdate, type UpdatePreview } from '@lc/plan-domain/protocol'
import { dayBindings } from '@lc/plan-domain/rebalance'
import { useEffect, useMemo, useState } from 'react'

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

/** A change the server took, shown until the plan it made reaches the page */
interface Settling {
  stored: (() => void) | undefined
}

/**
 * How long a stored change stays shown when the plan on the page does not change: a change that changed nothing, or a
 * host that does not send the plan back. The stored plan itself arrives a frame or two after the server answers.
 */
const SETTLE_MS = 400

/**
 * A change shown on the calendar before it is stored: what the views draw instead of the plan, the old slot and the
 * cause of each moved session, the words under the days, the session lit with its row, and storing it.
 */
export function useShownChange(wholePlan: Plan) {
  const [shown, setShown] = useState<ShownChange | null>(null)
  const [lit, setLit] = useState<string | null>(null)
  const [storing, setStoring] = useState<Storing>({ busy: false, error: null })
  const [settling, setSettling] = useState<Settling | null>(null)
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
    setSettling(null)
  }
  const settle = (done: Settling) => {
    done.stored?.()
    drop()
  }
  // The server answers a render or two before the plan it stored reaches the page, and a render between them can
  // bring the old plan again. Dropped any earlier, the calendar would draw every moved block back in its old slot for
  // a moment. The plan has arrived when the change, worked out on it, changes nothing.
  const left = preview ? preview.diff.changed.length + preview.diff.added.length + preview.diff.removed.length : 0
  if (settling && left === 0) settle(settling)
  useEffect(() => {
    if (!settling) return undefined
    const timer = setTimeout(() => settle(settling), SETTLE_MS)
    return () => clearTimeout(timer)
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- one wait per stored change
  }, [settling])

  /**
   * Stores the shown change; true when it was stored, false when it failed and stays shown with the reason. It stays
   * shown until the stored plan is on the page; `stored` runs in the same update that drops it.
   */
  async function store(changeAll: (changes: PlanChange[]) => Promise<void>, stored?: () => void): Promise<boolean> {
    if (!shown) return false
    setStoring({ busy: true, error: null })
    try {
      await changeAll(shown.changes)
    } catch (err) {
      setStoring({ busy: false, error: err instanceof Error ? err.message : String(err) })
      return false
    }
    setSettling({ stored })
    return true
  }

  return { shown: preview ? shown : null, preview, proposed, dayMarks, lit, setLit, storing, show, drop, store }
}
