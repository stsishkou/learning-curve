import { m } from '@lc/i18n/messages'
import type { MoveCause } from '@lc/plan-domain/rebalance'

/**
 * The reason to show beside one moved session, or null: the rhythm and the course's order are what most moves of a
 * re-balance share, and are said once for all of them.
 */
export const moveCauseNote = (cause: MoveCause | undefined): string | null =>
  cause === undefined || cause === 'pace' || cause === 'order' ? null : moveCauseText(cause)

/** Why a re-balance moved a session, in the person's language: shown under its row in a list of changes. */
export function moveCauseText(cause: MoveCause): string {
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
    case 'order':
      return m.reschedule_cause_order()
    case 'day-full':
      return m.reschedule_cause_day_full()
    case 'week-full':
      return m.reschedule_cause_week_full()
    case 'in-time':
      return m.reschedule_cause_in_time()
    case 'lighter-week':
      return m.reschedule_cause_lighter_week()
    case 'lighter-day':
      return m.reschedule_cause_lighter_day()
    case 'sooner':
      return m.reschedule_cause_sooner()
    case 'pace':
      return m.reschedule_cause_pace()
    default:
      return cause satisfies never
  }
}
