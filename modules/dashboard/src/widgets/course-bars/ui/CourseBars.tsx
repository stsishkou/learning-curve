import { fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  countsTwice,
  courseProgress,
  groupByLabel,
  missedByCalendar,
  parseLocal,
  type CourseProgress,
  type Plan,
} from '@lc/plan-domain'
import { calendarColor, Dot, Tag } from '@lc/ui'

import { useCardView, useQuiet } from '../../../shared/lib'
import { Card, CARD_ID, HOVER_FILL } from '../../../shared/ui'

interface Props {
  plan: Plan
  /** Minsk wall-clock ms; null before the clock is known, and no session counts as missed */
  now: number | null
  /** Lists the courses under their labels, each label with its total */
  byLabel?: boolean | undefined
}

const NONE = new Map<string, { missed: number; skipped: number }>()

/** One row per course: how many of its hours are done and when its last session is; by label, a total per label. */
export function CourseBars({ plan, now, byLabel = false }: Props) {
  const courses = courseProgress(plan)
  const missed = now === null ? NONE : missedByCalendar(plan, now)
  const groups = groupByLabel(courses, (c) => c.calendar)
  const grouped = byLabel && groups.some((group) => group.label !== null)
  return (
    <Card
      id={CARD_ID.courses}
      name="courses"
      title={m.dash_courses()}
      hint={grouped && countsTwice(groups) ? m.dash_counts_twice() : undefined}
    >
      {grouped ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
          {groups.map((group) => {
            const hours = group.items.reduce((sum, c) => sum + c.hours, 0)
            const done = group.items.reduce((sum, c) => sum + c.doneHours, 0)
            const name = group.label ?? m.label_none()
            return (
              <section key={group.label ?? ''} aria-label={name}>
                <div className="flex items-baseline gap-2 text-[0.84375rem]">
                  <Tag size={13} aria-hidden className="flex-none translate-y-0.5 text-muted" />
                  <h4 className="min-w-0 flex-1 truncate font-semibold">{name}</h4>
                  <span className="flex-none text-[0.78125rem] text-muted tabular-nums">
                    {fmtHours(done)} / {fmtHours(hours)} · {Math.round((hours ? done / hours : 0) * 100)}%
                  </span>
                </div>
                <ul className="mt-2.5 grid grid-cols-[minmax(0,1fr)] gap-0 border-l-2 border-line-soft pl-3">
                  {group.items.map((c) => (
                    <CourseRow key={c.calendar.id} course={c} missed={missed.get(c.calendar.id)} />
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      ) : (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-0.5">
          {courses.map((c) => (
            <CourseRow key={c.calendar.id} course={c} missed={missed.get(c.calendar.id)} />
          ))}
        </ul>
      )}
    </Card>
  )
}

function CourseRow({
  course: c,
  missed,
}: {
  course: CourseProgress
  missed: { missed: number; skipped: number } | undefined
}) {
  const quiet = useQuiet()
  const { large } = useCardView()
  const share = c.hours ? c.doneHours / c.hours : 0
  return (
    <li
      className={`group -mx-2 rounded-lg px-2 ${large ? 'py-3' : 'py-1.5'} transition-colors duration-100 ${HOVER_FILL}`}
      style={calendarColor(c.calendar.color)}
    >
      <div className="flex items-baseline gap-2 text-[0.84375rem]">
        <Dot className="size-2.5 flex-none -translate-y-px" />
        <span className="min-w-0 flex-1 truncate font-medium">{c.calendar.name}</span>
        <span className="flex-none text-[0.78125rem] text-muted tabular-nums">
          {fmtHours(c.doneHours)} / {fmtHours(c.hours)} · {Math.round(share * 100)}%
        </span>
      </div>
      <div
        className={`mt-1.5 overflow-hidden rounded-full bg-surface-2 transition-colors duration-100 group-hover:bg-line ${large ? 'h-5' : 'h-2'}`}
        role="progressbar"
        aria-label={c.calendar.name}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(share * 100)}
      >
        <div className="h-full rounded-full bg-cal" style={{ width: `${share * 100}%` }} />
      </div>
      <div className="mt-1 flex justify-between text-[0.75rem] text-muted tabular-nums">
        <span>
          {m.dash_sessions_done({ done: c.doneSessions, total: c.sessions })}
          {missed && missed.missed > 0 && (
            <span className={quiet ? undefined : 'text-today-ink'}>
              {' · '}
              {m.dash_course_missed({ count: missed.missed })}
              {missed.skipped > 0 && `, ${m.review_skipped({ count: missed.skipped })}`}
            </span>
          )}
        </span>
        <span>{m.dash_finish({ date: fmtDay(parseLocal(`${c.finish}T00:00`)) })}</span>
      </div>
    </li>
  )
}
