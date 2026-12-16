import {
  applyChange,
  applyEdits,
  editedUids,
  emptyEdits,
  emptyHistory,
  emptyTrash,
  foldTo,
  forgetRoad,
  historyEdits,
  historyView,
  nameStep,
  putBack,
  recordChange,
  tidy,
  trashOf,
  travel,
  type Plan,
  type PlanChange,
  type PlanEdits,
  type PlanHistory,
  type PlanTrash,
  type PlanView,
  type RuleWarning,
  type TidyRecipe,
} from '@lc/plan-domain'
import { planFileName } from '@lc/plan-domain/ics'
import { courseFinishes } from '@lc/plan-domain/insights'
import { previewUpdate, travelOutcome, type UpdatePreview } from '@lc/plan-domain/protocol'
import { useCallback, useMemo, useState } from 'react'

import { downloadText } from '../../../shared/lib'

/** The plan on screen with the host's way to change it: the project plan, and each edit, undo and redo goes to the host. */
export interface PlannerPlan {
  /** The plan as the host holds it, with who may change it, which events were edited, the trash and the history */
  view: PlanView
  /** Stores one change. Resolves once `view` is fresh; rejects with the reason. */
  change: (change: PlanChange) => Promise<void>
  /** Stores the changes of an update in order, all or none. Resolves once `view` is fresh. */
  changeAll: (changes: readonly PlanChange[]) => Promise<void>
  /**
   * Stores the changes of a preview worked out on `view` at revision `over`, all or none: `stale`, storing nothing,
   * when the plan was written since. Resolves once `view` is fresh. A host without revisions leaves it out.
   */
  changeOver?: ((changes: readonly PlanChange[], over: string) => Promise<'stored' | 'stale'>) | undefined
  /**
   * Moves the plan to a point of its history: 0 is before the first change. With `over`, the revision of the view the
   * move was picked or worked out on, `stale`, storing nothing, when the plan was written since; a view without a
   * revision never sends one. Resolves once `view` is fresh.
   */
  travel: (cursor: number, over?: string) => Promise<'stored' | 'stale'>
  /**
   * What moving the plan to `cursor` would do: the plan there and how it differs from the plan now, with the revision
   * it was worked out on where the host keeps one.
   */
  previewTravel: (cursor: number) => Promise<{ preview: UpdatePreview; over?: string | undefined }>
  /**
   * Tidies the history by `recipes`; the plan stays and what goes can be put back. This and the calls below resolve
   * once `view` is fresh and reject with the reason; with `over`, as `travel`, they answer `stale` and store nothing
   * when the plan was written since.
   */
  tidyHistory: (recipes: readonly TidyRecipe[], over?: string) => Promise<'stored' | 'stale'>
  /** Puts the steps of the last tidy back; rejects when there is nothing to put back. */
  putBackHistory: () => Promise<void>
  /** Names the step at `index` a kept point, or takes its name off with an empty one; rejects past the limit. */
  nameStep: (index: number, name: string, over?: string) => Promise<'stored' | 'stale'>
  /** Folds the applied steps after `cursor` into the current one, so that undoing it goes back to `cursor`. */
  foldHistory: (cursor: number, over?: string) => Promise<'stored' | 'stale'>
  forgetRoad: (id: string) => Promise<void>
}

interface OpenFile {
  name: string
  /** id of the library file it is a version of, when it came from there or was saved there */
  origin?: string | undefined
  /** The file as it was read */
  base: Plan
  /** What was changed since, kept in the browser only */
  edits: PlanEdits
  trash: PlanTrash
  history: PlanHistory
}

/**
 * The plan on screen and the one way to change it. Normally that is the project plan and changes go to the host;
 * while a file is open, the file is shown and changes stay in the browser until it is downloaded.
 */
export function usePlanSession({
  view,
  change: onChange,
  changeAll: onChangeAll,
  changeOver: onChangeOver,
  travel: onTravel,
  previewTravel: onPreviewTravel,
  tidyHistory: onTidyHistory,
  putBackHistory: onPutBackHistory,
  nameStep: onNameStep,
  foldHistory: onFoldHistory,
  forgetRoad: onForgetRoad,
}: PlannerPlan) {
  const [file, setFile] = useState<OpenFile | null>(null)
  // Changes on their way to the host, shown at once so a dragged event does not jump back while saving.
  const [pending, setPending] = useState<PlanChange[]>([])
  // True after a change, until the person dismisses the bar that offers to take it back.
  const [justChanged, setJustChanged] = useState(false)
  // The rules the last change broke, said until closed. A done session changed is not one: the person did it on purpose.
  const [warnings, setWarnings] = useState<RuleWarning[]>([])

  const plan = useMemo(() => {
    if (file) return applyEdits(file.base, file.edits).plan
    if (!pending.length) return view.plan
    let edits = emptyEdits()
    for (const change of pending) {
      try {
        edits = applyChange(view.plan, edits, change)
      } catch {
        // A change that cannot be previewed (a restore from the trash) shows up when the host answers.
      }
    }
    return applyEdits(view.plan, edits).plan
  }, [file, pending, view.plan])

  const change = useCallback(
    async (next: PlanChange) => {
      const broken = previewUpdate(plan, [next]).warnings.filter((warning) => warning.rule !== 'done')
      if (file) {
        const edits = applyChange(file.base, file.edits, next)
        const history = recordChange(file.history, applyEdits(file.base, file.edits).plan, next, edits)
        setFile({ ...file, edits, trash: trashOf(file.base, edits), history })
        setWarnings(broken)
        setJustChanged(true)
        return
      }
      setPending((prev) => [...prev, next])
      try {
        await onChange(next)
        setWarnings(broken)
        setJustChanged(true)
      } finally {
        setPending((prev) => prev.filter((other) => other !== next))
      }
    },
    [file, onChange, plan],
  )

  /** Applies the changes of an update in order, each as a step of the history. */
  const changeAll = useCallback(
    async (list: readonly PlanChange[]) => {
      if (file) {
        let { edits, history: steps } = file
        for (const [index, next] of list.entries()) {
          const before = applyEdits(file.base, edits).plan
          edits = applyChange(file.base, edits, next)
          // As the host keeps it: the point before an update of several changes.
          const mark = index === 0 && list.length > 1 ? 'update' : undefined
          steps = recordChange(steps, before, next, edits, undefined, undefined, mark)
        }
        setFile({ ...file, edits, trash: trashOf(file.base, edits), history: steps })
      } else {
        await onChangeAll(list)
      }
      // The dialogs that send several changes showed their warnings before they were applied.
      setWarnings([])
      setJustChanged(true)
    },
    [file, onChangeAll],
  )

  /** Applies the changes of a preview worked out on the plan at `over`; `stale`, storing nothing, when it moved on. */
  const changeOver = useCallback(
    async (list: readonly PlanChange[], over: string | undefined): Promise<'stored' | 'stale'> => {
      if (file || over === undefined || !onChangeOver) {
        await changeAll(list)
        return 'stored'
      }
      const answer = await onChangeOver(list, over)
      if (answer === 'stored') {
        setWarnings([])
        setJustChanged(true)
      }
      return answer
    },
    [file, onChangeOver, changeAll],
  )

  const history = useMemo(() => (file ? historyView(file.history) : view.history), [file, view.history])

  /**
   * Runs a history call worked out on the view at revision `over`: `local` on the file while one is open, `remote` on
   * the host otherwise, over `over` when the view had one. A call worked out on the other of the two is `stale`: one
   * over a revision was worked out on the project plan, not on the file opened since, and one without a revision, on a
   * host that keeps them, on a file closed since.
   */
  const overView = useCallback(
    async (
      over: string | undefined,
      local: (open: OpenFile) => void,
      remote: (...revision: [] | [string]) => Promise<'stored' | 'stale'>,
    ): Promise<'stored' | 'stale'> => {
      if (file) {
        if (over !== undefined) return 'stale'
        local(file)
        return 'stored'
      }
      if (over !== undefined) return remote(over)
      return view.revision === undefined ? remote() : 'stale'
    },
    [file, view.revision],
  )

  const moveFile = useCallback((open: OpenFile, cursor: number) => {
    const moved = travel(open.history, cursor)
    const edits = historyEdits(moved)
    setFile({ ...open, edits, trash: trashOf(open.base, edits), history: moved })
  }, [])

  /** Moves the plan to a point counted from where it stands now, as undo and redo outside the History window do. */
  const go = useCallback(
    async (cursor: number) => {
      setJustChanged(false)
      setWarnings([])
      if (file) moveFile(file, cursor)
      else await onTravel(cursor)
    },
    [file, moveFile, onTravel],
  )

  /** Moves the plan to a point of the history picked or worked out on the view at revision `over`, as `changeOver`. */
  const goOver = useCallback(
    async (cursor: number, over: string | undefined): Promise<'stored' | 'stale'> =>
      overView(
        over,
        (open) => {
          setJustChanged(false)
          setWarnings([])
          moveFile(open, cursor)
        },
        async (...revision) => {
          setJustChanged(false)
          setWarnings([])
          return onTravel(cursor, ...revision)
        },
      ),
    [overView, moveFile, onTravel],
  )

  const previewMove = useCallback(
    async (cursor: number): Promise<{ preview: UpdatePreview; over?: string | undefined }> => {
      if (!file) return onPreviewTravel(cursor)
      return { preview: travelOutcome(plan, applyEdits(file.base, historyEdits(travel(file.history, cursor))).plan) }
    },
    [file, onPreviewTravel, plan],
  )

  const tidyUp = useCallback(
    (recipes: readonly TidyRecipe[], over: string | undefined) =>
      overView(
        over,
        (open) => {
          const finished = courseFinishes(plan).map((finish) => finish.calendar)
          setFile({ ...open, history: tidy(open.history, recipes, finished, Date.now()) })
        },
        (...revision) => onTidyHistory(recipes, ...revision),
      ),
    [overView, onTidyHistory, plan],
  )

  const putBackTidy = useCallback(async () => {
    if (!file) return onPutBackHistory()
    const back = putBack(file.history, Date.now())
    if (!back) throw new Error('Nothing to put back')
    setFile({ ...file, history: back })
  }, [file, onPutBackHistory])

  const nameAt = useCallback(
    (index: number, name: string, over: string | undefined) =>
      overView(
        over,
        (open) => {
          const named = nameStep(open.history, index, name)
          if (!named) throw new Error('This step cannot be named')
          setFile({ ...open, history: named })
        },
        (...revision) => onNameStep(index, name, ...revision),
      ),
    [overView, onNameStep],
  )

  const foldUpTo = useCallback(
    (cursor: number, over: string | undefined) =>
      overView(
        over,
        (open) => setFile({ ...open, history: foldTo(open.history, cursor) }),
        (...revision) => onFoldHistory(cursor, ...revision),
      ),
    [overView, onFoldHistory],
  )

  const forget = useCallback(
    async (id: string) => {
      if (!file) return onForgetRoad(id)
      setFile({ ...file, history: forgetRoad(file.history, id) })
    },
    [file, onForgetRoad],
  )

  const edited = useMemo(() => new Set(file ? editedUids(file.edits) : view.edited), [file, view.edited])

  return {
    plan,
    /** A file is always editable: its changes never leave the browser. */
    canEdit: file ? true : view.access === 'owner',
    /**
     * Whether the host holds the event `uid`. One made by a change still on its way, such as a repeat moved out of
     * its series, is only on screen so far, under a uid the host does not know.
     */
    saved: (uid: string) => file !== null || view.plan.events.some((e) => e.uid === uid),
    edited,
    trash: file ? file.trash : view.trash,
    change,
    changeAll,
    changeOver,
    /** The revision of the plan on screen, where the host keeps one; a file has none */
    revision: file ? undefined : view.revision,
    history,
    travel: go,
    travelOver: goOver,
    previewTravel: previewMove,
    tidyHistory: tidyUp,
    putBackHistory: putBackTidy,
    nameStep: nameAt,
    foldHistory: foldUpTo,
    forgetRoad: forget,
    /** The step a bar offers to take back right after it was made */
    lastStep: justChanged && history.cursor > 0 ? (history.steps[history.cursor - 1] ?? null) : null,
    /** The rules of the plan that step broke; they stopped nothing */
    lastWarnings: warnings,
    dismissLastStep: () => setJustChanged(false),
    dismissWarnings: () => setWarnings([]),
    file: file
      ? { name: file.name, origin: file.origin, changes: edited.size + Object.keys(file.edits.calendars).length }
      : null,
    openFile: (name: string, base: Plan, origin?: string) => {
      setFile({ name, origin, base, edits: emptyEdits(), trash: emptyTrash(), history: emptyHistory() })
      setJustChanged(false)
    },
    /** The file as it is now was saved to the library as `origin`: what follows is counted from here. */
    fileSaved: (origin: string) => {
      if (file)
        setFile({ ...file, origin, base: plan, edits: emptyEdits(), trash: emptyTrash(), history: emptyHistory() })
      setJustChanged(false)
    },
    closeFile: () => {
      setFile(null)
      setJustChanged(false)
    },
    downloadFile: () =>
      downloadText(file?.name ?? planFileName(plan), JSON.stringify(plan, null, 2), 'application/json'),
  }
}

export type PlanSession = ReturnType<typeof usePlanSession>
