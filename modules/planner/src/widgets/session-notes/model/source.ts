import type { ImportRow, IncomingFile, NoteLocale, NoteSection, SessionNote } from '@lc/plan-domain/notes'

/** What a save answers: the note as stored (null once blank text took it away), or the note that won meanwhile. */
export type NoteSaved = { ok: true; note: SessionNote | null } | { ok: false; note: SessionNote | null }

/** The person's notes as the host keeps them; a host without notes passes none and the page shows none. */
export interface NotesSource {
  /** Every note the host read for the page */
  notes: readonly SessionNote[]
  /** false where they are read only: the page offers no editor, no line to add and no import */
  canWrite: boolean
  /** Stores a whole note over the revision it was read at (0 for a new one) */
  save: (key: string, markdown: string, revision: number) => Promise<NoteSaved>
  /** Adds one line to the note of the session `uid` belongs to; the host puts it where it goes */
  append: (uid: string, section: NoteSection, text: string, locale: NoteLocale) => Promise<SessionNote>
  /** Where the archive of every note downloads from; absent where the host offers none */
  exportUrl?: string | undefined
  /** What importing the files would do, changing nothing */
  previewImport: (files: IncomingFile[]) => Promise<ImportRow[]>
  /** Stores each new or changed file as its session's note; the host reads the notes again afterwards */
  applyImport: (files: IncomingFile[]) => Promise<ImportRow[]>
}
