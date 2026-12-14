import { m } from '@lc/i18n/messages'
import type { Plan } from '@lc/plan-domain'
import { currentRhythm } from '@lc/plan-domain/rebalance'
import { calendarColor, Dot, FIELD } from '@lc/ui'
import { useId } from 'react'

import { DateField } from '../../../shared/ui'
import { paceOf } from '../model/courses'

interface Props {
  plan: Plan
  /** The courses in order of priority */
  order: readonly string[]
  /** The deadline shown for each course, '' for none */
  deadlineOf: (calendar: string) => string
  from: string
  /** The words for a rhythm, sessions a study day */
  rhythmLabel: (perDay: number) => string
  onMove: (calendar: string, step: -1 | 1) => void
  onDeadline: (calendar: string, value: string) => void
}

const ARROW =
  'grid size-11 place-items-center rounded-lg md:size-8 border border-line bg-surface text-[13px] hover:bg-surface-2 aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-surface'

/**
 * The courses of a re-balance of several in order of priority, each with its deadline, or the pace it keeps without
 * one, and buttons that move it up and down. An end's button stays focusable, only inert, so focus stays on the button
 * pressed as its row moves.
 */
export function CourseOrder({ plan, order, deadlineOf, from, rhythmLabel, onMove, onDeadline }: Props) {
  const ids = useId()
  return (
    <section className="grid gap-1.5" aria-labelledby={`${ids}-title`}>
      <h3 id={`${ids}-title`} className="text-[13.5px] font-medium">
        {m.reschedule_order()}
      </h3>
      <p id={`${ids}-hint`} className="text-[12.5px] text-muted">
        {m.reschedule_order_hint()}
      </p>
      <ol className="grid gap-1.5">
        {order.map((calendar, i) => {
          const course = plan.calendars.find((c) => c.id === calendar)
          const name = course?.name ?? calendar
          const deadline = deadlineOf(calendar)
          const paced = !(deadline > from) && currentRhythm(plan, calendar, from) !== null
          const first = i === 0
          const last = i === order.length - 1
          return (
            <li
              key={calendar}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1.5 rounded-xl border border-line-soft px-3 py-2"
              style={calendarColor(course?.color ?? 'var(--focus)')}
            >
              <span className="text-[13px] text-muted tabular-nums">{i + 1}.</span>
              <span className="flex min-w-0 items-center gap-2 text-[13.5px] text-ink">
                <Dot className="size-2.5" />
                <span className="truncate">{name}</span>
              </span>
              {/* The controls stand in the order Tab takes them, on every width: the arrows, then the line below. */}
              <span className="flex gap-1">
                <button
                  type="button"
                  className={ARROW}
                  aria-label={m.reschedule_order_up({ name })}
                  aria-disabled={first || undefined}
                  onClick={() => !first && onMove(calendar, -1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className={ARROW}
                  aria-label={m.reschedule_order_down({ name })}
                  aria-disabled={last || undefined}
                  onClick={() => !last && onMove(calendar, 1)}
                >
                  ↓
                </button>
              </span>
              <div className="col-span-3 grid gap-1">
                <DateField
                  className={`${FIELD} justify-items-start`}
                  label={m.reschedule_deadline()}
                  aria-label={m.reschedule_course_deadline({ name })}
                  aria-describedby={`${ids}-hint`}
                  compact
                  value={deadline}
                  min={from}
                  onChange={(next) => onDeadline(calendar, next)}
                />
                {paced && (
                  <span className="text-[12.5px] text-muted">
                    {m.reschedule_course_pace({ rhythm: rhythmLabel(paceOf(plan, calendar, from)) })}
                  </span>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
