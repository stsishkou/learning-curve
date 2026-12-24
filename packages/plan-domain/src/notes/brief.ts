import { earlyEnd, isSession, sessionBrief, type Plan, type PlanEvent, type SessionBrief } from '../core'
import { connectedKeys, moduleOf, sessionOfKey, type LastTime } from './connected'
import { noteKeyOf, type SessionNote } from './note'
import { recallFor, type RecallItem } from './recall'
import { sectionOf, type NoteSection } from './sections'

/** At most this many questions stand in a brief: the rest wait, nothing counts them (LOOP-prep-questions) */
export const PREP_QUESTIONS = 3
const EXCERPT_LINES = 5
const EXCERPT_CHARS = 400

/** What a session says before it starts: its text, what its course's last note said and the questions that belong first. */
export interface SessionPrep {
  uid: string
  brief: SessionBrief
  last: LastTime | null
  questions: RecallItem[]
}

// What a person wrote to their next self comes first, then what they took from the session, then what they did.
const EXCERPT_FROM: readonly NoteSection[] = ['next', 'key', 'done']

function excerptOf(markdown: string): string {
  let text = ''
  for (const section of EXCERPT_FROM) {
    text = sectionOf(markdown, section)
    if (text) break
  }
  if (!text) {
    text = markdown
      .split('\n')
      .filter((line) => !/^#{1,6}\s/.test(line))
      .join('\n')
      .trim()
  }
  const lines = text
    .split('\n')
    .filter((line) => line.trim())
    .slice(0, EXCERPT_LINES)
    .join('\n')
  return lines.length > EXCERPT_CHARS ? `${lines.slice(0, EXCERPT_CHARS).trimEnd()}…` : lines
}

/**
 * The newest note of the session's course written before it, the session's module first: the latest earlier session
 * of its module that has a note, else the latest of its course. Its excerpt is its Next, else its Key notes, else
 * its Done, else its text. Null when no earlier session of the course has a note.
 */
export function lastNoteFor(plan: Plan, notes: ReadonlyMap<string, SessionNote>, uid: string): LastTime | null {
  const event = plan.events.find((e) => e.uid === uid)
  if (!event || !isSession(event)) return null
  const own = noteKeyOf(event)
  const module = moduleOf(event)
  const found: { session: PlanEvent; note: SessionNote; same: boolean }[] = []
  for (const [key, note] of notes) {
    if (key === own || !note.markdown.trim()) continue
    const session = sessionOfKey(plan, key)
    if (!session || !isSession(session) || session.calendar !== event.calendar || session.start >= event.start) continue
    found.push({ session, note, same: moduleOf(session) === module })
  }
  const best = found
    .toSorted((a, b) => Number(b.same) - Number(a.same) || b.session.start.localeCompare(a.session.start))
    .at(0)
  if (!best) return null
  const text = excerptOf(best.note.markdown)
  if (!text) return null
  return { key: best.note.key, title: best.session.title, start: best.session.start, text }
}

/** The brief of the session `uid`; null for what is no session. */
export function prepFor(plan: Plan, notes: ReadonlyMap<string, SessionNote>, uid: string): SessionPrep | null {
  const event = plan.events.find((e) => e.uid === uid)
  if (!event || !isSession(event)) return null
  return {
    uid,
    brief: sessionBrief(event),
    last: lastNoteFor(plan, notes, uid),
    questions: recallFor(plan, notes, uid).slice(0, PREP_QUESTIONS),
  }
}

/** The questions the debrief chooses from, one for each situation a session ends in */
export type DebriefKind = 'idea' | 'explain' | 'stopped' | 'hardest' | 'resume'

/** The one question asked when a session ends, and the section the answer is filed under */
export interface Debrief {
  kind: DebriefKind
  section: Extract<NoteSection, 'key' | 'next'>
}

const FILED: Readonly<Record<DebriefKind, Debrief['section']>> = {
  idea: 'key',
  explain: 'key',
  stopped: 'next',
  hardest: 'next',
  resume: 'next',
}

const pick = (kind: DebriefKind): Debrief => ({ kind, section: FILED[kind] })

/**
 * The one question to ask when the session `uid` ends, by rule: where it stopped when it was cut or ended early;
 * which of the brief's questions was hardest when it showed some (never in quiet mode, which has no word of
 * difficulty); what could be explained at the last part of a module; the one idea of its first part; else where to
 * start next time. Null for what is no session.
 */
export function debriefFor(plan: Plan, notes: ReadonlyMap<string, SessionNote>, uid: string): Debrief | null {
  const event = plan.events.find((e) => e.uid === uid)
  if (!event || !isSession(event)) return null
  if (event.unfinished === true || earlyEnd(event) !== null) return pick('stopped')
  if (plan.meta.quiet !== true && prepFor(plan, notes, uid)?.questions.length) return pick('hardest')
  const keys = connectedKeys(plan, uid)
  const at = keys.indexOf(noteKeyOf(event))
  const later = keys.slice(at + 1).some((key) => sessionOfKey(plan, key)?.kind !== 'review')
  if (!later) return pick('explain')
  return pick(at === 0 ? 'idea' : 'resume')
}
