import { m } from '@lc/i18n/messages'
import { isSession, queueOrder, type Plan, type PlanChange } from '@lc/plan-domain'
import { calendarColor, Dot } from '@lc/ui'
import { useEffect, useId, useRef, useState } from 'react'

interface Props {
  plan: Plan
  /** Stores one change: true once stored; the dialog shows why when it cannot */
  onChange: (change: PlanChange) => Promise<boolean>
  /** The title takes the focus when the dialog opens, which scrolls the queue into view: opened from Reschedule */
  focusTitle?: boolean | undefined
}

const ARROW =
  'grid size-11 place-items-center rounded-lg md:size-8 border border-line bg-surface text-[0.8125rem] hover:bg-surface-2 aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-surface'

/** A screen reader speaks over a focus that comes back after a move; the position waits for it. */
const SAY_AFTER_MS = 500

/**
 * The queue order of the courses with open sessions, apart from the list above it (SC-queue-shown): which goes first
 * where courses share the time. ↑ and ↓ move a course one place and store it as one step; a course with nothing open
 * keeps its place in the stored order, unseen. An end's button stays focusable, only inert, so focus stays on the
 * button pressed as its row moves.
 */
export function CourseQueue({ plan, onChange, focusTitle = false }: Props) {
  const label = useId()
  const [said, setSaid] = useState('')
  const saving = useRef(false)
  const saying = useRef<ReturnType<typeof setTimeout>>(undefined)
  const list = useRef<HTMLOListElement>(null)
  const refocus = useRef<string | null>(null)
  useEffect(() => () => clearTimeout(saying.current), [])

  const queue = queueOrder(plan)
  const open = new Set(plan.events.filter((e) => isSession(e) && !e.done).map((e) => e.calendar))
  const shown = queue.filter((c) => open.has(c.id))

  // React puts a moved row back in the list, which can take the focus from the button pressed: give it back.
  const order = shown.map((c) => c.id).join()
  useEffect(() => {
    const pressed = refocus.current
    if (pressed === null) return
    refocus.current = null
    const button = list.current?.querySelector<HTMLElement>(`[data-move="${CSS.escape(pressed)}"]`)
    if (button && document.activeElement !== button) button.focus()
  }, [order])

  if (shown.length < 2) return null

  async function move(at: number, step: -1 | 1) {
    const course = shown[at]
    const other = shown[at + step]
    if (!course || !other || saving.current) return
    // The two swap their places in the whole order, so a course with nothing open stays where it was.
    const ids = queue.map((c) => (c.id === course.id ? other.id : c.id === other.id ? course.id : c.id))
    saving.current = true
    try {
      refocus.current = `${course.id} ${step}`
      if (!(await onChange({ type: 'queue.order', ids }))) {
        refocus.current = null
        return
      }
      setSaid('')
      clearTimeout(saying.current)
      saying.current = setTimeout(
        () => setSaid(m.queue_moved({ name: course.name, position: at + step + 1, count: shown.length })),
        SAY_AFTER_MS,
      )
    } finally {
      saving.current = false
    }
  }

  return (
    <section className="mt-5 grid gap-1.5" aria-labelledby={`${label}-title`} data-queue>
      <h3
        id={`${label}-title`}
        className="text-[0.8125rem] font-semibold text-muted"
        tabIndex={focusTitle ? -1 : undefined}
        data-autofocus={focusTitle ? '' : undefined}
      >
        {m.queue_title()}
      </h3>
      <p id={`${label}-hint`} className="text-[0.78125rem] text-muted">
        {m.queue_hint()}
      </p>
      <ol ref={list} className="grid gap-1.5" aria-describedby={`${label}-hint`}>
        {shown.map((course, i) => {
          const first = i === 0
          const last = i === shown.length - 1
          return (
            <li
              key={course.id}
              data-id={course.id}
              className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 rounded-xl border border-line-soft px-3 py-1.5 ${course.hidden ? 'text-muted' : 'text-ink'}`}
              style={calendarColor(course.color)}
            >
              {/* The number and the dot stand on the name's first line, however many lines it takes. */}
              <span className="flex min-w-0 items-baseline gap-2 text-[0.84375rem]">
                <span className="flex-none text-[0.8125rem] text-muted tabular-nums">{i + 1}.</span>
                <Dot className="size-2.5 flex-none -translate-y-px" />
                <span className="min-w-0 break-words">
                  {course.name}
                  {course.hidden && (
                    <>
                      {' '}
                      <em className="ml-1 text-[0.78125rem] whitespace-nowrap not-italic">{m.calendar_hidden()}</em>
                    </>
                  )}
                </span>
              </span>
              <span className="flex gap-1">
                <button
                  type="button"
                  className={ARROW}
                  aria-label={m.queue_up({ name: course.name })}
                  aria-disabled={first || undefined}
                  data-move={`${course.id} -1`}
                  onClick={() => void move(i, -1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className={ARROW}
                  aria-label={m.queue_down({ name: course.name })}
                  aria-disabled={last || undefined}
                  data-move={`${course.id} 1`}
                  onClick={() => void move(i, 1)}
                >
                  ↓
                </button>
              </span>
            </li>
          )
        })}
      </ol>
      <p className="sr-only" role="status">
        {said}
      </p>
    </section>
  )
}
