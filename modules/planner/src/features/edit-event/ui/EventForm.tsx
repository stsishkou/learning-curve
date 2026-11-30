import { m } from '@lc/i18n/messages'
import { SESSION_KINDS, isSessionKind, type PlanCalendar, type SessionKind } from '@lc/plan-domain'
import { FIELD, INPUT } from '@lc/ui'
import { useEffect, useId, useState, type SubmitEvent } from 'react'

import { OverlapNote, type Overlap } from './OverlapNote'

export interface EventFormValues {
  title: string
  description: string
  calendar: string
  start: string
  end: string
  availability: 'busy' | 'free'
  /** Present when the person changed what the session is */
  kind?: SessionKind
}

const KIND_OPTIONS: Record<SessionKind, () => string> = {
  study: m.kind_option_study,
  lab: m.kind_option_lab,
  quiz: m.kind_option_quiz,
  exam: m.kind_option_exam,
}

interface Props {
  /** The form's id: a button outside it submits it with `form` */
  id: string
  /** The fields the form starts with; what the session is comes in `kind` */
  initial: Omit<EventFormValues, 'kind'>
  calendars: PlanCalendar[]
  /** All-day events have a date only */
  allDay?: boolean | undefined
  /** A repeating event: the note says the change covers every repeat */
  recurring?: boolean
  /** Only a new event chooses whether it counts toward the budget */
  chooseAvailability?: boolean
  error: string
  onSubmit: (values: EventFormValues) => void
  onProblem: (message: string) => void
  /** What a timed, busy event in this slot would overlap, `YYYY-MM-DDTHH:MM` to the same: shown as a warning */
  overlaps?: ((start: string, end: string) => Overlap[]) | undefined
  /** Called with the fields as they stand after every change, so the page can show the event before it is saved */
  onValues?: ((values: EventFormValues) => void) | undefined
  /** In the expanded dialog: the description starts with more room */
  expanded?: boolean | undefined
  /** What the session is: given, the form offers to change it; left out for anything that is not a session */
  kind?: SessionKind | undefined
}

export function EventForm({
  id,
  initial,
  calendars,
  allDay = false,
  recurring = false,
  chooseAvailability = false,
  error,
  onSubmit,
  onProblem,
  overlaps,
  onValues,
  expanded = false,
  kind,
}: Props) {
  const ids = useId()
  const [title, setTitle] = useState(initial.title)
  const [description, setDescription] = useState(initial.description)
  const [calendar, setCalendar] = useState(initial.calendar)
  const [date, setDate] = useState(initial.start.slice(0, 10))
  const [from, setFrom] = useState(initial.start.slice(11, 16))
  const [to, setTo] = useState(initial.end.slice(11, 16))
  const [free, setFree] = useState(initial.availability === 'free')
  const [type, setType] = useState<SessionKind>(kind ?? 'study')
  // Free time is not study, so it is no session to give a type.
  const typed = kind !== undefined && !free

  const values: EventFormValues = {
    title: title.trim(),
    description,
    calendar,
    start: `${date}T${allDay ? '00:00' : from}`,
    end: `${date}T${allDay ? '00:00' : to}`,
    availability: free ? 'free' : 'busy',
    ...(typed && type !== kind ? { kind: type } : {}),
  }
  useEffect(() => {
    onValues?.({
      title: title.trim(),
      description,
      calendar,
      start: values.start,
      end: values.end,
      availability: values.availability,
    })
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- the fields are the trigger, not the callback's identity
  }, [title, description, calendar, values.start, values.end, values.availability])

  function submit(e: SubmitEvent) {
    e.preventDefault()
    if (!title.trim()) {
      onProblem(m.error_title_required())
      return
    }
    if (!allDay && to <= from) {
      onProblem(m.error_time_order())
      return
    }
    onSubmit(values)
  }

  return (
    <form id={id} className="grid gap-3" onSubmit={submit}>
      <label className={FIELD}>
        {m.field_title()}
        {/* oxlint-disable-next-line jsx-a11y/no-autofocus -- the dialog was opened to type here */}
        <input className={INPUT} value={title} required autoFocus onChange={(e) => setTitle(e.target.value)} />
      </label>
      <div className="grid gap-3 md:grid-cols-2">
        <label className={`${FIELD} ${typed ? '' : 'md:col-span-2'}`}>
          {m.field_calendar()}
          <select className={INPUT} value={calendar} onChange={(e) => setCalendar(e.target.value)}>
            {calendars.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        {typed && (
          <div className={FIELD}>
            <label htmlFor={`${ids}-kind`}>{m.field_kind()}</label>
            <select
              id={`${ids}-kind`}
              className={INPUT}
              value={type}
              aria-describedby={`${ids}-kind-hint`}
              onChange={(e) => {
                if (isSessionKind(e.target.value)) setType(e.target.value)
              }}
            >
              {SESSION_KINDS.map((option) => (
                <option key={option} value={option}>
                  {KIND_OPTIONS[option]()}
                </option>
              ))}
            </select>
            <p id={`${ids}-kind-hint`} className="text-[12.5px] text-muted">
              {m.field_kind_hint()}
            </p>
          </div>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-[1.4fr_1fr_1fr]">
        <label className={`${FIELD} col-span-2 md:col-span-1`}>
          {m.field_date()}
          <input className={INPUT} type="date" value={date} required onChange={(e) => setDate(e.target.value)} />
        </label>
        {!allDay && (
          <>
            <label className={FIELD}>
              {m.field_start()}
              <input
                className={INPUT}
                type="time"
                step={900}
                value={from}
                required
                onChange={(e) => setFrom(e.target.value)}
              />
            </label>
            <label className={FIELD}>
              {m.field_end()}
              <input
                className={INPUT}
                type="time"
                step={900}
                value={to}
                required
                onChange={(e) => setTo(e.target.value)}
              />
            </label>
          </>
        )}
      </div>
      {!allDay && !free && to > from && <OverlapNote overlaps={overlaps?.(values.start, values.end) ?? []} />}
      {recurring && <p className="text-[13px] text-muted">{m.recurring_hint()}</p>}
      {chooseAvailability && (
        <label className="flex items-center gap-2 text-[13.5px]">
          <input type="checkbox" checked={free} onChange={(e) => setFree(e.target.checked)} />
          {m.field_free_time()}
        </label>
      )}
      <label className={FIELD}>
        {m.field_description()}
        <textarea
          className={`${INPUT} field-sizing-content max-h-[18lh] ${expanded ? 'min-h-[240px]' : 'min-h-[120px]'} resize-y text-[14px]/[1.5]`}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      {error && (
        <p className="text-[13px] text-today-ink" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}
