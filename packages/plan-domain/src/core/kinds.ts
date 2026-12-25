import type { EventKind, PlanEvent } from './types'

/** What a session can be: an ordinary one, or one of the checkpoints of its course */
export const SESSION_KINDS = ['study', 'lab', 'quiz', 'exam'] as const

export type SessionKind = (typeof SESSION_KINDS)[number]

export const isSessionKind = (kind: unknown): kind is SessionKind => SESSION_KINDS.some((own) => own === kind)

/** A lab, a quiz or an exam: the points of a course its countdown strip marks */
export const isCheckpoint = (event: { kind: EventKind }): boolean => event.kind !== 'study' && isSessionKind(event.kind)

/** What a person may make an event in the form's Type field: a session's kind, or busy time away (`personal`) */
export type KindChoice = SessionKind | 'personal'

export const isKindChoice = (kind: unknown): kind is KindChoice => kind === 'personal' || isSessionKind(kind)

/**
 * Whether an event may become `kind`. A session changes into another session, as before. Turning into time away and
 * back needs one dated block with hours: a repeat or a day without hours was never a session to begin with.
 */
export const takesKind = (event: Pick<PlanEvent, 'kind' | 'rrule' | 'allDay'>, kind: KindChoice): boolean =>
  (isSessionKind(event.kind) && isSessionKind(kind)) || (!event.rrule && !event.allDay && isKindChoice(event.kind))

/** «Личное», the calendar of time away. Its id never changes, whatever it is renamed to. */
export const PERSONAL_CALENDAR = 'personal'

/**
 * The system calendar: «Личное», which every plan has. It cannot be removed or hidden, so time away is never lost
 * with a calendar and is drawn whatever is shown; it may be renamed and recoloured.
 */
export const isSystemCalendar = (id: string): boolean => id === PERSONAL_CALENDAR

/** Time away: an event of kind `personal`, or anything in «Личное». */
export const isTimeAway = (e: Pick<PlanEvent, 'kind' | 'calendar'>): boolean =>
  e.kind === 'personal' || e.kind === 'routine' || isSystemCalendar(e.calendar)

/** A routine: a block that comes again (reading, a drill, the gym) and is never a course's session. */
export const isRoutine = (e: Pick<PlanEvent, 'kind'>): boolean => e.kind === 'routine'

/**
 * A routine whose hours the person counts toward the week (RTN-counts): timed, busy, with its switch on. The only
 * thing besides study that `countsToBudget` and `weeklyHours` add up; the gym, the Saturday buffer, a routine with
 * the switch off and time away are not in it.
 */
export const isCountedRoutine = (e: Pick<PlanEvent, 'kind' | 'allDay' | 'availability' | 'counts'>): boolean =>
  isRoutine(e) && e.counts === true && !e.allDay && e.availability !== 'free'

/**
 * Whether a single event may start repeating. A repeat is a habit: a course's session, a deadline, a done event and a
 * repeat moved out of its series are each one dated thing, and a day set apart repeats through its own entry.
 */
export const canRepeat = (e: PlanEvent): boolean =>
  !e.rrule && !isStudy(e) && e.kind !== 'milestone' && !e.done && !e.series && !e.away

/**
 * Study: one dated, busy block with hours that is neither a repeat nor time away. Every count of study reads this
 * one rule: the week's hours, the budget and the day limit, the Progress table, the forecast, the streak and the
 * Focus queue.
 */
export const isStudy = (e: Pick<PlanEvent, 'rrule' | 'allDay' | 'availability' | 'kind' | 'calendar'>): boolean =>
  !e.rrule && !e.allDay && e.availability !== 'free' && !isTimeAway(e) && !isRoutine(e)
