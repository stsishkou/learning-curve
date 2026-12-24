import { groupKey, type PlanEvent } from '../core'
import { isRecord } from '../core/edits'

/**
 * A person's own Markdown about one session, kept apart from the plan: it is never a `PlanChange`, so it is not a
 * step of the history, and it never goes to a calendar.
 */
export interface SessionNote {
  /** The session's group key: its sittings share one note */
  key: string
  markdown: string
  /** ISO instants */
  created: string
  updated: string
  /** Grows by one with each write; a write names the revision it read */
  revision: number
  /** Where each of its questions stands in a review, by `questionId`; see `recall.ts` */
  recall?: Readonly<Record<string, RecallMark>>
}

/** A question answered in the session that began at `at` (a Minsk local start), and how */
export interface RecallMark {
  at: string
  verdict: 'got' | 'again'
}

/** The longest note kept, in characters */
export const NOTE_MAX_LENGTH = 65_536

/** The version of the stored file of notes */
export const NOTES_VERSION = 1

/** The note a session's text goes into: the one of its session, which every sitting of it shares. */
export const noteKeyOf = (e: PlanEvent): string => groupKey(e)

function readNote(raw: unknown): SessionNote | null {
  if (!isRecord(raw)) return null
  const { key, markdown, created, updated, revision } = raw
  if (typeof key !== 'string' || !key || typeof markdown !== 'string') return null
  if (typeof created !== 'string' || typeof updated !== 'string') return null
  if (typeof revision !== 'number' || !Number.isInteger(revision) || revision < 1) return null
  const recall = readRecall(raw.recall)
  return {
    key,
    markdown: markdown.slice(0, NOTE_MAX_LENGTH),
    created,
    updated,
    revision,
    ...(recall ? { recall } : {}),
  }
}

function readRecall(raw: unknown): Record<string, RecallMark> | null {
  if (!isRecord(raw)) return null
  const marks: Record<string, RecallMark> = {}
  for (const [id, mark] of Object.entries(raw)) {
    if (!isRecord(mark) || typeof mark.at !== 'string') continue
    if (mark.verdict === 'got' || mark.verdict === 'again') marks[id] = { at: mark.at, verdict: mark.verdict }
  }
  return Object.keys(marks).length ? marks : null
}

/** The notes of a stored file, `{ version, notes }`; an entry that cannot be read is dropped, not fatal. */
export function parseNotes(raw: unknown): SessionNote[] {
  if (!isRecord(raw) || !Array.isArray(raw.notes)) return []
  return raw.notes.flatMap((entry) => {
    const note = readNote(entry)
    return note ? [note] : []
  })
}

/** The notes by key; of two with one key, the later revision. */
export function notesByKey(notes: readonly SessionNote[]): Map<string, SessionNote> {
  const byKey = new Map<string, SessionNote>()
  for (const note of notes) {
    const kept = byKey.get(note.key)
    if (!kept || kept.revision < note.revision) byKey.set(note.key, note)
  }
  return byKey
}
