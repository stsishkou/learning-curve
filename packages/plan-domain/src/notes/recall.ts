import { isSession, toLocalString, toMinsk, type Plan, type PlanEvent } from '../core'
import { moduleOf, sessionOfKey } from './connected'
import { noteKeyOf, type RecallMark, type SessionNote } from './note'
import { endsSection, headingAt, type NoteSection } from './sections'

/** A question a note holds, and the answer written under it, if there is one. */
export interface NoteQuestion {
  /** The question without its marker: its identity, whitespace collapsed */
  id: string
  text: string
  /** Markdown; null when none is written */
  answer: string | null
}

const ITEM = /^(?:[-*+]\s+)?(.*)$/
const INDENTED = /^(?: {2,}|\t)\S/
const ARROW = /^(?:→|->)\s*/

export const questionId = (text: string): string => text.trim().replaceAll(/\s+/g, ' ')

/**
 * The questions of a note: every top-level item under the Questions heading, and anywhere else an item that starts
 * with `?`. The answer is the indented lines under it, or the next line after an arrow, `→`.
 */
export function questionsOf(markdown: string): NoteQuestion[] {
  const found: NoteQuestion[] = []
  const answers: string[][] = []
  let section: NoteSection | null = null
  let open = false
  for (const line of markdown.replaceAll(/\r\n?/g, '\n').split('\n')) {
    if (endsSection(line)) {
      section = headingAt(line)?.section ?? null
      open = false
      continue
    }
    if (!line.trim() || /^#{3,6}\s/.test(line)) {
      open = false
      continue
    }
    const last = answers.at(-1)
    if (open && last && INDENTED.test(line)) {
      last.push(line.trim().replace(ARROW, ''))
      continue
    }
    const body = (ITEM.exec(line)?.[1] ?? '').trim()
    if (open && last && ARROW.test(body)) {
      last.push(body.replace(ARROW, ''))
      continue
    }
    if (ARROW.test(body)) continue
    const marked = body.startsWith('?')
    const text = questionId(marked ? body.slice(1) : body)
    open = text !== '' && (marked || section === 'questions') && !/^\s/.test(line)
    if (open) {
      found.push({ id: text, text, answer: null })
      answers.push([])
    }
  }
  return found.map((q, i) => {
    const answer = (answers[i] ?? []).join('\n').trim()
    return { ...q, answer: answer || null }
  })
}

/** What a session's brief shows of a question: where it was written, and how it was answered here, if it was. */
export interface RecallItem extends NoteQuestion {
  /** The note's key */
  key: string
  /** The session whose note holds it, and when that session starts */
  from: string
  start: string
  /** How it was answered in this very session */
  answered: RecallMark['verdict'] | null
}

const byStart = (a: PlanEvent, b: PlanEvent) => a.start.localeCompare(b.start)
const maxOf = (a: string, b: string) => (a.localeCompare(b) >= 0 ? a : b)

/**
 * The open questions the session `uid` brings back, from notes of its own calendar written before it.
 *
 * A review of a module brings those of that module's notes; a question not yet got rests where it was got and
 * returns at a later review, and a question got at or after the module's last review is retired. A question still
 * open when the module's reviews are over comes back once more, in the first session of the course after its last
 * review (or after the note was last edited, if later), and rests. The calendar's own sessions are the spacing: a
 * session skipped loses nothing, and nothing is counted anywhere.
 */
export function recallFor(plan: Plan, notes: ReadonlyMap<string, SessionNote>, uid: string): RecallItem[] {
  const event = plan.events.find((e) => e.uid === uid)
  if (!event || !isSession(event)) return []
  const own = noteKeyOf(event)
  const sessions = plan.events.filter((e) => isSession(e) && e.calendar === event.calendar).toSorted(byStart)
  const items: RecallItem[] = []
  for (const [key, note] of notes) {
    if (key === own) continue
    const source = sessionOfKey(plan, key)
    if (!source || !isSession(source) || source.calendar !== event.calendar || source.start >= event.start) continue
    const module = moduleOf(source)
    const sittings = sessions.filter((e) => noteKeyOf(e) === key)
    let last = sittings.reduce((at, e) => maxOf(at, e.start), source.start)
    const reviews = sessions.filter((e) => e.kind === 'review' && moduleOf(e) === module)
    for (const r of reviews) last = maxOf(last, r.start)
    const review = event.kind === 'review' && moduleOf(event) === module
    if (!review) {
      const anchor = maxOf(last, toLocalString(toMinsk(Date.parse(note.updated))))
      const next = sessions.find((e) => e.start > anchor && noteKeyOf(e) !== key)
      if (!next || noteKeyOf(next) !== own) continue
    }
    for (const q of questionsOf(note.markdown)) {
      const marks: Readonly<Record<string, RecallMark | undefined>> = note.recall ?? {}
      const mark = marks[q.id]
      if (mark && mark.at !== event.start) {
        if (mark.at > event.start) continue
        if (mark.verdict === 'got' && mark.at >= last) continue
      }
      items.push({
        ...q,
        key,
        from: source.title,
        start: source.start,
        answered: mark?.at === event.start ? mark.verdict : null,
      })
    }
  }
  return items.toSorted((a, b) => a.start.localeCompare(b.start))
}

/** `note` with the question `id` marked as answered in the session that starts at `at`. */
export function withRecall(note: SessionNote, id: string, mark: RecallMark): SessionNote {
  return { ...note, recall: { ...note.recall, [id]: mark } }
}

/** The marks of questions the text still holds: an edited question starts again. */
export function keptRecall(
  markdown: string,
  recall: SessionNote['recall'],
): { recall: NonNullable<SessionNote['recall']> } | Record<string, never> {
  if (!recall) return {}
  const ids = new Set(questionsOf(markdown).map((q) => q.id))
  const kept = Object.fromEntries(Object.entries(recall).filter(([id]) => ids.has(id)))
  return Object.keys(kept).length ? { recall: kept } : {}
}
