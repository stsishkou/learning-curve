import { isSessionKind } from './kinds'
import type { PlanCalendar, PlanEvent } from './types'

const JOIN = ' — '
const COUNTER = / \((\d+\/\d+)\)$/

/** A title's topic and the counter of its part, `ADK: tools (2/3)` → `ADK: tools` and `(2/3)`. */
export function splitCounter(title: string): { topic: string; counter: string | null } {
  const match = COUNTER.exec(title)
  return match ? { topic: title.slice(0, match.index), counter: `(${match[1]})` } : { topic: title, counter: null }
}

/** The course's name where a title has to carry it: the calendar's short name, or its name. */
export const courseShort = (calendar: Pick<PlanCalendar, 'name' | 'short'>): string =>
  calendar.short?.trim() || calendar.name

const namesItsCourse = (event: Pick<PlanEvent, 'kind'>) => isSessionKind(event.kind) || event.kind === 'review'

/**
 * A title as another calendar shows it. In the plan a session is named by its topic alone, because its calendar
 * says the course; a feed or a pushed event stands among other calendars' events, so there it opens with the
 * course: `HF LLM — Токенизаторы (1/2)`. A title that has such an opening of its own is left as it is: a calendar
 * that holds two courses names them in its titles.
 */
export function titleOutside(
  event: Pick<PlanEvent, 'title' | 'kind'>,
  calendar: Pick<PlanCalendar, 'name' | 'short'> | undefined,
): string {
  if (!calendar || !namesItsCourse(event)) return event.title
  return event.title.includes(JOIN) ? event.title : `${courseShort(calendar)}${JOIN}${event.title}`
}

/**
 * The plan's own title of a session that opens with its course, as `titleOutside` writes it and as titles were
 * once stored. Only that exact opening is taken off, and only from a session or a review.
 */
export function titleInside(
  event: Pick<PlanEvent, 'title' | 'kind'>,
  calendar: Pick<PlanCalendar, 'name' | 'short'> | undefined,
): string {
  if (!calendar || !namesItsCourse(event)) return event.title
  const lead = `${courseShort(calendar)}${JOIN}`
  return event.title.startsWith(lead) && event.title.length > lead.length ? event.title.slice(lead.length) : event.title
}
