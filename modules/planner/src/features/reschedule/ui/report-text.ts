import { fmtDay, fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal } from '@lc/plan-domain'
import { gainOf, type MoveCause, type RebalanceReason, type RebalanceReport } from '@lc/plan-domain/rebalance'

const dayOf = (ymd: string) => parseLocal(`${ymd}T00:00`)

/**
 * What the re-balance buys against the plan as it stands, the gain first: how the finish moves, how the heaviest
 * week changes and whether anything stops being late; or that nothing is gained, or that nothing needs to change.
 */
export function gainText(report: RebalanceReport): string {
  const gain = gainOf(report)
  if (gain.kind === 'nothing') return m.reschedule_gain_nothing()
  if (gain.kind === 'none') return m.reschedule_gain_none()
  const day = report.finish ? fmtDay(dayOf(report.finish)) : ''
  const ends =
    gain.days === null
      ? null
      : gain.days < 0
        ? m.reschedule_gain_sooner({ count: -gain.days, day })
        : gain.days > 0
          ? m.reschedule_gain_later({ count: gain.days, day })
          : m.reschedule_gain_same_day({ day })
  const peak =
    gain.peak === 0
      ? m.reschedule_gain_peak_same({ hours: fmtHours(report.peakWeek) })
      : m.reschedule_gain_peak({ hours: fmtHours(report.peakWeek), before: fmtHours(report.peakWeekBefore) })
  const onTime = report.lateBefore > 0 && report.late === 0 ? m.reschedule_gain_on_time() : null
  return [ends, peak, onTime].filter((part) => part !== null).join(' ')
}

/** A binding fact of the re-balance in the person's language. */
export function reasonText(reason: RebalanceReason): string {
  switch (reason.kind) {
    case 'nothing-to-move':
      return m.reschedule_reason_nothing_to_move()
    case 'full-weeks':
      return m.reschedule_reason_full_weeks({ from: fmtShort(dayOf(reason.from)), to: fmtShort(dayOf(reason.to)) })
    case 'days-off': {
      const shown = reason.days.slice(0, 6).map((day) => fmtShort(dayOf(day)))
      return m.reschedule_reason_days_off({ days: `${shown.join(', ')}${reason.days.length > 6 ? ', …' : ''}` })
    }
    case 'day-limit': {
      const shown = reason.days.slice(0, 6).map((day) => fmtShort(dayOf(day)))
      return m.reschedule_reason_day_limit({
        hours: fmtHours(reason.hours),
        days: `${shown.join(', ')}${reason.days.length > 6 ? ', …' : ''}`,
      })
    }
    case 'late':
      return m.reschedule_reason_late({
        placed: reason.placed,
        total: reason.total,
        deadline: fmtShort(dayOf(reason.deadline)),
      })
    case 'no-lab-block':
      return m.reschedule_reason_no_lab_block({ title: reason.title })
    case 'limit':
      return m.reschedule_reason_limit()
    case 'not-proven':
      return m.reschedule_reason_not_proven()
    case 'split': {
      const said = { title: reason.title, hours: fmtHours(reason.hours), longest: fmtHours(reason.longest) }
      return reason.deadline === null
        ? m.reschedule_reason_split_any({ ...said, parts: reason.parts })
        : m.reschedule_reason_split({ ...said, parts: reason.parts, deadline: fmtShort(dayOf(reason.deadline)) })
    }
    default:
      return reason satisfies never
  }
}

/** Why a session left its slot, in the person's language. */
export function causeText(cause: MoveCause): string {
  switch (cause) {
    case 'not-study-day':
      return m.reschedule_cause_not_study_day()
    case 'day-off':
      return m.reschedule_cause_day_off()
    case 'outside-hours':
      return m.reschedule_cause_outside_hours()
    case 'taken':
      return m.reschedule_cause_taken()
    case 'past':
      return m.reschedule_cause_past()
    case 'pace':
      return m.reschedule_cause_pace()
    default:
      return cause satisfies never
  }
}
