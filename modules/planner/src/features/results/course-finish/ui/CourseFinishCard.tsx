import { fmtFactor, fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, parseLocal, type Plan } from '@lc/plan-domain'
import type { CourseFinish } from '@lc/plan-domain/insights'
import { calendarColor, Check, Hint, X } from '@lc/ui'
import { useEffect, useRef, type CSSProperties } from 'react'

declare module 'react' {
  interface CSSProperties {
    '--dx'?: string | undefined
    '--dy'?: string | undefined
  }
}

interface Props {
  plan: Plan
  finish: CourseFinish
  /** The course was finished a moment ago on this page: the burst plays */
  burst: boolean
  onClose: () => void
  /** The phone's home: a thumb's text and button size */
  home?: boolean | undefined
}

const SPARKS = 12
/** How far a spark flies from the check, px */
const REACH = 30

/** Each spark's end offset, evenly round the check and a little uneven in reach, so the burst does not look stamped */
const sparks: { angle: number; style: CSSProperties }[] = Array.from({ length: SPARKS }, (_, i) => {
  const angle = (i / SPARKS) * 2 * Math.PI
  const reach = REACH * (i % 2 === 0 ? 1 : 0.7)
  const style = {
    '--dx': `${(Math.cos(angle) * reach).toFixed(1)}px`,
    '--dy': `${(Math.sin(angle) * reach).toFixed(1)}px`,
  }
  return { angle, style }
})

/** The calendar weeks a course took, counting its first and last day */
const weeksBetween = (first: number, last: number) => Math.max(1, Math.ceil((last - first + DAY) / (7 * DAY)))

/** How the last day stands to the target's own day, by the calendar (REW-finish-target) */
function targetLine({ target, toTarget }: CourseFinish): string | null {
  if (!target || toTarget === null) return null
  const date = fmtShort(parseLocal(`${target.day}T00:00`))
  const days = m.finish_days({ count: Math.abs(toTarget) })
  if (target.kind === 'deadline') {
    if (toTarget === 0) return m.finish_deadline_on({ date })
    if (toTarget === 1) return m.finish_deadline_day_before({ date })
    if (toTarget === -1) return m.finish_deadline_day_after({ date })
    return toTarget > 0 ? m.finish_deadline_early({ days, date }) : m.finish_deadline_late({ days, date })
  }
  if (toTarget === 0) return m.finish_planned_on({ date })
  return toTarget > 0 ? m.finish_planned_early({ days, date }) : m.finish_planned_late({ days, date })
}

/**
 * The card of a finished course (REW-finish-card, REW-finish-burst): its name, its days, its sessions and hours,
 * the time logged and how it met its target, at the course colour's edge. A target missed reads in ink like one met:
 * the card marks the finish, not the delay. With `burst`, sparks leave the check once, where motion is welcome.
 */
export function CourseFinishCard({ plan, finish, burst, onClose, home = false }: Props) {
  const calendar = plan.calendars.find((c) => c.id === finish.calendar)
  const sessions = [
    m.close_sessions({ count: finish.sessions }),
    ...(finish.skipped > 0 ? [m.finish_skipped({ count: finish.skipped })] : []),
  ].join(', ')
  const logged =
    finish.logged === null
      ? null
      : m.finish_logged({
          time: fmtHours(finish.logged),
          factor: fmtFactor(finish.hours > 0 ? finish.logged / finish.hours : 1),
        })
  const target = targetLine(finish)
  const card = useRef<HTMLElement>(null)
  // A finish made here is brought into view, and focus stays on what the person was doing: the status tells it.
  useEffect(() => {
    if (burst) card.current?.scrollIntoView({ block: 'nearest' })
  }, [burst])
  return (
    <section
      ref={card}
      aria-label={m.finish_title()}
      data-finish={finish.key}
      style={calendarColor(calendar?.color)}
      className={`grid grid-cols-[auto_1fr_auto] items-start gap-x-3 rounded-xl border border-l-4 border-line-soft border-l-cal bg-surface py-3 pr-2 pl-3 ${home ? 'text-[0.9375rem]/[1.4]' : 'text-[0.8125rem]/[1.4]'}`}
    >
      <span className="relative grid size-7 place-items-center rounded-full bg-cal text-surface">
        <Check size={16} strokeWidth={3} aria-hidden className={burst ? 'lc-done-pop' : ''} />
        {burst && (
          <span className="lc-burst" aria-hidden data-burst>
            {sparks.map(({ angle, style }) => (
              <i key={angle} style={style} />
            ))}
          </span>
        )}
      </span>
      <div className="grid min-w-0 gap-0.5">
        <div className="flex items-center gap-1.5">
          <h3 className="font-semibold">{m.finish_title()}</h3>
          <Hint title={m.help_finish_title()} text={m.help_finish()} />
        </div>
        <p className="font-medium [overflow-wrap:anywhere]">{calendar?.name ?? finish.calendar}</p>
        <p className="text-muted">
          {m.finish_span({
            from: fmtShort(finish.first),
            to: fmtShort(finish.last),
            length: m.dash_weeks({ count: weeksBetween(finish.first, finish.last) }),
          })}
        </p>
        <p className="text-muted tabular-nums" data-finish="hours">
          {[m.finish_hours({ sessions, hours: fmtHours(finish.hours) }), ...(logged ? [logged] : [])].join(' · ')}
        </p>
        {target && <p data-finish="target">{target}</p>}
      </div>
      <button
        type="button"
        aria-label={m.finish_close()}
        title={m.finish_close()}
        data-finish-close
        onClick={onClose}
        className={`-mt-1 grid flex-none place-items-center rounded-lg text-muted hover:bg-line-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-focus ${home ? 'size-11' : 'size-8 max-md:hit-44'}`}
      >
        <X size={home ? 18 : 16} aria-hidden />
      </button>
    </section>
  )
}
