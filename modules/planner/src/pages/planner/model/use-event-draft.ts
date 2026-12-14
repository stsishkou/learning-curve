import { DAY, HOUR, parseLocal, toLocalString, type NewEvent, type Plan } from '@lc/plan-domain'
import { useState } from 'react'

interface Context {
  plan: Plan
  hidden: ReadonlySet<string>
  now: number | null
  /** The first day on screen, wall-clock ms, and how many days follow it */
  first: number
  days: number
  canEdit: boolean
}

/** The event that is being created: where it starts out, and how its form looks right now. */
export function useEventDraft({ plan, hidden, now, first, days, canEdit }: Context) {
  const [draft, setDraft] = useState<NewEvent | null>(null)
  // The new event as its form has it now: the grid draws this, the form keeps the fields.
  const [shown, setShown] = useState<NewEvent | null>(null)

  function begin(start?: string, end?: string, title = '') {
    if (!canEdit) return
    // Without a slot: the next full hour when today is on screen, otherwise noon of the first visible day.
    const onScreen = now !== null && now >= first && now < first + days * DAY
    const from = start ? parseLocal(start) : onScreen ? Math.ceil(now / HOUR) * HOUR : first + 12 * HOUR
    // A new event goes to the first course shown: «Личное» is for time away, which the form offers by its own presets.
    const calendar =
      plan.calendars.find((c) => !hidden.has(c.id) && !c.system) ??
      plan.calendars.find((c) => !hidden.has(c.id)) ??
      plan.calendars[0]
    if (!calendar) return
    setShown(null)
    setDraft({
      calendar: calendar.id,
      title,
      description: '',
      start: toLocalString(from),
      end: end ?? toLocalString(from + HOUR),
      availability: 'busy',
    })
  }

  const drafted = draft ? (shown ?? draft) : null
  return {
    draft,
    /** The draft as the grid draws it: in the hours, or in the all-day row for days without hours */
    slot: drafted
      ? {
          s: parseLocal(drafted.start),
          e: parseLocal(drafted.end),
          title: drafted.title,
          calendar: drafted.calendar,
          ...(drafted.allDay ? { allDay: true } : {}),
        }
      : null,
    begin,
    /** Opens the form filled in with `event`, as something outside the grid asked for it */
    open: (event: NewEvent) => {
      if (!canEdit) return
      setShown(null)
      setDraft(event)
    },
    show: setShown,
    clear: () => {
      setDraft(null)
      setShown(null)
    },
  }
}
