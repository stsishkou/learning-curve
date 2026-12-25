import { blockedDays } from '../core/blocked-days'
import { sessionBrief } from '../core/brief'
import type { NewEvent } from '../core/changes'
import { DAY, HOUR, parseLocal, startOfDay, toLocalString, ymd } from '../core/dates'
import { nextFreeSlot } from '../core/free-slot'
import { occurrences } from '../core/occurrences'
import { isDone, isSession } from '../core/progress'
import { topicOf } from '../core/topics'
import type { Plan, PlanEvent } from '../core/types'

/** Days after a module is finished on which it is reviewed: the gaps grow, as spaced repetition asks. */
export const REVIEW_GAPS = [1, 3, 7]
/** A review is short on purpose: recall first, then a look at the material. */
const REVIEW_LENGTH = HOUR / 2
const STEP = HOUR / 2
/** A review is not put before or after these hours of a day */
const EARLIEST = 8 * HOUR
const LATEST = 21 * HOUR
/** A module finished longer ago than this is not offered: its first review would already be late */
const OFFER_FOR = 14 * DAY
const NO_CALENDARS: ReadonlySet<string> = new Set()

// A title that names its course first, as in a calendar of two courses, keeps it first.
const reviewPrefix = (module: string) => module.replace(/^([^—]+— )?/, '$1Повтор: ')

/** Reviews to plan for one module that is done. */
export interface ReviewOffer {
  /** Names the module across reloads: its calendar and its title */
  key: string
  calendar: string
  /** The module's title without the counter */
  title: string
  /** The review sessions, ready to be added */
  reviews: NewEvent[]
}

/** A review of `module`, whose latest session was `last`, starting at `start`. */
function reviewOf(last: PlanEvent, module: string, start: number, counter = ''): NewEvent {
  const { courseUrl, moduleUrl } = sessionBrief(last)
  return {
    calendar: last.calendar,
    title: `${reviewPrefix(module)}${counter}`,
    description: [
      ...(courseUrl ? [`Course: ${courseUrl}`] : []),
      ...(moduleUrl ? [`Module: ${moduleUrl}`] : []),
      'Вспомнить ключевые идеи модуля по памяти, затем свериться с материалом.',
      'Done: пересказ модуля без подсказок.',
    ].join('\n'),
    start: toLocalString(start),
    end: toLocalString(start + REVIEW_LENGTH),
    availability: 'busy',
  }
}

/** The hour of the day `event` ends at, in ms into the day. */
const endHour = (event: PlanEvent) => parseLocal(event.end) - startOfDay(parseLocal(event.end))

/**
 * One review of a topic asked for by name, however long ago it was finished: a half hour in the first study day from
 * tomorrow with room for it, inside the week's budget and the day limit, near the hour its sessions used to end
 * (KNOW-recall-offer). Null when no session of the topic was done, or the next four weeks have no room.
 */
export function recallReview(plan: Plan, topic: { calendar: string; title: string }, now: number): NewEvent | null {
  const last = plan.events
    .filter((e) => e.calendar === topic.calendar && isSession(e) && e.kind !== 'review' && topicOf(e) === topic.title)
    .filter(isDone)
    .toSorted((a, b) => a.end.localeCompare(b.end))
    .at(-1)
  if (!last) return null
  const slot = nextFreeSlot(plan, {
    from: startOfDay(now) + DAY,
    length: REVIEW_LENGTH,
    preferHour: endHour(last) / HOUR,
    calendar: last.calendar,
  })
  return slot && reviewOf(last, topic.title, slot.s)
}

/** The first half hour of `day` that is free of busy events, looked for from `preferred` (ms into the day) on. */
function freeSlot(plan: Plan, day: number, preferred: number, taken: number[]): number {
  const busy = occurrences(plan, day, day + DAY, NO_CALENDARS).filter((o) => !o.allDay && o.availability !== 'free')
  const free = (s: number) =>
    !busy.some((o) => o.s < s + REVIEW_LENGTH && s < o.e) && !taken.some((t) => t < s + REVIEW_LENGTH && s < t + STEP)
  const from = Math.max(EARLIEST, Math.min(preferred, LATEST - REVIEW_LENGTH))
  for (let at = from; at + REVIEW_LENGTH <= LATEST; at += STEP) if (free(day + at)) return day + at
  for (let at = from - STEP; at >= EARLIEST; at -= STEP) if (free(day + at)) return day + at
  return day + from
}

/**
 * The modules that were just finished and have no reviews yet, each with three short review sessions on days 1,
 * 3 and 7 from today, in the module's calendar. A review takes the first free half hour of its day, looked for
 * from the hour the module's sessions used to end; a day off is skipped. Reviews are sessions like any other:
 * they count toward the weekly budget and can be marked done.
 */
export function reviewOffers(plan: Plan, now: number): ReviewOffer[] {
  const today = startOfDay(now)
  const modules = new Map<string, PlanEvent[]>()
  for (const e of plan.events) {
    if (!isSession(e) || e.kind === 'review') continue
    const key = `${e.calendar}\n${topicOf(e)}`
    modules.set(key, [...(modules.get(key) ?? []), e])
  }
  const reviewed = new Set(plan.events.filter((e) => e.kind === 'review').map((e) => `${e.calendar}\n${topicOf(e)}`))

  const offers: ReviewOffer[] = []
  for (const [key, sessions] of modules) {
    const last = sessions.reduce((latest, e) => (e.end > latest.end ? e : latest))
    const module = topicOf(last)
    // A module whose sessions were all skipped was not studied: there is nothing to review.
    if (!sessions.every((e) => e.done) || !sessions.some(isDone)) continue
    if (parseLocal(last.end) < today - OFFER_FOR) continue
    if (reviewed.has(`${last.calendar}\n${reviewPrefix(module)}`)) continue

    const preferred = endHour(last)
    const taken: number[] = []
    const blocked = blockedDays(plan, last.calendar)
    const reviews = REVIEW_GAPS.map((gap, i): NewEvent => {
      let day = today + gap * DAY
      while (blocked.has(ymd(day))) day += DAY
      const start = freeSlot(plan, day, preferred, taken)
      taken.push(start)
      return reviewOf(last, module, start, ` (${i + 1}/${REVIEW_GAPS.length})`)
    })
    offers.push({ key, calendar: last.calendar, title: module, reviews })
  }
  return offers
}
