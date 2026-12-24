import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal, type BusyBlock, type Plan } from '@lc/plan-domain'
import { courseCushion, CUSHION_MOST, type Cushion } from '@lc/plan-domain/insights'
import { calendarColor, Dot } from '@lc/ui'
import { useMemo } from 'react'

interface Props {
  plan: Plan
  /** Minsk wall-clock ms */
  now: number
  /** The person's own busy time up to the last deadline */
  busy: BusyBlock[]
  /** Present where the plan can be changed: opens Reschedule for the course */
  onReschedule?: ((calendar: string) => void) | undefined
}

function verdict({ days, places, overBudget }: Cushion): string {
  if (days < 0) return m.cushion_late({ count: -days })
  if (places >= CUSHION_MOST) return m.cushion_many({ count: CUSHION_MOST })
  if (places > 0) return m.cushion_places({ count: places })
  return overBudget ? m.cushion_over_budget() : m.cushion_none()
}

const day = (ymd: string) => fmtDay(parseLocal(`${ymd}T00:00`))

/** How many sessions each course with a deadline can still lose: the tightest first. */
export function CushionCard({ plan, now, busy, onReschedule }: Props) {
  const rows = useMemo(
    () =>
      plan.calendars
        .flatMap((c) => {
          const cushion = c.hidden ? null : courseCushion(plan, now, c.id, busy)
          return cushion ? [{ course: c, cushion }] : []
        })
        .toSorted((a, b) => a.cushion.places - b.cushion.places || a.cushion.days - b.cushion.days),
    [plan, now, busy],
  )
  return (
    <section className="min-w-0 rounded-2xl border border-line bg-surface p-4 md:p-5" aria-labelledby="cushion-title">
      <h3 id="cushion-title" className="text-[0.8125rem] font-semibold text-muted">
        {m.cushion_title()}
      </h3>
      <p className="mt-1.5 text-[0.78125rem] text-muted">{rows.length ? m.cushion_hint() : m.cushion_empty()}</p>
      <ul className="mt-2.5 grid gap-3">
        {rows.map(({ course, cushion }) => {
          const tight = cushion.places === 0 || cushion.days < 0
          return (
            <li key={course.id} className="grid gap-0.5 text-[0.84375rem]" style={calendarColor(course.color)}>
              <b className="flex min-w-0 items-baseline gap-2 font-semibold">
                <Dot className="size-2.5 flex-none -translate-y-px" />
                <span className="min-w-0">{course.name}</span>
              </b>
              <p className={`pl-[18px] ${tight ? 'text-today-ink' : ''}`} data-red={tight ? 'late' : undefined}>
                {verdict(cushion)}
              </p>
              <p className="flex flex-wrap gap-x-3 pl-[18px] text-[0.78125rem] text-muted tabular-nums">
                {(cushion.exam ? m.cushion_dates_exam : m.cushion_dates)({
                  finish: day(cushion.finish),
                  deadline: day(cushion.deadline),
                })}
                {onReschedule && cushion.places < 2 && (
                  <button
                    type="button"
                    className="hit font-semibold text-focus hover:underline"
                    aria-label={m.cushion_reschedule({ name: course.name })}
                    onClick={() => onReschedule(course.id)}
                  >
                    {m.reschedule()}
                  </button>
                )}
              </p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
