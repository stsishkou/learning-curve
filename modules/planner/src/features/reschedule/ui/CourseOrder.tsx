import { fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal, type Plan } from '@lc/plan-domain'
import { calendarColor, Dot, FIELD, INPUT } from '@lc/ui'
import { useId } from 'react'

import { DateField } from '../../../shared/ui'
import { finishOf } from '../model/courses'

interface Props {
  plan: Plan
  /** The courses in order of priority */
  order: readonly string[]
  /** The deadline shown for each course, '' for none */
  deadlineOf: (calendar: string) => string
  from: string
  /** The rhythms a course without a deadline may take instead of its finish of now */
  rhythms: readonly { key: string; perDay: number; label: () => string }[]
  /** The rhythm picked for a course, sessions a study day; undefined while it aims at its finish of now */
  paceOf: (calendar: string) => number | undefined
  onMove: (calendar: string, step: -1 | 1) => void
  onDeadline: (calendar: string, value: string) => void
  onPace: (calendar: string, perDay: number | undefined) => void
  /** What the order follows until the person moves a row: the deadlines, then the course priority, or that alone; null once moved */
  follows: 'deadlines' | 'queue' | null
  /** Present where the page can open Calendars at the course priority: the hint's words for it become a link */
  onOpenQueue?: (() => void) | undefined
}

const KEEP = 'keep'
// Where the link goes into the hint: a character no translation holds, so the split finds only it.
const QUEUE_MARK = '\u2063'

const ARROW =
  'grid size-11 place-items-center rounded-lg md:size-8 border border-line bg-surface text-[0.8125rem] hover:bg-surface-2 aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-surface'

/**
 * The courses of a re-balance of several in order of priority, each with its deadline and, without one, its rhythm:
 * as now, up to its finish of now, or one picked. Buttons move a course up and down. An end's button stays focusable,
 * only inert, so focus stays on the button pressed as its row moves.
 */
export function CourseOrder({
  plan,
  order,
  deadlineOf,
  from,
  rhythms,
  paceOf,
  onMove,
  onDeadline,
  onPace,
  follows,
  onOpenQueue,
}: Props) {
  const ids = useId()
  const sentence =
    follows === null
      ? m.reschedule_order_arranged
      : follows === 'deadlines'
        ? m.reschedule_order_by_deadline
        : m.reschedule_order_by_queue
  const [before = '', after = ''] = sentence({ queue: QUEUE_MARK }).split(QUEUE_MARK)
  return (
    <section className="grid gap-1.5" aria-labelledby={`${ids}-title`}>
      <h3 id={`${ids}-title`} className="text-[0.84375rem] font-medium">
        {m.reschedule_order()}
      </h3>
      <p id={`${ids}-hint`} className="text-[0.78125rem] text-muted">
        {before}
        {onOpenQueue ? (
          <button
            type="button"
            className="font-medium text-focus underline underline-offset-2 hover:no-underline"
            onClick={onOpenQueue}
          >
            {m.reschedule_order_queue()}
          </button>
        ) : (
          m.reschedule_order_queue()
        )}
        {after} {m.reschedule_order_hint()}
      </p>
      <ol className="grid gap-1.5">
        {order.map((calendar, i) => {
          const course = plan.calendars.find((c) => c.id === calendar)
          const name = course?.name ?? calendar
          const deadline = deadlineOf(calendar)
          const finish = deadline > from ? '' : finishOf(plan, calendar, from)
          const pace = paceOf(calendar)
          const first = i === 0
          const last = i === order.length - 1
          return (
            <li
              key={calendar}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1.5 rounded-xl border border-line-soft px-3 py-2"
              style={calendarColor(course?.color ?? 'var(--focus)')}
            >
              {/* The number and the dot stand on the name's first line, however many lines it takes. */}
              <span className="flex min-w-0 items-baseline gap-2 text-[0.84375rem] text-ink">
                <span className="flex-none text-[0.8125rem] text-muted tabular-nums">{i + 1}.</span>
                <Dot className="size-2.5 flex-none -translate-y-px" />
                <span className="min-w-0 break-words">{name}</span>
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
              <div className="col-span-2 flex flex-wrap items-end gap-x-3 gap-y-2">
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
                {finish && (
                  <label className={FIELD}>
                    {m.reschedule_rhythm()}
                    <select
                      className={`${INPUT} h-8 w-auto py-0 text-[0.8125rem]`}
                      aria-label={m.reschedule_course_rhythm({ name })}
                      value={rhythms.find((r) => r.perDay === pace)?.key ?? KEEP}
                      onChange={(e) => onPace(calendar, rhythms.find((r) => r.key === e.target.value)?.perDay)}
                    >
                      <option value={KEEP}>
                        {m.reschedule_course_keep({ day: fmtShort(parseLocal(`${finish}T00:00`)) })}
                      </option>
                      {rhythms.map((r) => (
                        <option key={r.key} value={r.key}>
                          {r.label()}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
