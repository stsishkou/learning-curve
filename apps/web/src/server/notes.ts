import { nowMinsk } from '@lc/plan-domain'
import {
  parseIncomingFiles,
  parseNoteAppend,
  parseNoteKey,
  parseNoteRecall,
  parseNoteRestore,
  parseNoteSave,
  type DeletedNote,
  type ImportRow,
  type KnowledgeTopic,
  type NoteVersion,
  type SessionNote,
} from '@lc/plan-domain/notes'
import type { NotesView } from '@lc/plan-service'
import { createServerFn } from '@tanstack/react-start'

import { actorOf } from './actor'
import { unwrap } from './respond'
import { services } from './services'

/** What a save answers: the note as stored, or, when it moved meanwhile, the note that won. */
export type NoteSaved = { ok: true; note: SessionNote | null } | { ok: false; note: SessionNote | null }

/** Every note of the plan's owner and whether the caller may change them. */
export const getNotes = createServerFn({ method: 'GET' }).handler(async (): Promise<NotesView> =>
  unwrap(await services.notes.list(actorOf())),
)

/** How solid every topic of every course stands now, read from the plan and the owner's notes. */
export const getKnowledge = createServerFn({ method: 'GET' }).handler(async (): Promise<KnowledgeTopic[]> =>
  unwrap(await services.notes.knowledge(actorOf(), nowMinsk())),
)

/** Stores a whole note over the revision it was read at; a conflict is an answer, not an error. */
export const saveNote = createServerFn({ method: 'POST' })
  .validator(parseNoteSave)
  .handler(async ({ data }): Promise<NoteSaved> => {
    const actor = actorOf()
    const saved = await services.notes.save(actor, data.key, data.markdown, data.revision)
    if (saved.ok) return { ok: true, note: saved.value }
    if (saved.error.kind !== 'conflict') return unwrap(saved)
    return { ok: false, note: unwrap(await services.notes.get(actor, data.key)) }
  })

/** Adds one line to the note of the session `uid` belongs to. */
export const appendNote = createServerFn({ method: 'POST' })
  .validator(parseNoteAppend)
  .handler(async ({ data }): Promise<SessionNote> => {
    const { uid, section, text, title, locale } = data
    return unwrap(await services.notes.append(actorOf(), uid, section, text, { title, locale }))
  })

/** Marks a question brought back in a session as got or again, in the note that holds it. */
export const recallQuestion = createServerFn({ method: 'POST' })
  .validator(parseNoteRecall)
  .handler(async ({ data }): Promise<SessionNote> => unwrap(await services.notes.recall(actorOf(), data)))

/** What importing the files would do, changing nothing. */
export const previewNotesImport = createServerFn({ method: 'POST' })
  .validator(parseIncomingFiles)
  .handler(async ({ data }): Promise<ImportRow[]> => unwrap(await services.notes.previewImport(actorOf(), data)))

/** The versions of a note, newest first. */
export const getNoteVersions = createServerFn({ method: 'GET' })
  .validator(parseNoteKey)
  .handler(async ({ data }): Promise<NoteVersion[]> => unwrap(await services.notes.versions(actorOf(), data)))

/** The cleared notes that can still be restored. */
export const getDeletedNotes = createServerFn({ method: 'GET' }).handler(async (): Promise<DeletedNote[]> =>
  unwrap(await services.notes.deleted(actorOf())),
)

/** Makes a version the note's text again, keeping what it replaces as a version. */
export const restoreNote = createServerFn({ method: 'POST' })
  .validator(parseNoteRestore)
  .handler(async ({ data }): Promise<SessionNote> =>
    unwrap(await services.notes.restore(actorOf(), data.key, data.revision)),
  )

/** Does with each file what its row says: adds it under a divider, replaces the note, or skips it. */
export const applyNotesImport = createServerFn({ method: 'POST' })
  .validator(parseIncomingFiles)
  .handler(async ({ data }): Promise<ImportRow[]> => unwrap(await services.notes.applyImport(actorOf(), data)))
