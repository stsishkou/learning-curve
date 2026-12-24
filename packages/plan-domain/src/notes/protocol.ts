import { isRecord } from '../core/edits'
import type { ImportAction, IncomingFile } from './files'
import { NOTE_MAX_LENGTH, parseNotes, type SessionNote } from './note'
import { isNoteLocale, isNoteSection, type NoteLocale, type NoteSection } from './sections'

/** A whole note sent back: its key, its text, and the revision it was read at (0 for a new one). */
export interface NoteSave {
  key: string
  markdown: string
  revision: number
}

/**
 * One line for a session's note, sent by any screen or device: the server finds the note from `uid` (any sitting of
 * the session), reads it as stored, and adds the line, so a device never sends a whole note.
 */
export interface NoteAppend {
  uid: string
  section: NoteSection
  text: string
  /** A link's title, for Resources */
  title?: string | undefined
  /** The language of a heading the note does not have yet */
  locale?: NoteLocale | undefined
}

/** The note of one session as a device reads it. */
export interface SessionNoteView {
  key: string
  /** The session's title */
  title: string
  /** Null while nothing is written, and for anyone but the plan's owner */
  note: SessionNote | null
}

const fields = (input: unknown): Record<string, unknown> => {
  if (!isRecord(input)) throw new Error('A request must be an object')
  return input
}

export function parseNoteSave(input: unknown): NoteSave {
  const { key, markdown, revision } = fields(input)
  if (typeof key !== 'string' || !key) throw new Error('key must name a note')
  if (typeof markdown !== 'string') throw new Error('markdown must be text')
  if (typeof revision !== 'number' || !Number.isInteger(revision) || revision < 0) {
    throw new Error('revision must be a whole number, 0 for a new note')
  }
  return { key, markdown, revision }
}

/** A restore: the note and the revision of the version to bring back. */
export interface NoteRestore {
  key: string
  revision: number
}

/** The key of a note, sent alone or as `{ key }`. */
export function parseNoteKey(input: unknown): string {
  const key = typeof input === 'string' ? input : fields(input).key
  if (typeof key !== 'string' || !key) throw new Error('key must name a note')
  return key
}

export function parseNoteRestore(input: unknown): NoteRestore {
  const { key, revision } = fields(input)
  if (typeof key !== 'string' || !key) throw new Error('key must name a note')
  if (typeof revision !== 'number' || !Number.isInteger(revision) || revision < 1) {
    throw new Error('revision must name a version, a whole number from 1')
  }
  return { key, revision }
}

/** An answer to a question brought back in the session `uid`: the note it was written in, and how it went. */
export interface NoteRecall {
  uid: string
  key: string
  question: string
  verdict: 'got' | 'again'
}

export function parseNoteRecall(input: unknown): NoteRecall {
  const { uid, key, question, verdict } = fields(input)
  if (typeof uid !== 'string' || !uid) throw new Error('uid must name the session the question came back in')
  if (typeof key !== 'string' || !key) throw new Error('key must name a note')
  if (typeof question !== 'string' || !question.trim() || question.length > 2048) {
    throw new Error('question must be the question as written, at most 2048 characters')
  }
  if (verdict !== 'got' && verdict !== 'again') throw new Error('verdict must be got or again')
  return { uid, key, question, verdict }
}

const TITLE_MAX = 512

/** What one import may carry: a file holds a note and its front matter. */
const files = { count: 2000, name: 512, text: 2 * NOTE_MAX_LENGTH } as const

export function parseNoteAppend(input: unknown): NoteAppend {
  const { uid, section, text, title, locale } = fields(input)
  if (typeof uid !== 'string' || !uid) throw new Error('uid must name a session')
  if (!isNoteSection(section)) throw new Error('section must be one of done, key, questions, next, resources')
  if (typeof text !== 'string' || !text.trim() || text.length > NOTE_MAX_LENGTH) {
    throw new Error(`text must be some text, at most ${NOTE_MAX_LENGTH} characters`)
  }
  if (title !== undefined && (typeof title !== 'string' || title.length > TITLE_MAX)) {
    throw new Error(`title must be text of at most ${TITLE_MAX} characters, or left out`)
  }
  if (locale !== undefined && !isNoteLocale(locale)) throw new Error('locale must be ru, en or es, or left out')
  const named = title?.trim()
  return { uid, section, text, ...(named ? { title: named } : {}), ...(locale ? { locale } : {}) }
}

const isImportAction = (value: unknown): value is ImportAction =>
  value === 'add' || value === 'replace' || value === 'skip'

export function parseIncomingFiles(input: unknown): IncomingFile[] {
  if (!Array.isArray(input)) throw new Error('files must be a list of { name, text }')
  if (input.length > files.count) throw new Error(`At most ${files.count} files at once`)
  return input.map((entry: unknown): IncomingFile => {
    const { name, text, action } = fields(entry)
    if (typeof name !== 'string' || !name || name.length > files.name) throw new Error('Each file needs a name')
    if (typeof text !== 'string' || text.length > files.text) {
      throw new Error(`Each file needs its text, at most ${files.text} characters`)
    }
    if (action === undefined) return { name, text }
    if (!isImportAction(action)) throw new Error('action must be add, replace or skip, or left out')
    return { name, text, action }
  })
}

/** An import: the files, and whether to store them or only say what storing them would do. */
export function parseNotesImport(input: unknown): { files: IncomingFile[]; apply: boolean } {
  const { files: list, apply } = fields(input)
  if (apply !== undefined && typeof apply !== 'boolean') throw new Error('apply must be true, false or left out')
  return { files: parseIncomingFiles(list), apply: apply === true }
}

/** A session's note as the server answers it; null when it cannot be read. */
export function parseSessionNoteView(input: unknown): SessionNoteView | null {
  if (!isRecord(input)) return null
  const { key, title, note } = input
  if (typeof key !== 'string' || !key || typeof title !== 'string') return null
  if (note === null) return { key, title, note: null }
  const [read] = parseNotes({ notes: [note] })
  return read ? { key, title, note: read } : null
}
