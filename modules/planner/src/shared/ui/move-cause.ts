import { m } from '@lc/i18n/messages'
import type { MoveCause } from '@lc/plan-domain/rebalance'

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
    case 'pace':
      return m.reschedule_cause_pace()
    default:
      return cause satisfies never
  }
}
