import { isSession, topicOf, type Plan, type PlanEvent } from '../core'
import { noteKeyOf, type SessionNote } from './note'
import { sectionOf, type NoteSection } from './sections'

const byStart = (a: PlanEvent, b: PlanEvent) => a.start.localeCompare(b.start)

// A review is titled `Повтор: <module> (i/3)`, after the course when a calendar names it: `HF — Повтор: …`.
const REVIEW = /^((?:[^—]+— )?)Повтор: /

/** The module a session belongs to: its topic, and for a review the topic it reviews. */
export const moduleOf = (e: Pick<PlanEvent, 'title'>): string => topicOf(e).replace(REVIEW, '$1')

/**
 * The note keys of the sessions connected to `uid`, in the order their first sittings start: every session of its
 * module in its calendar (the parts of a topic, each split session once, and the module's reviews). A lone session
 * is connected to itself; what is no session, to nothing.
 */
export function connectedKeys(plan: Plan, uid: string): string[] {
  const event = plan.events.find((e) => e.uid === uid)
  if (!event || !isSession(event)) return []
  const module = moduleOf(event)
  const keys: string[] = []
  for (const e of plan.events.filter((o) => isSession(o) && o.calendar === event.calendar).toSorted(byStart)) {
    if (moduleOf(e) !== module) continue
    const key = noteKeyOf(e)
    if (!keys.includes(key)) keys.push(key)
  }
  return keys
}

/** The session a note key names: its root, or its earliest sitting once the root is gone. */
export function sessionOfKey(plan: Plan, key: string): PlanEvent | null {
  return (
    plan.events.find((e) => e.uid === key) ??
    plan.events
      .filter((e) => e.from === key)
      .toSorted(byStart)
      .at(0) ??
    null
  )
}

/** What the last part left for this one: where it said to start, and which session said it. */
export interface LastTime {
  key: string
  title: string
  start: string
  /** The Next section of that session's note */
  text: string
}

/** The Next section of the latest connected session before `uid`'s that has one; null when none does. */
export function fromLastTime(plan: Plan, notes: ReadonlyMap<string, SessionNote>, uid: string): LastTime | null {
  const event = plan.events.find((e) => e.uid === uid)
  if (!event) return null
  const keys = connectedKeys(plan, uid)
  for (let i = keys.indexOf(noteKeyOf(event)) - 1; i >= 0; i -= 1) {
    const key = keys[i]
    const note = key === undefined ? undefined : notes.get(key)
    const text = note ? sectionOf(note.markdown, 'next') : ''
    const session = key === undefined ? null : sessionOfKey(plan, key)
    if (key !== undefined && text && session) return { key, title: session.title, start: session.start, text }
  }
  return null
}

/**
 * The section the one line asked for after Finish goes into: Next while a later part of the module is still to come,
 * Key notes at its last part, a review included, which nothing of the module follows but reviews. Null for what is
 * no session.
 */
export function afterFinish(plan: Plan, uid: string): Extract<NoteSection, 'next' | 'key'> | null {
  const event = plan.events.find((e) => e.uid === uid)
  const keys = connectedKeys(plan, uid)
  if (!event || !keys.length) return null
  const later = keys.slice(keys.indexOf(noteKeyOf(event)) + 1)
  return later.some((key) => sessionOfKey(plan, key)?.kind !== 'review') ? 'next' : 'key'
}
