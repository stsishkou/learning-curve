import { parseLocal, toLocalString, type PlanChange, type PlanEvent, type RepeatScope } from '@lc/plan-domain'

/** What the form of a repeat says: its fields, the slot of the repeat it was opened on, and the rule when changed */
export interface RepeatValues {
  title: string
  description: string
  calendar: string
  start: string
  end: string
  /** `null` stops the repeats: only the one the form was opened on stays */
  rrule?: string | null | undefined
}

/** The repeat of `event` on `day` (`YYYY-MM-DD`), at the hours of its series. */
export function repeatOn(event: PlanEvent, day: string): { start: string; end: string } {
  const start = `${day}T${event.start.slice(11, 16)}`
  return { start, end: toLocalString(parseLocal(start) + parseLocal(event.end) - parseLocal(event.start)) }
}

/**
 * The change that stores a form filled in for the repeat on `day`, for the repeats `scope` names. For the whole
 * series the slot counts as a move: the series shifts by as much as the repeat did.
 */
export function scopedSave(event: PlanEvent, day: string, values: RepeatValues, scope: RepeatScope): PlanChange {
  const { title, description, calendar, start, end, rrule } = values
  const fields = { title, description, calendar }
  const rule = rrule === undefined ? {} : { rrule }
  if (scope === 'this') return { type: 'event.detach', uid: event.uid, day, start, end, fields }
  if (scope === 'following') {
    return { type: 'event.following', uid: event.uid, day, patch: { ...fields, start, end, ...rule } }
  }
  const first = parseLocal(event.start) + parseLocal(start) - parseLocal(repeatOn(event, day).start)
  return {
    type: 'event.patch',
    uid: event.uid,
    patch: {
      ...fields,
      start: toLocalString(first),
      end: toLocalString(first + parseLocal(end) - parseLocal(start)),
      ...rule,
    },
  }
}
