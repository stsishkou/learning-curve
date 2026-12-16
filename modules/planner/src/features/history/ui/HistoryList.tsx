import { fmtDay, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, hm, isKept, mondayOf, type HistoryStep, type HistoryView, type TidyRecipe } from '@lc/plan-domain'
import { ChevronDown, ChevronRight } from '@lc/ui'
import { useState } from 'react'

import { changesIn, digestText } from '../model/digest'
import { reviewNote, stepTime, weeksOf, type HistoryWeek } from '../model/weeks'
import { HistoryStepRow } from './HistoryStepRow'

interface Props {
  history: HistoryView
  /** Minsk wall-clock ms: which week is the current one; null before the clock is known */
  now: number | null
  /** The point the strip is about, when it is not the current one */
  picked: number | null
  /** In Tidy: step index → the recipe that takes it. Every week is open and nothing can be picked or named. */
  going?: ReadonlyMap<number, TidyRecipe> | undefined
  onPick: (to: number) => void
  onName: (index: number, name: string) => Promise<void>
}

/**
 * The steps by week, newest first: the current week open with its days as headings, the others closed into one line
 * that says what they did and the sentence of their review. A closed week still shows its kept points.
 */
export function HistoryList({ history, now, picked, going, onPick, onName }: Props) {
  const { steps, cursor, loops } = history
  const [toggled, setToggled] = useState<ReadonlyMap<number, boolean>>(new Map())
  const weeks = weeksOf(steps)
  const current = steps[cursor - 1]
  const openAtFirst = new Set(
    [now === null ? weeks[0]?.monday : mondayOf(now), current && mondayOf(stepTime(current))].filter(
      (monday) => monday !== undefined,
    ),
  )
  const tidying = going !== undefined
  const isOpen = (week: HistoryWeek) => tidying || (toggled.get(week.monday) ?? openAtFirst.has(week.monday))

  const row = (i: number, time: string) => {
    const step = steps[i]
    if (!step) return null
    const to = i + 1
    return (
      <HistoryStepRow
        key={i}
        step={step}
        index={i}
        state={to === cursor ? 'now' : to > cursor ? 'undone' : undefined}
        picked={picked === to}
        time={time}
        detour={loops.some(([first]) => first === i)}
        bracketed={loops.some(([first, last]) => i >= first && i <= last)}
        tidying={tidying}
        going={going?.get(i)}
        // Not the newest step, which comes first: after an undo, a stray Enter on it would redo.
        focusOnOpen={to === cursor}
        onPick={tidying ? undefined : () => onPick(to)}
        onName={tidying ? undefined : (name) => onName(i, name)}
      />
    )
  }

  if (steps.length === 0) return <p className="mt-3 mb-2 text-center text-[14px] text-muted">{m.history_empty()}</p>

  return (
    <div className="grid gap-2">
      {weeks.map((week) => {
        const open = isOpen(week)
        const mine = week.steps.flatMap((i) => steps[i] ?? [])
        return (
          <section key={week.monday} className="rounded-xl border border-line" data-week={week.monday}>
            <h3>
              <button
                type="button"
                className="grid w-full grid-cols-[22px_minmax(0,1fr)_auto] items-baseline gap-x-2.5 rounded-xl px-3 py-2 text-left hover:bg-surface-2 disabled:hover:bg-transparent"
                aria-expanded={open}
                disabled={tidying}
                onClick={() => setToggled(new Map(toggled).set(week.monday, !open))}
              >
                <span aria-hidden className="grid place-items-center self-center text-muted">
                  {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                </span>
                <span className="min-w-0 text-[14px] font-semibold">
                  {now !== null && week.monday === mondayOf(now)
                    ? m.history_this_week()
                    : m.history_week_dates({ from: fmtShort(week.monday), to: fmtShort(week.monday + 6 * DAY) })}
                </span>
                <span className="text-[12.5px] font-normal text-muted tabular-nums">
                  {m.history_changes({ count: changesIn(mine) })}
                </span>
              </button>
            </h3>
            {!open && <WeekLine applied={steps.slice(0, cursor)} week={week} mine={mine} />}
            {open ? (
              week.days.map((day) => (
                <div key={day.day} className="px-1 pb-1">
                  <h4 className="px-3 pt-1.5 text-[12px] font-medium tracking-wide text-muted uppercase">
                    {fmtDay(day.day)}
                  </h4>
                  <ol className="grid grid-cols-[minmax(0,1fr)]">
                    {day.steps.map((i) => {
                      const step = steps[i]
                      return step ? row(i, hm(stepTime(step))) : null
                    })}
                  </ol>
                </div>
              ))
            ) : (
              <ol className="grid grid-cols-[minmax(0,1fr)] px-1 pb-1 empty:hidden">
                {week.steps.flatMap((i) => {
                  const step = steps[i]
                  return step && (isKept(step) || i + 1 === cursor) ? [row(i, fmtDay(stepTime(step)))] : []
                })}
              </ol>
            )}
          </section>
        )
      })}
      <ol className="grid grid-cols-[minmax(0,1fr)]">
        <li>
          <button
            type="button"
            className={`grid w-full grid-cols-[22px_minmax(0,1fr)_auto] items-baseline gap-x-2.5 rounded-xl border px-3 py-1.5 text-left text-[13.5px] disabled:hover:bg-transparent ${
              cursor === 0
                ? 'border-focus bg-[color-mix(in_srgb,var(--focus)_10%,var(--surface))]'
                : picked === 0
                  ? 'border-dashed border-focus'
                  : 'border-transparent hover:bg-surface-2'
            }`}
            aria-current={cursor === 0 ? 'step' : undefined}
            data-autofocus={cursor === 0 ? '' : undefined}
            disabled={tidying}
            onClick={() => onPick(0)}
          >
            <span aria-hidden className={`text-center ${cursor === 0 ? 'text-focus' : 'text-muted'}`}>
              {cursor === 0 ? '●' : '○'}
            </span>
            <span>{m.history_start()}</span>
            <span className="text-[12.5px] text-muted">{cursor === 0 ? m.history_here() : ''}</span>
          </button>
        </li>
      </ol>
    </div>
  )
}

interface WeekLineProps {
  /** The steps the plan holds now: an undone review no longer speaks for its week */
  applied: readonly HistoryStep[]
  week: HistoryWeek
  mine: HistoryStep[]
}

/** A closed week in one line: what its steps did, and the sentence its review kept */
function WeekLine({ applied, week, mine }: WeekLineProps) {
  const note = reviewNote(applied, week.monday)
  return (
    <div className="-mt-1 grid gap-0.5 pr-3 pb-2 pl-[46px] text-[13px]">
      <p className="text-muted">{digestText(mine)}</p>
      {note && <p className="italic">{m.history_week_note({ note })}</p>}
    </div>
  )
}
