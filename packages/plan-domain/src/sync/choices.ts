// What one connection receives of the plan: which plan calendars it gets a copy of, and whether edits made in a copy
// come back. Kept with the connection's sync state, never as a change of the plan.
import type { Plan } from '../core/types'
import type { CalendarSync } from './calendar-sync'

/** How a copy is kept: edits made in it come into the plan, or are undone so the copy shows the plan. */
export type SendMode = 'two-way' | 'one-way'

/** What the owner chose for one plan calendar in one connection. */
export type CalendarChoice = SendMode | 'off'

const CHOICES: readonly CalendarChoice[] = ['two-way', 'one-way', 'off']
const isChoice = (value: unknown): value is CalendarChoice => CHOICES.some((choice) => choice === value)

export interface SyncChoices {
  /** The plan calendars the owner chose for, by id; one not listed follows `sendNew` */
  calendars: Record<string, CalendarChoice>
  /** A plan calendar never chosen for is sent Two-way */
  sendNew: boolean
  /** The owner saved the choice once: a new connection runs no round before that */
  saved: boolean
  /** The account calendars shown in the planner, read-only (From the app), by the app's id */
  shown: string[]
}

/** What a connection synced before choices existed receives: every plan calendar, Two-way, as it did. */
export const LEGACY_CHOICES: SyncChoices = { calendars: {}, sendNew: true, saved: true, shown: [] }

/** What a new connection offers to receive, waiting for the owner to save it. */
export const FIRST_CHOICES: SyncChoices = { calendars: {}, sendNew: true, saved: false, shown: [] }

/**
 * What a connection receives. A part without choices that synced before (a round ran, or calendars were made) was
 * written before choices existed and keeps receiving everything; an empty one is a new connection, which waits. Read
 * from the part alone, so another host over the same store never sees a new connection as one that synced.
 */
export const choicesOf = (sync: Pick<CalendarSync, 'choices' | 'calendars' | 'lastRound'>): SyncChoices =>
  sync.choices ?? (sync.lastRound !== undefined || Object.keys(sync.calendars).length ? LEGACY_CHOICES : FIRST_CHOICES)

/** How the plan calendar `calendar` is sent, or null when it is not. */
export function modeOf(choices: SyncChoices, calendar: string): SendMode | null {
  const chosen = choices.calendars[calendar]
  if (chosen === undefined) return choices.sendNew ? 'two-way' : null
  return chosen === 'off' ? null : chosen
}

/** Choices read from a file; undefined for anything that is not one. */
export function parseSyncChoices(value: unknown): SyncChoices | undefined {
  if (typeof value !== 'object' || value === null || !('calendars' in value) || !('sendNew' in value)) return undefined
  const { calendars, sendNew } = value
  if (typeof calendars !== 'object' || calendars === null || typeof sendNew !== 'boolean') return undefined
  const kept: Record<string, CalendarChoice> = {}
  for (const [id, choice] of Object.entries(calendars)) if (isChoice(choice)) kept[id] = choice
  const shown = 'shown' in value && Array.isArray(value.shown) ? value.shown.filter((id) => typeof id === 'string') : []
  return { calendars: kept, sendNew, saved: 'saved' in value && value.saved === true, shown }
}

/** Edits read from a connection, parted by whether the event's calendar is kept One-way there. */
export function splitOneWay<P extends { readonly uid: string }>(
  plan: Pick<Plan, 'events'>,
  choices: SyncChoices,
  proposals: readonly P[],
): { twoWay: P[]; oneWay: P[] } {
  const twoWay: P[] = []
  const oneWay: P[] = []
  for (const proposal of proposals) {
    const event = plan.events.find((e) => e.uid === proposal.uid)
    if (event && modeOf(choices, event.calendar) === 'one-way') oneWay.push(proposal)
    else twoWay.push(proposal)
  }
  return { twoWay, oneWay }
}
