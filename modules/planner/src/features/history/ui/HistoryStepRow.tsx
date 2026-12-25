import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  ASSISTANT_SOURCE,
  hm,
  NAME_MAX,
  providerOfConnection,
  stepSize,
  toMinsk,
  type AutoPoint,
  type HistoryStep,
  type StepLine,
  type TidyRecipe,
} from '@lc/plan-domain'
import { Bot, CalendarSync, Flag } from '@lc/ui'
import { useState } from 'react'

import { appTitle } from '../../../shared/lib'
import { describeStep } from '../model/describe-step'
import { foldText, stepKind, type StepKind } from '../model/digest'
import { TAG } from './styles'

const SIGN: Record<StepKind, string> = {
  moved: '✎',
  resized: '↕',
  added: '＋',
  removed: '−',
  done: '✓',
  replanned: '⇄',
  review: '❡',
  course: '＋',
  setting: '⚙︎',
  other: '✎',
}

const AUTO: Record<AutoPoint, () => string> = {
  replan: m.history_auto_replan,
  update: m.history_auto_update,
  app: m.history_auto_app,
}

const GOING: Record<TidyRecipe, () => string> = {
  detours: m.history_tag_detour,
  fidgets: m.history_going_fidgets,
  undone: m.history_undone,
  weeks: m.history_going_weeks,
  finished: m.history_going_finished,
}

/** The sign a step stands under: the point the plan is at, a step that holds others, or what it did */
export const signOf = (step: HistoryStep, state: 'now' | 'undone' | undefined) =>
  state === 'now' ? '●' : stepSize(step) > 1 ? '▤' : SIGN[stepKind(step)]

/** What a kept point reads as: the person's name, or why the planner kept it */
export const keptName = (step: HistoryStep) => step.name ?? (step.auto ? AUTO[step.auto]() : undefined)

interface Props {
  step: HistoryStep
  /** In the steps, from 0; absent for a line that is not in them, such as a road's */
  index?: number | undefined
  /** `now` for the step the plan stands on, `undone` for the steps after it */
  state: 'now' | 'undone' | undefined
  picked: boolean
  /** When it was made: the time, or the day where no heading says it */
  time: string
  /** The first step of a detour carries its tag */
  detour: boolean
  /** A step of a detour is bracketed */
  bracketed: boolean
  /** The list shows what Tidy would take: only that is struck out, and nothing can be picked or named */
  tidying: boolean
  /** In Tidy: the recipe that takes it */
  going?: TidyRecipe | undefined
  /** Takes the focus when the dialog opens */
  focusOnOpen?: boolean | undefined
  /** Absent in Tidy, where the list only shows what goes */
  onPick?: (() => void) | undefined
  /** Names the point; an empty name takes it off. Absent in Tidy. */
  onName?: ((name: string) => Promise<void>) | undefined
}

/** One step of the history as a line: what it did, how it came, when, and what it holds. */
export function HistoryStepRow({
  step,
  index,
  state,
  picked,
  time,
  detour,
  bracketed,
  tidying,
  going,
  focusOnOpen,
  onPick,
  onName,
}: Props) {
  const [naming, setNaming] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const label = describeStep(step)
  const kept = keptName(step)
  const fold = stepSize(step) > 1
  // The connection's app; which of its accounts is told by the notice that took the edit in.
  const byAssistant = step.source === ASSISTANT_SOURCE
  const app = step.source && !byAssistant ? providerOfConnection(step.source) : null
  const struck = tidying ? going !== undefined : state === 'undone'

  const store = async (text: string) => {
    setNaming(null)
    await onName?.(text)
  }

  return (
    <li
      className={
        bracketed
          ? 'relative before:absolute before:inset-y-1 before:-left-[3px] before:border-l-2 before:border-dashed before:border-line'
          : undefined
      }
    >
      <div
        className={`group relative grid grid-cols-[22px_minmax(0,1fr)_auto] items-baseline gap-x-2.5 rounded-xl border px-3 py-1.5 text-[0.84375rem] ${
          state === 'now'
            ? 'border-focus bg-[color-mix(in_srgb,var(--focus)_10%,var(--surface))]'
            : picked
              ? 'border-dashed border-focus'
              : `border-transparent ${onPick ? 'hover:bg-surface-2' : ''}`
        } ${struck || state === 'undone' ? 'text-muted' : ''}`}
        data-step={index}
        data-going={going}
      >
        <span aria-hidden className={`text-center ${state === 'now' ? 'text-focus' : 'text-muted'}`}>
          {signOf(step, state)}
        </span>
        <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
          {onPick ? (
            // The whole line picks the point; the tags and the name field stand above it.
            <button
              type="button"
              className={`line-clamp-2 max-w-full min-w-0 text-left after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus ${struck ? 'line-through decoration-line' : ''}`}
              aria-current={state === 'now' ? 'step' : undefined}
              data-autofocus={focusOnOpen ? '' : undefined}
              onClick={onPick}
            >
              {label}
            </button>
          ) : (
            <span className={`line-clamp-2 max-w-full min-w-0 ${struck ? 'line-through decoration-line' : ''}`}>
              {label}
            </span>
          )}
          {naming !== null ? (
            <input
              // oxlint-disable-next-line jsx-a11y/no-autofocus -- the person just asked to name the point
              autoFocus
              className="relative w-48 max-w-full rounded-md border border-focus bg-surface px-1.5 text-[0.78125rem] max-md:min-h-11"
              aria-label={m.history_name_field()}
              placeholder={m.history_name_placeholder()}
              maxLength={NAME_MAX}
              value={naming}
              onChange={(e) => setNaming(e.currentTarget.value)}
              onBlur={() => setNaming(null)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  // Esc leaves the field, not the dialog.
                  e.preventDefault()
                  setNaming(null)
                }
                if (e.key === 'Enter') void store(e.currentTarget.value)
              }}
            />
          ) : (
            kept !== undefined &&
            (onName ? (
              <button
                type="button"
                className={`${TAG} relative border-focus text-focus hover:bg-surface-2`}
                aria-label={m.history_rename({ name: kept })}
                onClick={() => setNaming(step.name ?? '')}
              >
                <span aria-hidden>⚑</span>
                <span className="truncate">{kept}</span>
              </button>
            ) : (
              <span className={`${TAG} border-focus text-focus`}>
                <span aria-hidden>⚑</span>
                <span className="truncate">{kept}</span>
              </span>
            ))
          )}
          {app && (
            <span className={TAG}>
              <CalendarSync size={12} aria-hidden />
              {appTitle(app)}
            </span>
          )}
          {byAssistant && (
            <span className={TAG}>
              <Bot size={12} aria-hidden />
              {m.history_by_assistant()}
            </span>
          )}
          {detour && !going && (
            <span className={TAG} data-tip={m.history_tag_detour_hint()}>
              {m.history_tag_detour()}
            </span>
          )}
          {fold && (
            <button
              type="button"
              className={`${TAG} relative hover:bg-surface-2 hover:text-ink`}
              aria-expanded={open}
              data-tip={m.history_fold_hint()}
              onClick={() => setOpen(!open)}
            >
              {foldText(step)}
            </button>
          )}
          {going && <span className={`${TAG} border-today/50 text-today-ink`}>{GOING[going]()}</span>}
        </span>
        <span className="flex items-center gap-1.5 text-[0.78125rem] text-muted tabular-nums">
          {onName && kept === undefined && naming === null && (
            <button
              type="button"
              className="relative grid size-6 place-items-center rounded-md opacity-0 group-hover:opacity-100 hover:bg-surface-2 hover:text-ink focus-visible:opacity-100 max-md:hit-44 pointer-coarse:opacity-100"
              aria-label={m.history_name_action()}
              data-tip={m.history_name_action()}
              onClick={() => setNaming('')}
            >
              <Flag size={13} aria-hidden />
            </button>
          )}
          {state === 'now' ? m.history_here() : state === 'undone' && !going ? m.history_undone() : time}
        </span>
      </div>
      {fold && open && <FoldLines step={step} />}
    </li>
  )
}

/** When a line was made, its day and time */
export const lineTime = (line: Pick<StepLine, 'at'>) => {
  const at = toMinsk(Date.parse(line.at))
  return `${fmtDay(at)} ${hm(at)}`
}

/** Lines with a key each: lines folded in one batch can share their instant. */
export function keyedLines<T extends StepLine>(lines: readonly T[]): { line: T; key: string }[] {
  const seen = new Map<string, number>()
  return lines.map((line) => {
    const n = seen.get(line.at) ?? 0
    seen.set(line.at, n + 1)
    return { line, key: n ? `${line.at} ${n}` : line.at }
  })
}

/** The changes a step holds, oldest first, and how many of them it no longer lists */
function FoldLines({ step }: { step: HistoryStep }) {
  const inside = step.inside ?? []
  const unlisted = (step.folded ?? 0) - inside.length
  const keyed = keyedLines(inside)
  return (
    <ol className="mb-1 ml-[46px] grid gap-0.5 border-l border-line py-1 pl-3 text-[0.78125rem] text-muted">
      {unlisted > 0 && <li>{m.history_fold_unlisted({ count: unlisted })}</li>}
      {keyed.map(({ line, key }) => (
        <li key={key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2">
          <span className="truncate">{describeStep(line)}</span>
          <span className="tabular-nums">{lineTime(line)}</span>
        </li>
      ))}
    </ol>
  )
}

interface StartRowProps {
  cursor: number
  /** The strip is about it */
  picked: boolean
  /** Absent where the row only shows the point, as under the line */
  onPick?: (() => void) | undefined
  disabled?: boolean | undefined
}

/** The point before the first change, as a row of its own */
export function StartRow({ cursor, picked, onPick, disabled }: StartRowProps) {
  const here = cursor === 0
  const look = `grid w-full grid-cols-[22px_minmax(0,1fr)_auto] items-baseline gap-x-2.5 rounded-xl border px-3 py-1.5 text-left text-[0.84375rem] ${
    here
      ? 'border-focus bg-[color-mix(in_srgb,var(--focus)_10%,var(--surface))]'
      : picked
        ? 'border-dashed border-focus'
        : `border-transparent ${onPick ? 'hover:bg-surface-2 disabled:hover:bg-transparent' : ''}`
  }`
  const content = (
    <>
      <span aria-hidden className={`text-center ${here ? 'text-focus' : 'text-muted'}`}>
        {here ? '●' : '○'}
      </span>
      <span>{m.history_start()}</span>
      <span className="text-[0.78125rem] text-muted">{here ? m.history_here() : ''}</span>
    </>
  )
  return onPick ? (
    <button
      type="button"
      className={look}
      aria-current={here ? 'step' : undefined}
      data-autofocus={here ? '' : undefined}
      disabled={disabled}
      onClick={onPick}
    >
      {content}
    </button>
  ) : (
    <p className={look}>{content}</p>
  )
}
