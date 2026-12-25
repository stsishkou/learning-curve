import { dowShort, fmtDay, fmtDuration } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  DAY,
  PERSONAL_CALENDAR,
  SESSION_KINDS,
  addDays,
  allDaySpan,
  countOf,
  intervalOf,
  isKindChoice,
  parseLocal,
  toLocalString,
  untilOf,
  weekday,
  weekdaysOf,
  weeklyRule,
  ymd,
  type KindChoice,
  type PlanCalendar,
  type Reminder,
} from '@lc/plan-domain'
import { FIELD, INPUT } from '@lc/ui'
import { useEffect, useId, useState, type ReactNode, type SubmitEvent } from 'react'

import { EVENT_REMINDERS, reminderText } from '../../../shared/lib'
import { DateField, TimeField } from '../../../shared/ui'
import { OverlapNote, type Overlap } from './OverlapNote'

export interface EventFormValues {
  title: string
  description: string
  calendar: string
  start: string
  end: string
  availability: 'busy' | 'free'
  /** Present on an event without hours: `end` is 00:00 after its last day */
  allDay?: true
  /** Present when the person set or changed how the event repeats; `null` when a repeat is to be one event again */
  rrule?: string | null
  /** Present when the person changed what the event is: a kind of session, or busy time that is not study */
  kind?: KindChoice
  /** Present when the person changed the event's own reminder; `usual` gives it up for the lead kept in Settings */
  reminder?: Reminder | 'usual'
}

const KIND_OPTIONS: Record<KindChoice, () => string> = {
  study: m.kind_option_study,
  lab: m.kind_option_lab,
  quiz: m.kind_option_quiz,
  exam: m.kind_option_exam,
  personal: m.kind_option_personal,
}
const KINDS: readonly KindChoice[] = [...SESSION_KINDS, 'personal']

/** Reminder texts are written to follow other words; an option starts with them */
const capital = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1)

const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0]
const ENDS = ['never', 'until', 'count'] as const
type Ends = (typeof ENDS)[number]
const A_SUNDAY = parseLocal('2026-11-22T00:00')
/** What a day without hours is often for. The ones with a `kind` are time away from study, kept in Days off */
const PRESETS = [
  { label: m.preset_vacation, kind: 'vacation' },
  { label: m.preset_day_off, kind: 'off' },
  { label: m.preset_sick, kind: 'sick' },
  { label: m.preset_busy, kind: null },
] as const

/** Time away from study asked for in the form of an event: its kind and its days, `YYYY-MM-DD` */
export interface TimeOff {
  kind: 'vacation' | 'off' | 'sick'
  from: string
  to: string
}

// A finger needs the whole row; with a pointer the fields stay as compact as the rest of the app's.
const TALL = 'max-md:min-h-11'
const CONTROL = `${INPUT} ${TALL}`
const CHECK = 'flex items-center gap-2 text-[0.84375rem] max-md:min-h-11'
const SWITCH =
  'relative h-5 min-h-0 w-9 flex-none cursor-pointer appearance-none rounded-full bg-line transition-colors duration-150 before:absolute before:top-0.5 before:left-0.5 before:size-4 before:rounded-full before:bg-surface before:transition-transform before:duration-150 checked:bg-ink checked:before:translate-x-4'
const CHIP =
  'rounded-lg border border-line bg-surface-2 px-2.5 py-1.5 text-[0.8125rem] text-muted transition-colors duration-150 hover:text-ink max-md:min-h-11 max-md:px-1 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-bg disabled:cursor-default'

interface Props {
  /** The form's id: a button outside it submits it with `form` */
  id: string
  /** The fields the form starts with; what the session is comes in `kind` */
  initial: Pick<EventFormValues, 'title' | 'description' | 'calendar' | 'start' | 'end' | 'availability'>
  calendars: PlanCalendar[]
  /** An event without hours: it has dates only. A new event may switch; a stored one stays what it is */
  allDay?: boolean | undefined
  /** The rule of a repeating event: its days and its last day can be changed, and the change covers every repeat */
  rrule?: string | undefined
  /** The stored event may start or stop repeating */
  repeatable?: boolean | undefined
  /** A new event chooses what a stored one keeps: all day or hours, a repeat, busy or free */
  isNew?: boolean
  error: string
  onSubmit: (values: EventFormValues) => void
  onProblem: (message: string) => void
  /** What a timed, busy event in this slot would overlap, `YYYY-MM-DDTHH:MM` to the same: shown as a warning */
  overlaps?: ((start: string, end: string) => Overlap[]) | undefined
  /** Called with the fields as they stand after every change, so the page can show the event before it is saved */
  onValues?: ((values: Omit<EventFormValues, 'reminder' | 'rrule'> & { rrule?: string }) => void) | undefined
  /** In the expanded dialog: the description starts with more room */
  expanded?: boolean | undefined
  /**
   * What the event is, a kind of session or busy time away: given, the form offers to change it; left out for anything
   * else
   */
  kind?: KindChoice | undefined
  /**
   * Present where the page keeps days off: Vacation, Day off and Sick leave then go there with the chosen days
   * instead of naming an event, so one list holds the time away from study
   */
  onTimeOff?: ((away: TimeOff) => void) | undefined
  /** The event's own reminder; left out, it takes the usual lead */
  reminder?: Reminder | undefined
  /**
   * Present where this browser can remind: whether reminders are on, and the usual lead in minutes. Without it the
   * form still keeps the event's reminder, for the calendars the plan is exported to
   */
  reminders?: { on: boolean; lead: number } | undefined
  /** What a new busy whole day asks about the open sessions on its days: shown under the switch that makes it busy */
  ask?: ReactNode | undefined
}

export function EventForm({
  id,
  initial,
  calendars,
  allDay = false,
  rrule,
  repeatable = false,
  isNew = false,
  error,
  onSubmit,
  onProblem,
  overlaps,
  onValues,
  expanded = false,
  kind,
  reminder,
  reminders,
  onTimeOff,
  ask,
}: Props) {
  const ids = useId()
  const [title, setTitle] = useState(initial.title)
  const [description, setDescription] = useState(initial.description)
  const [calendar, setCalendar] = useState(initial.calendar)
  const [whole, setWhole] = useState(allDay)
  const [date, setDate] = useState(initial.start.slice(0, 10))
  const [endDate, setEndDate] = useState(allDay ? ymd(allDaySpan(initial).e - DAY) : initial.end.slice(0, 10))
  const [from, setFrom] = useState(allDay ? '09:00' : initial.start.slice(11, 16))
  const [to, setTo] = useState(allDay ? '10:00' : initial.end.slice(11, 16))
  const [free, setFree] = useState(initial.availability === 'free')
  const [type, setType] = useState<KindChoice>(kind ?? 'study')
  const [remind, setRemind] = useState<Reminder | 'usual'>(reminder ?? 'usual')
  const [repeats, setRepeats] = useState(rrule !== undefined)
  const [days, setDays] = useState<number[]>(rrule ? weekdaysOf(rrule) : [])
  const [until, setUntil] = useState(rrule ? (untilOf(rrule) ?? '') : '')
  const [every, setEvery] = useState(rrule ? intervalOf(rrule) : 1)
  const [count, setCount] = useState(rrule ? (countOf(rrule) ?? 10) : 10)
  const [ends, setEnds] = useState<Ends>(
    rrule && untilOf(rrule) ? 'until' : rrule && countOf(rrule) ? 'count' : 'never',
  )
  // A rule read from another calendar may say more than this form shows: it is rewritten only when it was changed.
  const [ruleChanged, setRuleChanged] = useState(false)
  // Free time is not study, and neither is a day without hours, a habit or anything in «Личное»: none has a type.
  const typed = kind !== undefined && !free && !whole && !repeats && calendar !== PERSONAL_CALENDAR

  // A repeat without hours is one day each time.
  const lastDay = whole && repeats ? date : endDate
  const start = `${date}T${whole ? '00:00' : from}`
  // A deadline is stored with its end on its start: its one day keeps that form.
  const keptEnd = allDay && initial.end === initial.start && lastDay === date
  const end = whole ? (keptEnd ? start : `${addDays(lastDay, 1)}T00:00`) : `${endDate}T${to}`
  const nextDay = !whole && endDate === addDays(date, 1) && end > start
  const firstWeekday = weekday(parseLocal(start))
  const shape = {
    interval: every,
    ...(ends === 'until' && until ? { until } : {}),
    ...(ends === 'count' ? { count } : {}),
  }
  const rule =
    repeats && (rrule === undefined || ruleChanged) ? weeklyRule([...days, firstWeekday], shape, rrule) : undefined

  const values: EventFormValues = {
    title: title.trim(),
    description,
    calendar,
    start,
    end,
    availability: free ? 'free' : 'busy',
    ...(whole ? { allDay: true } : {}),
    ...(rule ? { rrule: rule } : {}),
    ...(!repeats && rrule !== undefined ? { rrule: null } : {}),
    ...(typed && type !== kind ? { kind: type } : {}),
    ...(!whole && remind !== (reminder ?? 'usual') ? { reminder: remind } : {}),
  }
  useEffect(() => {
    onValues?.({
      title: title.trim(),
      description,
      calendar,
      start,
      end,
      availability: values.availability,
      ...(whole ? { allDay: true } : {}),
      ...(rule ? { rrule: rule } : {}),
    })
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- the fields are the trigger, not the callback's identity
  }, [title, description, calendar, start, end, values.availability, whole, rule])

  function moveStart(next: string) {
    setEndDate(addDays(endDate, (parseLocal(next) - parseLocal(date)) / DAY))
    setDate(next)
    // A series that starts on another weekday repeats on it: the rule has to say so, or calendars count a day the
    // plan does not.
    if (rrule !== undefined && weekday(parseLocal(next)) !== weekday(parseLocal(date))) setRuleChanged(true)
  }

  /** A new start time takes the end along, so the length stays, as a start date does. */
  function moveFrom(next: string) {
    const length = parseLocal(end) - parseLocal(start)
    setFrom(next)
    if (!next || length <= 0) return
    const moved = toLocalString(parseLocal(`${date}T${next}`) + length)
    setEndDate(moved.slice(0, 10))
    setTo(moved.slice(11, 16))
  }

  /**
   * An end time before the start time is that time on the next day: 23:00 to 01:00 is two hours. One equal to the start
   * stays on its day, to be refused. An event of a day or more keeps the end date it was given.
   */
  function moveTo(next: string) {
    setTo(next)
    if (!next || parseLocal(end) - parseLocal(start) >= DAY) return
    setEndDate(`${date}T${next}` >= start ? date : addDays(date, 1))
  }

  function changeRule(change: () => void) {
    change()
    setRuleChanged(true)
  }

  function toggleDay(day: number) {
    changeRule(() => setDays(days.includes(day) ? days.filter((other) => other !== day) : [...days, day]))
  }

  function submit(e: SubmitEvent) {
    e.preventDefault()
    if (!title.trim()) {
      onProblem(m.error_title_required())
      return
    }
    if (whole ? lastDay < date : end <= start) {
      onProblem(m.error_time_order())
      return
    }
    if (repeats && ends === 'until' && until && until < date) {
      onProblem(m.error_repeat_until())
      return
    }
    if (repeats && !whole && parseLocal(end) - parseLocal(start) >= DAY) {
      onProblem(m.error_repeat_long())
      return
    }
    onSubmit(values)
  }

  const dates = whole ? 'grid-cols-[minmax(0,1fr)]' : 'grid-cols-[minmax(0,1fr)_7.5rem]'

  return (
    <form id={id} className="grid gap-3.5" onSubmit={submit}>
      <label className={FIELD}>
        {m.field_title()}
        {/* oxlint-disable-next-line jsx-a11y/no-autofocus -- the dialog was opened to type here */}
        <input className={CONTROL} value={title} required autoFocus onChange={(e) => setTitle(e.target.value)} />
      </label>
      <div className="grid items-start gap-x-4 gap-y-3.5 md:grid-cols-2">
        <label className={`${FIELD} ${typed ? '' : 'md:col-span-2'}`}>
          {m.field_calendar()}
          <select className={CONTROL} value={calendar} onChange={(e) => setCalendar(e.target.value)}>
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
              className={CONTROL}
              value={type}
              aria-describedby={`${ids}-kind-hint`}
              onChange={(e) => {
                if (isKindChoice(e.target.value)) setType(e.target.value)
              }}
            >
              {KINDS.map((option) => (
                <option key={option} value={option}>
                  {KIND_OPTIONS[option]()}
                </option>
              ))}
            </select>
            <p id={`${ids}-kind-hint`} className="text-[0.78125rem] text-muted">
              {type === 'personal' ? m.field_kind_personal_hint() : m.field_kind_hint()}
            </p>
          </div>
        )}
        {isNew && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 md:col-span-2">
            <label className={CHECK}>
              <input
                type="checkbox"
                role="switch"
                className={SWITCH}
                checked={whole}
                aria-checked={whole}
                onChange={(e) => {
                  setWhole(e.target.checked)
                  // A day taken whole is busy until the person says it is only a marker.
                  if (e.target.checked) setFree(false)
                }}
              />
              {m.field_all_day()}
            </label>
            {whole && (
              <div role="group" aria-label={m.preset_label()} className="flex flex-wrap gap-1.5">
                {PRESETS.map(({ label, kind: away }) =>
                  away && onTimeOff ? (
                    <button
                      key={label()}
                      type="button"
                      className={CHIP}
                      aria-describedby={`${ids}-away-hint`}
                      onClick={() => onTimeOff({ kind: away, from: date, to: lastDay < date ? date : lastDay })}
                    >
                      {label()}…
                    </button>
                  ) : (
                    <button
                      key={label()}
                      type="button"
                      className={CHIP}
                      aria-pressed={title === label()}
                      onClick={() => {
                        setTitle(label())
                        // Busy time is time away: it goes to «Личное» when the plan offers it.
                        if (calendars.some((c) => c.id === PERSONAL_CALENDAR)) setCalendar(PERSONAL_CALENDAR)
                      }}
                    >
                      {label()}
                    </button>
                  ),
                )}
              </div>
            )}
            {whole && onTimeOff && (
              <p id={`${ids}-away-hint`} className="text-[0.78125rem] text-muted">
                {m.preset_away_hint()}
              </p>
            )}
          </div>
        )}
        <div className={FIELD}>
          <span id={`${ids}-start`}>{m.field_start()}</span>
          <div className={`grid ${dates} gap-2`}>
            <DateField
              boxClassName={TALL}
              aria-label={m.field_start_date()}
              value={date}
              required
              onChange={(next) => next && moveStart(next)}
            />
            {!whole && (
              <TimeField
                boxClassName={TALL}
                aria-label={m.field_start_time()}
                value={from}
                required
                onChange={moveFrom}
              />
            )}
          </div>
        </div>
        <div className={FIELD}>
          <span>{m.field_end()}</span>
          <div className={`grid ${dates} gap-2`}>
            <DateField
              boxClassName={TALL}
              aria-label={m.field_end_date()}
              value={lastDay}
              required
              disabled={whole && repeats}
              onChange={(next) => next && setEndDate(next)}
            />
            {!whole && (
              <TimeField
                boxClassName={TALL}
                aria-label={m.field_end_time()}
                aria-describedby={`${ids}-end-hint`}
                value={to}
                required
                onChange={moveTo}
              />
            )}
          </div>
          {nextDay && (
            <p id={`${ids}-end-hint`} className="text-[0.78125rem] text-muted">
              {m.field_ends_next_day({ length: fmtDuration(parseLocal(end) - parseLocal(start)) })}
            </p>
          )}
        </div>
        {(isNew || repeatable || rrule !== undefined) && (
          <>
            {(isNew || repeatable) && (
              <label className={FIELD}>
                {m.field_repeat()}
                <select
                  className={CONTROL}
                  value={repeats ? 'weekly' : 'none'}
                  onChange={(e) => setRepeats(e.target.value === 'weekly')}
                >
                  <option value="none">{m.repeat_none()}</option>
                  <option value="weekly">{m.repeat_weekly()}</option>
                </select>
              </label>
            )}
            {!repeats && rrule !== undefined && (
              <p role="status" className="self-end text-[0.78125rem] text-muted">
                {m.repeat_stop_hint({ date: fmtDay(parseLocal(start)) })}
              </p>
            )}
            {repeats && (
              <>
                <label className={FIELD}>
                  {m.repeat_every()}
                  <input
                    className={CONTROL}
                    type="number"
                    min={1}
                    max={52}
                    step={1}
                    required
                    value={every}
                    onChange={(e) => {
                      const weeks = e.target.valueAsNumber
                      if (Number.isInteger(weeks) && weeks >= 1 && weeks <= 52) changeRule(() => setEvery(weeks))
                    }}
                  />
                </label>
                <label className={FIELD}>
                  {m.repeat_ends()}
                  <select
                    className={CONTROL}
                    value={ends}
                    onChange={(e) => {
                      const next = ENDS.find((option) => option === e.target.value)
                      if (next) changeRule(() => setEnds(next))
                    }}
                  >
                    <option value="never">{m.repeat_ends_never()}</option>
                    <option value="until">{m.repeat_ends_until()}</option>
                    <option value="count">{m.repeat_ends_count()}</option>
                  </select>
                </label>
                {ends === 'until' && (
                  <DateField
                    className={FIELD}
                    label={m.repeat_until()}
                    boxClassName={TALL}
                    required
                    value={until}
                    onChange={(next) => changeRule(() => setUntil(next))}
                  />
                )}
                {ends === 'count' && (
                  <label className={FIELD}>
                    {m.repeat_count()}
                    <input
                      className={CONTROL}
                      type="number"
                      min={1}
                      max={999}
                      step={1}
                      required
                      value={count}
                      onChange={(e) => {
                        const times = e.target.valueAsNumber
                        if (Number.isInteger(times) && times >= 1 && times <= 999) changeRule(() => setCount(times))
                      }}
                    />
                  </label>
                )}
                <div className={`${FIELD} md:col-span-2`}>
                  <span>{m.repeat_days()}</span>
                  <div
                    role="group"
                    aria-label={m.repeat_days()}
                    className="grid grid-cols-7 gap-1 md:flex md:flex-wrap md:gap-1.5"
                  >
                    {MONDAY_FIRST.map((day) => (
                      <button
                        key={day}
                        type="button"
                        className={CHIP}
                        // The first repeat is on the start's own day, so that day cannot be taken out.
                        aria-pressed={day === firstWeekday || days.includes(day)}
                        disabled={day === firstWeekday}
                        onClick={() => toggleDay(day)}
                      >
                        {dowShort(A_SUNDAY + day * DAY)}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </div>
      {!whole && !free && end > start && <OverlapNote overlaps={overlaps?.(start, end) ?? []} />}
      {!whole && (
        <div className={FIELD}>
          <label htmlFor={`${ids}-reminder`}>{m.field_reminder()}</label>
          <select
            id={`${ids}-reminder`}
            className={CONTROL}
            value={String(remind)}
            aria-describedby={`${ids}-reminder-hint`}
            onChange={(e) => {
              const { value } = e.target
              setRemind(value === 'usual' || value === 'off' ? value : Number(value))
            }}
          >
            <option value="usual">
              {reminders ? m.reminder_usual({ text: reminderText(reminders.lead) }) : m.reminder_usual_plain()}
            </option>
            <option value="off">{capital(reminderText('off'))}</option>
            {/* A reminder set elsewhere, through a chat or a tool, may be one this list does not offer. */}
            {[...new Set([...EVENT_REMINDERS, ...(typeof reminder === 'number' ? [reminder] : [])])]
              .toSorted((a, b) => a - b)
              .map((minutes) => (
                <option key={minutes} value={minutes}>
                  {capital(reminderText(minutes))}
                </option>
              ))}
          </select>
          <p id={`${ids}-reminder-hint`} className="text-[0.78125rem] text-muted">
            {rrule !== undefined && repeats
              ? m.field_reminder_series()
              : reminders && !reminders.on
                ? m.field_reminder_off_hint()
                : m.field_reminder_hint()}
          </p>
        </div>
      )}
      {isNew && !whole && (
        <label className={CHECK}>
          <input type="checkbox" checked={free} onChange={(e) => setFree(e.target.checked)} />
          {m.field_free_time()}
        </label>
      )}
      {isNew && whole && (
        <div className="grid gap-0.5">
          <label className={CHECK}>
            <input
              type="checkbox"
              checked={!free}
              aria-describedby={`${ids}-busy-hint`}
              onChange={(e) => setFree(!e.target.checked)}
            />
            {m.field_count_busy()}
          </label>
          <p id={`${ids}-busy-hint`} className="text-[0.78125rem] text-muted">
            {m.field_count_busy_hint()}
          </p>
          {!free && ask && <div className="mt-1.5">{ask}</div>}
        </div>
      )}
      <label className={FIELD}>
        {m.field_description()}
        <textarea
          className={`${INPUT} field-sizing-content max-h-[18lh] ${expanded ? 'min-h-[240px]' : 'min-h-[120px]'} resize-y text-[0.875rem]/[1.5]`}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      {error && (
        <p className="text-[0.8125rem] text-today-ink" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}
