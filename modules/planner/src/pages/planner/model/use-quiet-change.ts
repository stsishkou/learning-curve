import { m } from '@lc/i18n/messages'
import { stepSize, type HistoryStep, type PlanChange } from '@lc/plan-domain'
import { useState } from 'react'

import { describeWhole } from '../../../features/history'
import type { PlanSession } from './use-plan-session'

const errorText = (err: unknown) => m.save_failed({ reason: err instanceof Error ? err.message : String(err) })

/** An undo or a redo waiting for an answer, since it takes back or brings again more than one change */
export interface AskedMove {
  redo: boolean
  count: number
}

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
  const undoKey = undone && `undo ${cursor} ${undone.at}`
  const redoKey = redone && `redo ${cursor} ${redone.at}`
  const asking: AskedMove | null =
    undone && asked === undoKey
      ? { redo: false, count: stepSize(undone) }
      : redone && asked === redoKey
        ? { redo: true, count: stepSize(redone) }
        : null
  const move = (step: HistoryStep | undefined, key: string | undefined, to: number) => {
    if (!step || asking !== null) return
    if (stepSize(step) > 1) setAsked(key ?? null)
    else quietly(session.travel(to))
  }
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
     * Ctrl/⌘ Z, the toolbar's arrow and the undo bar all come here, and redo likewise. A step that holds others asks
     * first, once, in the undo bar: one press must not take back or bring again more than it says.
     */
    undo: () => move(undone, undoKey, cursor - 1),
    redo: () => move(redone, redoKey, cursor + 1),
    /** The undo or redo waiting for an answer; null when none waits */
    asking,
    confirmAsked: () => {
      setAsked(null)
      if (asking) quietly(session.travel(asking.redo ? cursor + 1 : cursor - 1))
    },
    cancelAsked: () => setAsked(null),
    /** Takes back the last `count` steps at once */
    back: (count: number) => canUndo && quietly(session.travel(Math.max(0, cursor - count))),
    /** The step a bar offers to take back right after it was made */
    lastStep: session.lastStep && {
      label: describeWhole(session.lastStep),
      run: () => session.travel(cursor - 1),
    },
  }
}
