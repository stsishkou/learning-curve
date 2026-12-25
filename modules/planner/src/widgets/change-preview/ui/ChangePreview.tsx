import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal, type Plan } from '@lc/plan-domain'
import type { UpdatePreview } from '@lc/plan-domain/protocol'
import { gainOf } from '@lc/plan-domain/rebalance'
import { Button, calendarColor, Dot, Hint } from '@lc/ui'
import { useEffect, useId, useMemo, useRef, useState } from 'react'

import { reasonText } from '../../../features/reschedule'
import {
  ChangeList,
  ChangeWeeks,
  changeGroups,
  RuleWarningList,
  weekRows,
  type ChangePrice,
  type ChangeRow,
} from '../../../shared/ui'

interface Props {
  /** The plan as it is */
  before: Plan
  /** The shown change worked out on `before` */
  preview: UpdatePreview
  /** What the form worked out about it; null for a move */
  price: ChangePrice | null
  /** The Monday of the week on screen, `YYYY-MM-DD` */
  current: string | null
  /** The uid lit on the grid and in the list */
  lit: string | null
  onLight: (uid: string | null) => void
  /** A row was chosen: the calendar turns to its new slot */
  onChooseRow: (row: ChangeRow) => void
  /** A week was chosen: the calendar turns to it */
  onChooseWeek: (week: string) => void
  /** Apply was pressed and the change is being stored */
  storing: boolean
  /** Why storing it failed */
  error: string | null
  /** The plan was written since the change was worked out on it: it can only be worked out again or dropped */
  stale?: boolean | undefined
  /** Present where the form it came from can open again as it was */
  onEdit?: (() => void) | undefined
  onDiscard: () => void
  onApply: () => void
  /** `panel`: the side column of a wide screen; `sheet`: the bottom of a phone's screen, folding its list */
  variant: 'panel' | 'sheet'
}

const dayText = (day: string) => fmtDay(parseLocal(`${day}T00:00`))
// What the grid and the weeks already say is not repeated: the deadline is said per course, the weeks and days by
// their rows and headers.
const SAID_ELSEWHERE = new Set(['nothing-to-move', 'full-weeks', 'days-off', 'day-limit', 'late'])

/**
 * Each course it moves, with its finish before and after, its moves and what is late, and whether it gains anything;
 * or the count of the moves of a change without a price. On a phone the course that moves most leads.
 */
function Price({
  before,
  price,
  moves,
  short,
}: {
  before: Plan
  price: ChangePrice | null
  moves: number
  short: boolean
}) {
  if (!price) return <p className="text-[0.8125rem] text-ink">{m.preview_moves({ count: moves })}</p>
  const moving = price.courses.filter((course) => course.moved > 0 || course.late > 0)
  const courses = short ? moving.toSorted((a, b) => b.moved - a.moved).slice(0, 1) : moving
  const [only] = price.reports
  // The form's verdict when the re-balance gains nothing: its moves are all for pace, which it says.
  const none = price.reports.length === 1 && only !== undefined && gainOf(only).kind === 'none'
  const causes = Object.values(price.causes)
  const pace = causes.includes('pace')
  const allPace = pace && causes.every((cause) => cause === 'pace')
  const nameOf = (id: string) => before.calendars.find((c) => c.id === id)
  return (
    <div className="grid gap-1.5 text-[0.8125rem]" data-price>
      <ul className="grid gap-1">
        {courses.map((course) => {
          const calendar = nameOf(course.calendar)
          const late = course.late > 0 && course.deadline !== null
          return (
            <li
              key={course.calendar}
              className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2"
              style={calendarColor(calendar?.color)}
            >
              <Dot className="size-2 -translate-y-px" />
              <span className="min-w-0">
                <b className="font-semibold text-ink">{calendar?.name ?? course.calendar}</b>{' '}
                {course.finish !== null && (
                  <span className="text-ink">
                    {course.finishBefore === null || course.finishBefore === course.finish
                      ? m.preview_finish_same({ day: dayText(course.finish) })
                      : m.preview_finish({ day: dayText(course.finish), before: dayText(course.finishBefore) })}
                  </span>
                )}
                <span className="block text-[0.78125rem] text-muted">
                  {m.reschedule_moves({ count: course.moved })}
                </span>
                {late && (
                  <span className="block text-[0.78125rem] text-today-ink" data-red="late">
                    {m.preview_late({ day: dayText(course.deadline ?? ''), count: course.late })}
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ul>
      {short && moving.length > 1 && (
        <p className="text-[0.78125rem] text-muted">{m.and_more({ count: moving.length - 1 })}</p>
      )}
      {none && <p className="text-[0.78125rem] text-ink">{m.reschedule_gain_none()}</p>}
      {!short && !none && pace && (
        <p className="text-[0.78125rem] text-muted">{allPace ? m.preview_pace_all() : m.preview_pace()}</p>
      )}
      {!short &&
        price.reasons
          .filter((reason) => !SAID_ELSEWHERE.has(reason.kind))
          .map((reason) => (
            <p key={JSON.stringify(reason)} className="text-[0.78125rem] text-muted">
              {reasonText(reason)}
            </p>
          ))}
    </div>
  )
}

/**
 * A change shown on the calendar before it is stored, beside the grid and never over it: what it costs each course,
 * the weeks it touches with their room and what binds them, and every event it moves, linked to the grid both ways.
 * On a wide screen it is a panel in the side column; on a phone a sheet at the bottom whose list folds.
 */
export function ChangePreview(props: Props) {
  const { before, preview, price, current, lit, onLight, onChooseRow, onChooseWeek, storing, error } = props
  const { onEdit, onDiscard, onApply, variant, stale = false } = props
  const ids = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const [listOpen, setListOpen] = useState(false)
  const groups = useMemo(() => changeGroups(preview.diff), [preview.diff])
  const weeks = useMemo(
    () => weekRows(before, preview.after, preview.diff, price),
    [before, preview.after, preview.diff, price],
  )
  const count = groups.reduce((sum, g) => sum + g.rows.length, 0)
  const moves = groups.reduce((sum, g) => sum + g.rows.filter((row) => row.kind === 'moved').length, 0)
  // The person asked to see it: the focus goes to it, without scrolling the calendar away. The form it came from
  // steps aside as it opens, and a closing dialog hands the focus back to its opener: the heading takes it after that.
  useEffect(() => {
    const take = () => heading.current?.focus({ preventScroll: true })
    take()
    document.addEventListener('close', take, { capture: true, once: true })
    return () => document.removeEventListener('close', take, { capture: true })
  }, [])

  const list = (level: 3 | 4) => (
    <ChangeList
      level={level}
      groups={groups}
      before={before}
      after={preview.after}
      causes={price?.causes}
      lit={lit}
      onLight={onLight}
      onChoose={(row) => {
        setListOpen(false)
        onChooseRow(row)
      }}
      current={current}
    />
  )
  const buttons = stale ? (
    <div className="flex flex-wrap gap-2 *:flex-auto max-lg:*:min-h-11">
      <Button type="button" onClick={onDiscard}>
        {m.timeline_discard()}
      </Button>
      {onEdit && (
        <Button primary type="button" onClick={onEdit}>
          {m.preview_recompute()}
        </Button>
      )}
    </div>
  ) : (
    <div className="flex flex-wrap gap-2 *:flex-auto max-lg:*:min-h-11">
      {onEdit && (
        <Button type="button" onClick={onEdit}>
          {m.preview_edit()}
        </Button>
      )}
      <Button type="button" onClick={onDiscard}>
        {m.timeline_discard()}
      </Button>
      <Button primary type="button" disabled={storing} onClick={onApply}>
        {storing ? m.preview_storing() : m.reschedule_apply()}
      </Button>
    </div>
  )
  const failed = stale ? (
    <p className="text-[0.8125rem] text-today-ink" role="alert">
      {m.preview_stale()}
    </p>
  ) : (
    error && (
      <p className="text-[0.8125rem] text-today-ink" role="alert">
        {m.proposal_failed({ reason: error })}
      </p>
    )
  )

  if (variant === 'sheet') {
    return (
      <section
        aria-labelledby={`${ids}-title`}
        data-preview="sheet"
        className="fixed inset-x-0 bottom-0 z-30 flex max-h-[60dvh] flex-col gap-2 rounded-t-2xl border-t border-line bg-surface px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-12px_32px_rgb(10_16_30/0.22)] lg:hidden print:hidden"
      >
        <h2 id={`${ids}-title`} ref={heading} tabIndex={-1} className="text-[0.875rem] font-semibold outline-none">
          {m.preview_title()} <span className="font-normal text-muted">· {m.preview_unsaved()}</span>
        </h2>
        <Price before={before} price={price} moves={moves} short />
        <ChangeWeeks weeks={weeks} current={current} onChoose={onChooseWeek} variant="stepper" />
        <button
          type="button"
          className="flex min-h-9 items-center justify-between rounded-lg px-2 text-[0.8125rem] font-medium text-ink hover:bg-surface-2"
          aria-expanded={listOpen}
          aria-controls={`${ids}-list`}
          onClick={() => setListOpen(!listOpen)}
        >
          {listOpen ? m.preview_list_hide() : m.reschedule_list({ count })}
          <span aria-hidden>{listOpen ? '▴' : '▾'}</span>
        </button>
        <div id={`${ids}-list`} hidden={!listOpen} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {listOpen && list(3)}
        </div>
        {failed}
        {buttons}
      </section>
    )
  }

  return (
    <section
      aria-labelledby={`${ids}-title`}
      data-preview="panel"
      className="flex min-h-0 min-w-0 flex-col rounded-2xl border border-focus bg-surface lg:h-full print:hidden"
    >
      {/* What it costs and which weeks it touches stay in sight above the list, and the three answers below it:
          only the list scrolls. */}
      <header className="grid gap-2 border-b border-line-soft px-4 pt-3.5 pb-3" data-preview-head>
        <div className="flex items-center gap-2">
          <h2 id={`${ids}-title`} ref={heading} tabIndex={-1} className="text-[0.9375rem] font-semibold outline-none">
            {m.preview_title()}
          </h2>
          <span className="min-w-0 flex-1 text-[0.8125rem] text-muted">· {m.preview_unsaved()}</span>
          <Hint title={m.help_preview_title()} text={m.help_preview()} />
        </div>
        <div className="max-h-48 overflow-y-auto" data-preview-price>
          <Price before={before} price={price} moves={moves} short={false} />
        </div>
        {weeks.length > 0 && <ChangeWeeks weeks={weeks} current={current} onChoose={onChooseWeek} variant="stepper" />}
      </header>
      <div
        className="lc-scroll-fade grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-2.5 py-3"
        data-preview-list
      >
        <RuleWarningList warnings={preview.warnings} />
        {weeks.length > 0 && (
          <section aria-labelledby={`${ids}-weeks`} className="grid gap-1">
            <h3 id={`${ids}-weeks`} className="px-1.5 text-[0.8125rem] font-semibold text-ink">
              {m.preview_weeks()}
            </h3>
            <ChangeWeeks weeks={weeks} current={current} onChoose={onChooseWeek} />
          </section>
        )}
        <section aria-labelledby={`${ids}-list`} className="grid gap-1">
          <h3 id={`${ids}-list`} className="px-1.5 text-[0.8125rem] font-semibold text-ink">
            {m.reschedule_list({ count })}
          </h3>
          {list(4)}
        </section>
      </div>
      <footer className="grid gap-2 border-t border-line-soft px-3 py-3">
        {failed}
        {buttons}
      </footer>
    </section>
  )
}
