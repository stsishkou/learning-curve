import { fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { deadlineOf, diffPlans, parseLocal, type Plan } from '@lc/plan-domain'
import { Button } from '@lc/ui'
import { useId, useMemo, type ReactNode } from 'react'

import { priceOfAround, type ChangePrice } from '../change-preview/price'
import { moveCauseText } from '../move-cause'
import { PlanDiffList } from '../PlanDiffList'
import type { DayOffAskState, DayOffChoice } from './use-ask'

const CHOICE = 'flex cursor-pointer items-center gap-2 text-[13.5px] text-ink has-disabled:cursor-default'
const HINT = 'pl-[1.6rem] text-[12.5px] text-muted'
const LABELS = {
  added: (count: number) => m.ai_added({ count }),
  removed: (count: number) => m.ai_removed({ count }),
  changed: (count: number) => m.reschedule_list({ count }),
}

const dayText = (day: string) => fmtShort(parseLocal(`${day.slice(0, 10)}T00:00`))
const lastEnd = (ends: string[]) => ends.reduce((max, end) => (end > max ? end : max), '')

interface Props {
  ask: DayOffAskState
  /** The plan as it is, and with the change the form makes */
  plan: Plan
  after: Plan
  /**
   * Present where the calendar can show the change with what the choice moves before it is stored: called with the
   * price of a re-balance, or null for a slide
   */
  onShow?: ((price: ChangePrice | null) => void) | undefined
}

/** What the chosen answer moves can be shown: a re-balance once it is worked out, or a slide that moves something. */
export function showable(ask: DayOffAskState): boolean {
  if (ask.choice === 'rebalance') return ask.rebalance?.kind === 'ready' && ask.rebalance.moves.length > 0
  return ask.choice === 'slide' && ask.slide.length > 0
}

/**
 * What to do with the open sessions new days set apart land on: re-balance their courses from that day, with what it
 * costs; slide them past the days; or leave them. Nothing when the days land on none.
 */
export function DayOffAsk({ ask, plan, after, onShow }: Props) {
  const ids = useId()
  const { under, slide, rebalance: state, choice } = ask
  const nameOf = (calendar: string) => plan.calendars.find((c) => c.id === calendar)?.name ?? calendar
  const moved = new Map(slide.map((move) => [move.uid, move.end]))
  const slideEnds = {
    before: lastEnd(plan.events.filter((e) => moved.has(e.uid)).map((e) => e.end)),
    after: lastEnd(slide.map((move) => move.end)),
  }
  // A course the slide carries onto its deadline day or past it, as a re-balance counts it.
  const slideLate = plan.calendars.filter((c) => {
    const deadline = deadlineOf(plan, c.id)
    return (
      deadline !== null &&
      plan.events.some((e) => e.calendar === c.id && (moved.get(e.uid) ?? '').slice(0, 10) >= deadline)
    )
  })
  const ready = state?.kind === 'ready' ? state : null
  const list = useMemo(() => {
    if (!ready?.moves.length) return null
    const by = new Map(ready.moves.map((move) => [move.uid, move]))
    const shown = {
      ...after,
      events: after.events.map((e) => {
        const move = by.get(e.uid)
        return move ? { ...e, start: move.start, end: move.end } : e
      }),
    }
    const notes = Object.fromEntries(Object.entries(ready.causes).map(([uid, cause]) => [uid, moveCauseText(cause)]))
    return { diff: diffPlans(after, shown), shown, notes }
  }, [ready, after])
  if (!under.length) return null

  // The hint is the choice's description; what opens under it (the list of moves) is not read with it.
  const option = (value: DayOffChoice, label: string, hint: ReactNode, disabled = false, more: ReactNode = null) => (
    <div>
      <label className={CHOICE}>
        <input
          type="radio"
          name={`${ids}-sessions`}
          checked={choice === value}
          disabled={disabled}
          aria-describedby={`${ids}-${value}-hint`}
          onChange={() => ask.choose(value)}
        />
        {label}
      </label>
      <div id={`${ids}-${value}-hint`} className="grid gap-0.5">
        {hint}
      </div>
      {more}
    </div>
  )

  const rebalanceHint = state && (
    <>
      <p className={HINT}>{m.day_off_ask_rebalance_hint({ day: dayText(ask.from) })}</p>
      <div className="grid gap-0.5" aria-live="polite">
        {state.kind === 'working' && (
          <p className={HINT}>
            {m.day_off_ask_working({ name: nameOf(state.calendar), index: state.index + 1, count: state.count })}
          </p>
        )}
        {state.kind === 'no-room' && (
          <p className={`${HINT} text-today-ink`}>{m.day_off_ask_no_room({ count: state.unplaced })}</p>
        )}
        {state.kind === 'error' && (
          <p className={`${HINT} text-today-ink`}>{m.day_off_ask_failed({ reason: state.reason })}</p>
        )}
        {ready && (
          <>
            <p className={HINT}>
              {m.day_off_ask_moves({ count: ready.moves.length })}{' '}
              {ready.courses
                .filter((course) => course.finish !== null)
                .map((course) =>
                  course.finish === course.finishBefore || course.finishBefore === null
                    ? m.day_off_ask_finish_same({ name: nameOf(course.calendar), after: dayText(course.finish ?? '') })
                    : m.day_off_ask_finish({
                        name: nameOf(course.calendar),
                        after: dayText(course.finish ?? ''),
                        before: dayText(course.finishBefore),
                      }),
                )
                .join(' ')}
            </p>
            {ready.courses
              .filter((course) => course.late > 0 && course.deadline !== null)
              .map((course) => (
                <p key={course.calendar} className={`${HINT} text-today-ink`} data-late>
                  {m.day_off_ask_late({
                    name: nameOf(course.calendar),
                    day: dayText(course.deadline ?? ''),
                    count: course.late,
                  })}
                </p>
              ))}
          </>
        )}
      </div>
    </>
  )
  const moves = list && (
    <details className="mt-1 min-w-0 pl-[1.6rem]">
      <summary className="cursor-pointer text-[12.5px] text-muted hover:text-ink">{m.day_off_ask_what_moves()}</summary>
      <div className="mt-1.5">
        <PlanDiffList diff={list.diff} after={list.shown} before={after} labels={LABELS} notes={list.notes} />
      </div>
    </details>
  )

  return (
    <fieldset
      className="grid min-w-0 gap-2 rounded-lg border border-line bg-surface-2 px-3 py-2.5"
      aria-labelledby={`${ids}-count`}
    >
      <p id={`${ids}-count`} className="text-[13px] font-medium text-ink" role="status">
        {m.days_off_sessions({ count: under.length })}
      </p>
      {state &&
        option(
          'rebalance',
          m.day_off_ask_rebalance(),
          rebalanceHint,
          state.kind === 'no-room' || state.kind === 'error',
          moves,
        )}
      {slide.length > 0 &&
        option(
          'slide',
          m.days_off_slide(),
          <>
            <p className={HINT}>
              {m.days_off_slide_hint({
                count: slide.length,
                before: dayText(slideEnds.before),
                after: dayText(slideEnds.after),
              })}
            </p>
            {slideLate.length > 0 && (
              <p className={`${HINT} text-today-ink`} data-late>
                {m.days_off_slide_late({ name: slideLate.map((c) => c.name).join(', ') })}
              </p>
            )}
          </>,
        )}
      {option('leave', m.days_off_leave(), <p className={HINT}>{m.days_off_leave_hint()}</p>)}
      {onShow && showable(ask) && (
        <div className="pl-[1.6rem]">
          <Button
            type="button"
            onClick={() => onShow(ask.choice === 'rebalance' && ready ? priceOfAround(ready) : null)}
          >
            {m.reschedule_show()}
          </Button>
        </div>
      )}
    </fieldset>
  )
}
