import {
  DAY,
  isDone,
  isSession,
  isSystemCalendar,
  parseLocal,
  startOfDay,
  topicOf,
  type Plan,
  type PlanEvent,
} from '../core'
import { moduleOf, sessionOfKey } from './connected'
import type { SessionNote } from './note'

/**
 * How solid a topic stands, in words the data can back. `fading` is a statement about what the plan has not brought
 * back, not about what the person has forgotten: nothing here measures memory.
 */
export type KnowledgeState = 'not-started' | 'in-progress' | 'learned' | 'reviewed' | 'shaky' | 'fading'

/**
 * A topic studied and never recalled is `learned` for this long after its last part, then `fading`. It is the window
 * in which the planner still offers the module's first review (`reviewOffers`): once it has closed, nothing in the plan
 * brings the topic back on its own.
 */
export const LEARNED_DAYS = 14

/**
 * A topic recalled (a review session done, or a question of it answered Got it) is `reviewed` for this long after the
 * latest recall, then `fading`. The reviews of the plan stop at the 7-day gap, so a month later nothing is left that
 * would ask for it again. A judgement, not a measurement: it moves no hour and is shown as a date, never a score.
 */
export const REVIEWED_DAYS = 30

/** One topic of one course: its sessions' title without the counter, the same key `moduleOverruns` uses. */
export interface KnowledgeTopic {
  /** The calendar and the title, as `reviewOffers` keys a module */
  key: string
  calendar: string
  title: string
  state: KnowledgeState
  /** Parts of the topic done as planned, of all its parts */
  done: number
  parts: number
  /** Review sessions of it done, of those in the plan */
  reviewsDone: number
  reviews: number
  /** The start of its next review session still to do; null when none is planned */
  nextReview: string | null
  /** Questions of its notes whose last answer was Again */
  again: number
  /** The end of the latest session done, a review included, or the start of the latest answer: Minsk local string */
  touched: string | null
  /** The latest session of it done, a review included: the session whose note is the topic's last */
  last: { uid: string; start: string } | null
}

const latest = (...times: (string | null)[]): string | null =>
  times.reduce<string | null>((at, time) => (time !== null && (at === null || time > at) ? time : at), null)

const byStart = (a: PlanEvent, b: PlanEvent) => a.start.localeCompare(b.start)

const daysSince = (local: string, now: number) => Math.floor((startOfDay(now) - startOfDay(parseLocal(local))) / DAY)

/**
 * Every topic of every course, with how solid it stands now (KNOW-states): from the sessions done and their dates,
 * the reviews of the module done, and the Got it / Again answers kept in the notes. It asks the person for nothing
 * and invents no score. A course the person set aside or finished is read like any other.
 */
export function knowledgeMap(plan: Plan, notes: readonly SessionNote[], now: number): KnowledgeTopic[] {
  const parts = new Map<string, PlanEvent[]>()
  const reviews = new Map<string, PlanEvent[]>()
  for (const e of plan.events) {
    if (!isSession(e) || isSystemCalendar(e.calendar)) continue
    const review = e.kind === 'review'
    const key = `${e.calendar}\n${review ? moduleOf(e) : topicOf(e)}`
    const into = review ? reviews : parts
    into.set(key, [...(into.get(key) ?? []), e])
  }

  const answers = new Map<string, { at: string; verdict: 'got' | 'again' }[]>()
  for (const note of notes) {
    const session = sessionOfKey(plan, note.key)
    if (!session || !isSession(session)) continue
    const key = `${session.calendar}\n${moduleOf(session)}`
    for (const mark of Object.values(note.recall ?? {})) answers.set(key, [...(answers.get(key) ?? []), mark])
  }

  const order = new Map(plan.calendars.map((c, at) => [c.id, at]))
  return [...parts.entries()]
    .map(([key, sessions]) => {
      const [first] = sessions.toSorted(byStart)
      const doneParts = sessions.filter(isDone)
      const recalls = (reviews.get(key) ?? []).toSorted(byStart)
      const doneRecalls = recalls.filter(isDone)
      const marks = answers.get(key) ?? []
      const lastPart = latest(...doneParts.map((e) => e.end))
      const lastRecall = latest(
        ...doneRecalls.map((e) => e.end),
        ...marks.filter((q) => q.verdict === 'got').map((q) => q.at),
      )
      // An Again stands until a review is done after it: that review asked the question once more.
      const lastReview = latest(...doneRecalls.map((e) => e.start))
      const again = marks.filter((q) => q.verdict === 'again' && (lastReview === null || q.at >= lastReview)).length
      const last = [...doneParts, ...doneRecalls].toSorted(byStart).at(-1)
      const complete = doneParts.length > 0 && sessions.every((e) => e.done)
      const topic: KnowledgeTopic = {
        key,
        calendar: first?.calendar ?? '',
        title: first ? topicOf(first) : '',
        state: stateOf({ doneParts: doneParts.length, complete, again, lastPart, lastRecall, now }),
        done: doneParts.length,
        parts: sessions.length,
        reviewsDone: doneRecalls.length,
        reviews: recalls.length,
        nextReview: recalls.find((e) => !e.done)?.start ?? null,
        again,
        touched: latest(lastPart, lastRecall, ...marks.map((q) => q.at)),
        last: last ? { uid: last.uid, start: last.start } : null,
      }
      return { topic, begins: first?.start ?? '' }
    })
    .toSorted(
      (a, b) =>
        (order.get(a.topic.calendar) ?? 0) - (order.get(b.topic.calendar) ?? 0) || a.begins.localeCompare(b.begins),
    )
    .map(({ topic }) => topic)
}

function stateOf(input: {
  doneParts: number
  complete: boolean
  again: number
  lastPart: string | null
  lastRecall: string | null
  now: number
}): KnowledgeState {
  const { doneParts, complete, again, lastPart, lastRecall, now } = input
  if (doneParts === 0) return 'not-started'
  if (!complete || lastPart === null) return 'in-progress'
  if (again > 0) return 'shaky'
  if (lastRecall !== null && lastRecall >= lastPart)
    return daysSince(lastRecall, now) <= REVIEWED_DAYS ? 'reviewed' : 'fading'
  return daysSince(lastPart, now) <= LEARNED_DAYS ? 'learned' : 'fading'
}
