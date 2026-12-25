import { m } from '@lc/i18n/messages'
import {
  canName,
  canTidy,
  DAY,
  HISTORY_KEEP_DAYS,
  historyFindings,
  KEPT_LIMIT,
  stepSize,
  tidyPreview,
  toMinsk,
  type HistoryRoad,
  type HistoryView,
  type PlanChange,
  type TidyRecipe,
} from '@lc/plan-domain'
import { Button, Eraser, Kbd, keyHint, Modal, Redo2, Segmented, Undo2, useLetterKeys } from '@lc/ui'
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { useKept } from '../../../shared/lib'
import { useHistoryView, type HistoryViewName } from '../model/view'
import { Findings } from './Findings'
import { HistoryLine } from './HistoryLine'
import { HistoryList } from './HistoryList'
import { Roads } from './Roads'
import { ClearedNote, TidyPanel } from './TidyPanel'
import { TravelStrip } from './TravelStrip'

interface Props {
  /** The parent owns it and sets it to false in `onClose` */
  open: boolean
  /** The stored steps, oldest first, and `cursor`: how many of them are applied now */
  history: HistoryView
  /** `⌘` or `Ctrl`, for the shortcut hints */
  mod: string
  /** Minsk wall-clock ms: the current week, and times of today's steps; null before the clock is known */
  now: number | null
  /** Ids of the calendars whose course is finished, for Tidy's Finished courses */
  finished: readonly string[]
  /** Calendar id → its name, for what the steps say */
  calendarNames: ReadonlyMap<string, string>
  /**
   * This and the calls below reject with the reason. Those that answer are made over the history the window shows:
   * `stale`, storing nothing, when it was written elsewhere since.
   */
  onTravel: (cursor: number) => Promise<'stored' | 'stale'>
  /**
   * Tidies by the recipes picked; the plan stays and what goes can be put back. This and the calls up to `onChanges`
   * are absent where the plan cannot be changed.
   */
  onTidy?: ((recipes: readonly TidyRecipe[]) => Promise<'stored' | 'stale'>) | undefined
  onPutBack?: (() => Promise<void>) | undefined
  /** Names the step at `index` a kept point, or takes the name off with an empty one */
  onName?: ((index: number, name: string) => Promise<'stored' | 'stale'>) | undefined
  /** Folds the applied steps after `cursor` into the current one */
  onFold?: ((cursor: number) => Promise<'stored' | 'stale'>) | undefined
  onForgetRoad?: ((id: string) => Promise<void>) | undefined
  /** Stores the changes of an update, all or none, for a road walked again; absent where the plan cannot be changed */
  onChanges?: ((changes: readonly PlanChange[]) => Promise<void>) | undefined
  onClose: () => void
  /** Shows the move on the calendar before it is made: false when nothing on it changes its time; rejects with the reason */
  onShow?: ((cursor: number) => Promise<boolean>) | undefined
  /** While the move is shown the window steps aside, keeping the point picked */
  parked?: boolean | undefined
  /** Opens Settings, where the study time is, after the window has closed; absent where the plan cannot be changed */
  onOpenStudyTime?: (() => void) | undefined
  /** Opens Reschedule for the calendar, after the window has closed; absent where the plan cannot be changed */
  onReschedule?: ((calendar: string) => void) | undefined
}

const messageOf = (err: unknown) => (err instanceof Error ? err.message : String(err))
const reason = (err: unknown) => m.save_failed({ reason: messageOf(err) })

// The scrubber and Tidy's boxes take no text: the window's letters and Ctrl/⌘ Z still reach it from them.
const typing = (target: EventTarget) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(textarea|select)$/i.test(target.tagName) ||
    (target instanceof HTMLInputElement && !/^(range|checkbox)$/.test(target.type)))

/** The letter a key names; a layout without Latin letters is read by the key's place, as the page's shortcuts are */
const letterOf = (e: KeyboardEvent) =>
  (/^[\x20-\x7e]$/.test(e.key) ? e.key : (/^Key([A-Z])$/.exec(e.code)?.[1] ?? '')).toLowerCase()

/**
 * Every change by week: pick a point to see what moving the plan there takes, then move it, fold the steps after it
 * or stay. Points can be named, and Tidy takes the steps the person picks out, struck through first, with a way back.
 * Under the list, the roads not taken can be walked again or forgotten. The same steps read as a line of days, which
 * shares the picked point and the strip with the list.
 */
export function HistoryDialog({
  open,
  history,
  mod,
  now,
  finished,
  calendarNames,
  onTravel,
  onTidy,
  onPutBack,
  onName,
  onFold,
  onForgetRoad,
  onChanges,
  onClose,
  onShow,
  parked = false,
  onOpenStudyTime,
  onReschedule,
}: Props) {
  const [error, setError] = useState('')
  const [picked, setPicked] = useState<number | null>(null)
  // The point whose move was asked to be shown and changes no event's time
  const [still, setStill] = useState<number | null>(null)
  const [tidying, setTidying] = useState(false)
  const [recipes, setRecipes] = useState<TidyRecipe[]>(['detours'])
  const [openRoad, setOpenRoad] = useState<string | null>(null)
  const [letters] = useLetterKeys()
  const [chosenView, setView] = useHistoryView()
  const body = useRef<HTMLDivElement>(null)
  const { steps, cursor, cleared, roads } = history
  // A refusal is read against the history as it is when it comes back, not as it was when the button was pressed.
  const latest = useRef(history)
  useLayoutEffect(() => {
    latest.current = history
  })
  // A pick or Tidy says what it would do to the history as it was: when another window or a call changes it, they end.
  const where = `${cursor} ${steps.length}`
  const [pickedAt, setPickedAt] = useState(where)
  if (pickedAt !== where) {
    setPickedAt(where)
    setPicked(null)
    setStill(null)
  }
  const tidies = onTidy !== undefined && canTidy(history)
  if (tidying && !tidies) setTidying(false)
  const target = picked !== null && picked !== cursor && picked <= steps.length ? picked : null
  // `now` is wall-clock; the preview finds the current week from an instant.
  const instant = now === null ? null : now - toMinsk(0)
  const preview = useMemo(
    () => (instant === null ? null : tidyPreview(history, recipes, finished, instant)),
    [history, recipes, finished, instant],
  )
  const tidy = tidying && tidies ? preview : null
  // Tidy strikes out what goes in the list, so it shows the list while it is open.
  const view: HistoryViewName = tidy || steps.length === 0 ? 'list' : chosenView
  const findings = useMemo(() => historyFindings(history), [history])
  // The window stays mounted while closed: each opening starts with the findings folded to their line.
  const opening = useKept(open ? true : null, () => true).generation

  /**
   * `refused` says what a refusal means, when the window knows it better than the service's own reason. A call made
   * over a history written elsewhere since answers `stale`: the window then shows the history as it is and says so.
   */
  async function attempt(work: () => Promise<unknown>, refused: (err: unknown) => string = reason) {
    try {
      setError((await work()) === 'stale' ? m.history_stale() : '')
    } catch (err) {
      setError(refused(err))
    }
  }

  const go = (to: number) =>
    attempt(async () => {
      const answer = await onTravel(to)
      setPicked(null)
      return answer
    })

  /** A move of one plain step is made at once; any other waits in the strip, which says what it takes. */
  function pick(to: number) {
    if (to < 0 || to > steps.length) return
    const between = steps[Math.min(to, cursor)]
    if (to === cursor) setPicked(null)
    else if (Math.abs(to - cursor) === 1 && between && stepSize(between) === 1) {
      setPicked(null)
      void go(to)
    } else setPicked(to)
  }

  /** The line picks without moving: the strip says what any move takes, one plain step too. */
  function scrub(to: number) {
    if (to < 0 || to > steps.length) return
    setPicked(to === cursor ? null : to)
  }

  function name(index: number, text: string): Promise<void> {
    const step = steps[index]
    if (!onName || !step || text.trim() === (step.name ?? '')) return Promise.resolve()
    // The service would refuse it in English: what is full is known here, and said in the person's language.
    if (text.trim() !== '' && !canName(steps, index)) {
      setError(m.history_kept_full({ count: KEPT_LIMIT }))
      return Promise.resolve()
    }
    return attempt(() => onName(index, text))
  }

  // The offer shows only while there is something to put back: once it is gone, another window was first.
  const bringBack =
    onPutBack &&
    (() => void attempt(onPutBack, (err) => (latest.current.cleared ? reason(err) : m.history_nothing_to_put_back())))

  const walk = (road: HistoryRoad) =>
    attempt(
      async () => {
        await onChanges?.(road.steps.map((line) => line.change))
        // The new steps stand at the top, where the plan now is.
        body.current?.closest('[data-modal-scroll]')?.scrollTo({ top: 0 })
      },
      (err) => m.history_road_failed({ reason: messageOf(err) }),
    )

  // Refused as stale, Tidy stays open on the history as it is now, to be looked at again.
  const tidyUp = (taking: TidyRecipe[]) =>
    attempt(async () => {
      if (!onTidy) return 'stored'
      const answer = await onTidy(taking)
      if (answer === 'stored') {
        setTidying(false)
        setPicked(null)
      }
      return answer
    })

  const toggleTidy = () => {
    setTidying(!tidying)
    setPicked(null)
  }

  const switchView = (next: HistoryViewName) => {
    if (next === 'line') setTidying(false)
    setView(next)
  }

  const close = () => {
    setPicked(null)
    setTidying(false)
    setOpenRoad(null)
    setError('')
    onClose()
  }

  // While the window is open, Ctrl/⌘ Z goes through the strip as a pick does, so that a fold says what it takes.
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const { target: on } = e
    // Switching the view unmounts the focused row and the focus falls to the body: the keys must go on working.
    const inside =
      on instanceof Node && (on === document.body || body.current?.closest('dialog')?.contains(on) === true)
    if (!inside || typing(on) || e.altKey) return
    const letter = letterOf(e)
    if ((e.ctrlKey || e.metaKey) && letter === 'z') {
      e.preventDefault()
      e.stopPropagation()
      setTidying(false)
      pick(e.shiftKey ? cursor + 1 : cursor - 1)
    } else if (!e.ctrlKey && !e.metaKey && !e.shiftKey && letter === 't' && letters && tidies) {
      e.preventDefault()
      toggleTidy()
    } else if (!e.ctrlKey && !e.metaKey && !e.shiftKey && letter === 'l' && letters && steps.length > 0) {
      e.preventDefault()
      switchView(view === 'list' ? 'line' : 'list')
    }
  })
  useEffect(() => {
    if (!open) return undefined
    const listen = (e: KeyboardEvent) => onKey(e)
    // Before the page's shortcuts, which would undo behind the dialog.
    window.addEventListener('keydown', listen, true)
    return () => window.removeEventListener('keydown', listen, true)
  }, [open])

  const daysLeft =
    cleared && now !== null
      ? Math.max(1, Math.ceil((toMinsk(Date.parse(cleared.at)) + HISTORY_KEEP_DAYS * DAY - now) / DAY))
      : HISTORY_KEEP_DAYS
  const taking = tidy ? recipes.filter((recipe) => tidy.counts[recipe] > 0) : []
  const tKey = keyHint('T', letters)
  const lKey = keyHint('L', letters)

  return (
    <Modal
      open={open && !parked}
      size="wide"
      title={m.history()}
      closeLabel={m.close()}
      meta={m.history_hint()}
      actions={
        <>
          {steps.length > 0 && (
            <span className="-my-1 flex flex-none items-center gap-1.5 text-[0.8125rem]">
              <Segmented
                label={m.history_view()}
                value={view}
                options={[
                  { value: 'list', label: m.history_view_list() },
                  { value: 'line', label: m.history_view_line() },
                ]}
                onChange={switchView}
              />
              {lKey && (
                <span className="hidden md:inline-flex">
                  <Kbd>{lKey}</Kbd>
                </span>
              )}
            </span>
          )}
          {preview && tidies && (
            <Button
              className={`-my-1 flex flex-none items-center gap-1.5 px-2.5! py-1! text-[0.8125rem] ${tidying ? 'border-focus bg-surface-2' : ''}`}
              icon={<Eraser size={14} aria-hidden />}
              label={m.history_tidy()}
              aria-pressed={tidying}
              onClick={toggleTidy}
            >
              {tKey && (
                <span className="hidden md:inline-flex">
                  <Kbd>{tKey}</Kbd>
                </span>
              )}
            </Button>
          )}
        </>
      }
      head={
        ((target !== null && !tidy) || error) && (
          <>
            {target !== null && !tidy && (
              <TravelStrip
                steps={steps}
                cursor={cursor}
                to={target}
                onMove={() => void go(target)}
                onShow={
                  onShow &&
                  (() =>
                    void attempt(async () => {
                      if (!(await onShow(target))) setStill(target)
                    }))
                }
                still={still === target}
                forgets={cleared && target < cleared.kept ? cleared.count : undefined}
                onFold={
                  onFold &&
                  (() =>
                    void attempt(async () => {
                      const answer = await onFold(target)
                      setPicked(null)
                      return answer
                    }))
                }
                onStay={() => setPicked(null)}
                focusOnPick={view === 'list'}
              />
            )}
            {error && (
              <p className="mt-2 text-[0.8125rem] text-today-ink" role="alert">
                {error}
              </p>
            )}
          </>
        )
      }
      footer={
        tidy ? (
          <>
            {cleared && (
              <p className="basis-full text-[0.78125rem] text-muted" data-tidy-replaces>
                {m.history_tidy_replaces({ count: cleared.count })}
              </p>
            )}
            <span className="mr-auto self-center text-[0.9375rem] font-semibold tabular-nums" data-tidy-total>
              {m.history_tidy_total({ from: steps.length, to: tidy.left })}
            </span>
            <Button onClick={toggleTidy}>{m.cancel()}</Button>
            <Button primary disabled={!tidy.going.size} onClick={() => void tidyUp(taking)}>
              {tidy.going.size ? m.history_tidy_run({ count: tidy.going.size }) : m.history_tidy()}
            </Button>
          </>
        ) : (
          // The shortcuts mean nothing on a touch screen, where the row would only wrap on their account
          <>
            <span className="mr-auto flex flex-wrap gap-2">
              <Button
                className="flex items-center gap-1.5"
                disabled={cursor === 0}
                icon={<Undo2 size={15} aria-hidden />}
                label={m.undo()}
                onClick={() => pick(cursor - 1)}
              >
                <span className="hidden md:inline-flex">
                  <Kbd>{mod} Z</Kbd>
                </span>
              </Button>
              <Button
                className="flex items-center gap-1.5"
                disabled={cursor >= steps.length}
                icon={<Redo2 size={15} aria-hidden />}
                label={m.redo()}
                onClick={() => pick(cursor + 1)}
              >
                <span className="hidden md:inline-flex">
                  <Kbd>{mod} ⇧ Z</Kbd>
                </span>
              </Button>
            </span>
            <Button onClick={close}>{m.close()}</Button>
          </>
        )
      }
      onClose={parked ? () => undefined : close}
    >
      <div ref={body} className={tidy ? 'grid gap-3 md:grid-cols-[240px_minmax(0,1fr)] md:items-start' : 'mt-0.5'}>
        {tidy && <TidyPanel preview={tidy} picked={recipes} onPick={setRecipes} />}
        <div className="min-w-0">
          {cleared && <ClearedNote count={cleared.count} days={daysLeft} onPutBack={bringBack} />}
          {findings === null && steps.length > 0 && (
            <p className="mb-2 px-1 text-[0.78125rem] text-muted" data-findings-few>
              {m.history_findings_few()}
            </p>
          )}
          {findings && findings.length > 0 && (
            <Findings
              key={opening}
              history={history}
              findings={findings}
              calendarNames={calendarNames}
              onOpenStudyTime={
                onOpenStudyTime &&
                (() => {
                  close()
                  onOpenStudyTime()
                })
              }
              onReschedule={
                onReschedule &&
                ((calendar) => {
                  close()
                  onReschedule(calendar)
                })
              }
            />
          )}
          {view === 'line' ? (
            <HistoryLine
              history={history}
              now={now}
              picked={target}
              openRoad={openRoad}
              onPick={scrub}
              onAsk={() =>
                body.current?.closest('dialog')?.querySelector<HTMLElement>('[data-strip] [data-move]')?.focus()
              }
              onRoad={setOpenRoad}
              onName={onName && name}
            />
          ) : (
            <HistoryList
              history={history}
              now={now}
              picked={target}
              going={tidy?.going}
              onPick={pick}
              onName={onName && name}
            />
          )}
          {!tidy && roads.length > 0 && (
            <Roads
              roads={roads}
              open={openRoad}
              onOpen={setOpenRoad}
              onWalk={onChanges && walk}
              onForget={onForgetRoad && ((id) => void attempt(() => onForgetRoad(id)))}
            />
          )}
        </div>
      </div>
    </Modal>
  )
}
