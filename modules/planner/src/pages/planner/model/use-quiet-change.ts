import { m } from '@lc/i18n/messages'
import { stepSize, type PlanChange } from '@lc/plan-domain'
import { useState } from 'react'

import { describeWhole } from '../../../features/history'
import type { PlanSession } from './use-plan-session'

const errorText = (err: unknown) => m.save_failed({ reason: err instanceof Error ? err.message : String(err) })

/** An undo or a redo waiting for an answer, since it takes back or brings again more changes than it names */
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
  // Kept with where the plan stood, so that a step recorded or undone since drops the question.
  const here = `${cursor} ${steps.length} ${steps[cursor - 1]?.at ?? ''}`
  const [asked, setAsked] = useState<{ at: string; to: number; move: AskedMove } | null>(null)
  const asking = asked?.at === here ? asked.move : null
  /** Moves the plan to `to`, which the control names as `named` changes, asking first when the steps hold more */
  const move = (to: number, named: number) => {
    if (asking !== null) return
    const count = steps.slice(Math.min(to, cursor), Math.max(to, cursor)).reduce((sum, s) => sum + stepSize(s), 0)
    if (count > named) setAsked({ at: here, to, move: { redo: to > cursor, count } })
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
    undo: () => canUndo && move(cursor - 1, 1),
    redo: () => canRedo && move(cursor + 1, 1),
    /** The undo or redo waiting for an answer; null when none waits */
    asking,
    confirmAsked: () => {
      setAsked(null)
      if (asked && asking) quietly(session.travel(asked.to))
    },
    cancelAsked: () => setAsked(null),
    /** Takes back the last `count` steps at once; asks first, as undo does, when they hold more than `count` changes */
    back: (count: number) => canUndo && move(Math.max(0, cursor - count), count),
    /** The step a bar offers to take back right after it was made */
    lastStep: session.lastStep && {
      label: describeWhole(session.lastStep),
      run: () => session.travel(cursor - 1),
    },
  }
}
