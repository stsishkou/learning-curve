import { getLocale } from '@lc/i18n/runtime'
import { isNoteLocale, type NoteLocale, type NoteSection, type SessionNote } from '@lc/plan-domain/notes'
import { useMemo, useState } from 'react'

import { mergeNotes, type Written } from './merge'
import type { NoteSaved, NotesSource } from './source'

/** The language a heading the note does not have yet is written in: the page's own. */
export const noteLocale = (): NoteLocale => {
  const locale = getLocale()
  return isNoteLocale(locale) ? locale : 'ru'
}

/** The notes as the page shows them, and how it changes them. */
export interface Notes {
  byKey: ReadonlyMap<string, SessionNote>
  canWrite: boolean
  save: (key: string, markdown: string, revision: number) => Promise<NoteSaved>
  append: (uid: string, section: NoteSection, text: string) => Promise<SessionNote>
  recall: (uid: string, key: string, question: string, verdict: 'got' | 'again') => Promise<SessionNote>
  /** Makes a version the note's text again; absent where the host keeps no versions or they cannot be changed */
  restore?: ((key: string, revision: number) => Promise<SessionNote>) | undefined
  source: NotesSource
}

/**
 * The host's notes with what this page stored since laid over them, so a saved note shows at once without reading
 * every note again. Null where the host keeps no notes.
 */
export function useNotes(source: NotesSource | undefined): Notes | null {
  const [written, setWritten] = useState<Written>(() => new Map())
  const hostNotes = source?.notes
  const byKey = useMemo(() => mergeNotes(hostNotes ?? [], written), [hostNotes, written])
  if (!source) return null
  const keep = (key: string, note: SessionNote | { removed: number }) =>
    setWritten((prev) => new Map(prev).set(key, note))
  const { restore } = source
  return {
    byKey,
    canWrite: source.canWrite,
    source,
    save: async (key, markdown, revision) => {
      const saved = await source.save(key, markdown, revision)
      if (saved.note) keep(key, saved.note)
      else if (saved.ok) keep(key, { removed: revision })
      return saved
    },
    append: async (uid, section, text) => {
      const note = await source.append(uid, section, text, noteLocale())
      keep(note.key, note)
      return note
    },
    recall: async (uid, key, question, verdict) => {
      const note = await source.recall(uid, key, question, verdict)
      keep(note.key, note)
      return note
    },
    ...(restore && source.canWrite
      ? {
          restore: async (key: string, revision: number) => {
            const note = await restore(key, revision)
            keep(note.key, note)
            return note
          },
        }
      : {}),
  }
}
