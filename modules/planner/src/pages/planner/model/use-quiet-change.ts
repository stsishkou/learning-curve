import { m } from '@lc/i18n/messages'
import { stepSize, type PlanChange } from '@lc/plan-domain'
import { useState } from 'react'

import { describeWhole } from '../../../features/history'
import type { PlanSession } from './use-plan-session'

const errorText = (err: unknown) => m.save_failed({ reason: err instanceof Error ? err.message : String(err) })

/** Changes made outside a dialog (a drag, an undo, a rename): a failure is kept to show above the calendar. */
export function useQuietChange(session: PlanSession) {
  const [saveError, setSaveError] = useState('')
  const settle = async (work: Promise<void>) => {
    try {
      await work
      setSaveError('')
    } catch (err) {
      setSaveError(errorText(err))
    }
  }
  const quietly = (work: Promise<void>) => void settle(work)

  const { cursor, steps } = session.history
  const canUndo = session.canEdit && cursor > 0
  const canRedo = session.canEdit && cursor < steps.length
  const undone = canUndo ? steps[cursor - 1] : undefined
  const redone = canRedo ? steps[cursor] : undefined
  // Keyed by where the plan stood, so that a step recorded or undone since drops the question.
  const [asked, setAsked] = useState<string | null>(null)
  const askKey = undone && `${cursor} ${undone.at}`
  const asking = undone && asked === askKey ? stepSize(undone) : null
  return {
    saveError,
    change: (change: PlanChange) => quietly(session.change(change)),
    /** Several changes in order, each its own step of the history */
    changeAll: (changes: PlanChange[]) => quietly(session.changeAll(changes)),
    canUndo,
    canRedo,
    /** What Undo and Redo would take back or bring again, for their hints */
    undoLabel: undone && describeWhole(undone),
    redoLabel: redone && describeWhole(redone),
    /**
     * Ctrl/⌘ Z, the toolbar's arrow and the undo bar all come here. A step that holds others asks first, once, in the
     * undo bar: one press must not take back more than it says.
     */
    undo: () => {
      if (!undone || asking !== null) return
      if (stepSize(undone) > 1) setAsked(askKey ?? null)
      else quietly(session.travel(cursor - 1))
    },
    /** How many changes the undo waiting for an answer takes back; null when none waits */
    asking,
    confirmUndo: () => {
      setAsked(null)
      if (asking !== null) quietly(session.travel(cursor - 1))
    },
    cancelUndo: () => setAsked(null),
    redo: () => canRedo && quietly(session.travel(cursor + 1)),
    /** Takes back the last `count` steps at once */
    back: (count: number) => canUndo && quietly(session.travel(Math.max(0, cursor - count))),
    /** The step a bar offers to take back right after it was made */
    lastStep: session.lastStep && {
      label: describeWhole(session.lastStep),
      run: () => session.travel(cursor - 1),
    },
  }
}
