import { parseLocal, type Plan, type PlanChange } from '@lc/plan-domain'
import { previewUpdate, type UpdatePreview } from '@lc/plan-domain/protocol'
import { useEffect, useMemo, useRef, useState } from 'react'

import type { ChangePrice, ShownChange, ShownSource } from '../../../shared/ui'
import type { ProposedSlot } from '../../../widgets/week-grid'
import { marksOf } from './day-marks'

export interface Storing {
  busy: boolean
  error: string | null
}

/** A change on screen, with what it does to the plan it was worked out on, kept as it was: that plan may move on */
interface Shown extends ShownChange {
  /** The plan it was worked out on */
  base: Plan
  preview: UpdatePreview
  /** The revision of `base`, where the host keeps one */
  over: string | undefined
}

/** A change the host took, shown until the plan it made reaches the page */
interface Settling {
  /** The plan on the page when it was sent, and its revision: the stored plan is another */
  plan: Plan
  revision: string | undefined
  stored: (() => void) | undefined
}

/**
 * How long a stored change stays shown when the plan on the page does not change: a change that changed nothing, or a
 * host that does not send the plan back. The stored plan itself arrives a frame or two after the server answers.
 */
const SETTLE_MS = 400

/**
 * A change shown on the calendar before it is stored: what the views draw instead of the plan, the old slot and the
 * cause of each moved session, the words under the days, the session lit with its row, and storing it. `revision`
 * is the one of `wholePlan`, where the host keeps one.
 */
export function useShownChange(wholePlan: Plan, revision: string | undefined) {
  const [shown, setShown] = useState<Shown | null>(null)
  // What is pointed at or focused lights over what was chosen; once it is left, the chosen session is lit again.
  const [pointed, setLit] = useState<string | null>(null)
  const [chosen, choose] = useState<string | null>(null)
  const lit = pointed ?? chosen
  // A block that comes under a still pointer as the change is drawn is not pointed at: the browser says the pointer
  // entered it, and the list would scroll away from its top. Pointing lights only once the pointer has moved, a key
  // was pressed or something was pressed since the change was shown.
  const armed = useRef(false)
  // What the pointer came over before it moved: a browser says it entered before it says it moved.
  const waiting = useRef<string | null>(null)
  const pointer = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => {
    const note = (e: PointerEvent) => {
      pointer.current = { x: e.clientX, y: e.clientY }
    }
    window.addEventListener('pointermove', note, { passive: true })
    window.addEventListener('pointerdown', note, { passive: true })
    return () => {
      window.removeEventListener('pointermove', note)
      window.removeEventListener('pointerdown', note)
    }
  }, [])
  useEffect(() => {
    if (!shown) return undefined
    armed.current = false
    waiting.current = null
    const from = pointer.current
    function stop() {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', arm)
      window.removeEventListener('keydown', arm)
    }
    function arm() {
      armed.current = true
      stop()
    }
    // The browser's own move after a layout change leaves the pointer where it was. A real move lights what it is
    // over, since the browser said it entered that before the move.
    function move(e: PointerEvent) {
      if (from && Math.abs(e.clientX - from.x) + Math.abs(e.clientY - from.y) <= 2) return
      arm()
      if (waiting.current !== null) setLit(waiting.current)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerdown', arm)
    window.addEventListener('keydown', arm)
    return stop
  }, [shown])
  const light = (uid: string | null) => {
    if (uid === null || armed.current) setLit(uid)
    if (!armed.current) waiting.current = uid
  }
  const [storing, setStoring] = useState<Storing>({ busy: false, error: null })
  const [refused, setRefused] = useState(false)
  const [settling, setSettling] = useState<Settling | null>(null)
  const preview = shown?.preview ?? null
  const proposed = useMemo<ReadonlyMap<string, ProposedSlot> | undefined>(
    () =>
      shown
        ? new Map(
            shown.preview.diff.changed
              .filter(({ before, after }) => before.start !== after.start)
              .map(({ before }) => [
                before.uid,
                { s: parseLocal(before.start), e: parseLocal(before.end), cause: shown.price?.causes[before.uid] },
              ]),
          )
        : undefined,
    [shown],
  )
  const added = useMemo<ReadonlySet<string> | undefined>(
    () => (shown ? new Set(shown.preview.diff.added.map((e) => e.uid)) : undefined),
    [shown],
  )
  const dayMarks = useMemo<Map<string, string[]> | undefined>(
    () => (shown ? marksOf(shown.preview.after, shown.price) : undefined),
    [shown],
  )
  // Written since it was worked out: by another client while it stood here, or as the host said when asked to store it.
  const stale =
    shown !== null &&
    !settling &&
    !storing.busy &&
    (refused || (shown.over !== undefined && revision !== undefined && revision !== shown.over))

  /**
   * Shows the change worked out on the plan as it is now, or `worked` out already over the revision `over`, as the
   * host works out a move along the history; false when it does not fit it.
   */
  const show = (
    changes: PlanChange[],
    price: ChangePrice | null,
    source: ShownSource,
    worked: { preview: UpdatePreview; over?: string | undefined } = {
      preview: previewUpdate(wholePlan, changes),
      over: revision,
    },
  ): boolean => {
    if (worked.preview.problem) return false
    setShown({ changes, price, source, base: wholePlan, preview: worked.preview, over: worked.over })
    setLit(null)
    choose(null)
    setStoring({ busy: false, error: null })
    setRefused(false)
    return true
  }
  const drop = () => {
    setShown(null)
    setLit(null)
    choose(null)
    setStoring({ busy: false, error: null })
    setRefused(false)
    setSettling(null)
  }
  const settle = (done: Settling) => {
    done.stored?.()
    drop()
  }
  // The server answers a render or two before the plan it stored reaches the page, and a render between them can
  // bring the old plan again under a new identity. Dropped any earlier, the calendar would draw every moved block back
  // in its old slot for a moment. Its revision tells the stored plan; without one, any other plan is taken for it.
  const arrived =
    settling !== null &&
    (settling.revision !== undefined ? revision !== settling.revision : wholePlan !== settling.plan)
  if (settling && arrived) settle(settling)
  useEffect(() => {
    if (!settling) return undefined
    const timer = setTimeout(() => settle(settling), SETTLE_MS)
    return () => clearTimeout(timer)
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- one wait per stored change
  }, [settling])

  /**
   * Stores the shown change over the revision it was worked out on; true when it was stored, false when it failed and
   * stays shown with the reason, or the plan had moved on and it stays shown as stale. It stays shown until the
   * stored plan is on the page; `stored` runs in the same update that drops it.
   */
  async function store(
    save: (changes: readonly PlanChange[], over: string | undefined) => Promise<'stored' | 'stale'>,
    stored?: () => void,
  ): Promise<boolean> {
    if (!shown) return false
    const sent = { plan: wholePlan, revision }
    setStoring({ busy: true, error: null })
    let answer: 'stored' | 'stale'
    try {
      answer = await save(shown.changes, shown.over)
    } catch (err) {
      setStoring({ busy: false, error: err instanceof Error ? err.message : String(err) })
      return false
    }
    if (answer === 'stale') {
      setRefused(true)
      setStoring({ busy: false, error: null })
      return false
    }
    setSettling({ ...sent, stored })
    return true
  }

  return { shown, preview, proposed, added, dayMarks, stale, lit, setLit: light, choose, storing, show, drop, store }
}
