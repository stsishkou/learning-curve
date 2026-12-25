import type { NotesView } from '@lc/plan-service'
import type { PlannerNotesSource } from '@lc/planner'

import {
  appendNote,
  applyNotesImport,
  getDeletedNotes,
  getNoteVersions,
  previewNotesImport,
  recallQuestion,
  restoreNote,
  saveNote,
} from '#/server/notes'

/**
 * The owner's session notes as the planner reaches them: the server functions over `NotesService`, and the export
 * route for the archive. Absent for anyone who has none and may write none. `reload` reads the page's data again,
 * after an import changed many notes at once.
 */
export function notesSource(view: NotesView, reload: () => Promise<void>): PlannerNotesSource | undefined {
  if (!view.canWrite && !view.notes.length) return undefined
  return {
    notes: view.notes,
    canWrite: view.canWrite,
    save: (key, markdown, revision) => saveNote({ data: { key, markdown, revision } }),
    append: (uid, section, text, locale) => appendNote({ data: { uid, section, text, locale } }),
    recall: (uid, key, question, verdict) => recallQuestion({ data: { uid, key, question, verdict } }),
    exportUrl: '/api/notes-export',
    previewImport: (files) => previewNotesImport({ data: files }),
    versions: (key) => getNoteVersions({ data: key }),
    deleted: () => getDeletedNotes(),
    restore: (key, revision) => restoreNote({ data: { key, revision } }),
    applyImport: async (files) => {
      const rows = await applyNotesImport({ data: files })
      await reload()
      return rows
    },
  }
}
