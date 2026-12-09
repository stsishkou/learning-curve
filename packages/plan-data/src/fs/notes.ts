import { mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import type { UserId } from '@lc/plan-domain'
import { NOTES_VERSION, parseNotes, type SessionNote } from '@lc/plan-domain/notes'
import { fail, LOCAL_OWNER, ok, type NotesStore } from '@lc/plan-service'

import { writeJsonAtomic } from './files'

const notesFile = (dir: string, owner: UserId): string =>
  owner === LOCAL_OWNER ? join(dir, 'notes.json') : join(dir, 'people', owner, 'notes.json')

/** A file that is missing, empty or broken holds no notes, rather than failing every call. */
function readNotes(file: string): SessionNote[] {
  try {
    return parseNotes(JSON.parse(readFileSync(file, 'utf8')))
  } catch {
    return []
  }
}

function store(file: string, notes: readonly SessionNote[]): void {
  mkdirSync(dirname(file), { recursive: true })
  const sorted = notes.toSorted((a, b) => a.key.localeCompare(b.key))
  writeJsonAtomic(file, { version: NOTES_VERSION, notes: sorted })
}

/**
 * Each person's session notes in `notes.json`: `LOCAL_OWNER`'s in the data directory, anyone else's in
 * `people/<owner>/`. Never committed: it is the person's own writing, and changes with every save.
 *
 * Beyond the port: the file is replaced by a rename. The revision is compared and the file written in one turn of
 * this process, which is the only writer: the web server holds the notes, the MCP server only reads them.
 */
export function createFsNotes(dir: string): NotesStore {
  return {
    read: (owner) => Promise.resolve(readNotes(notesFile(dir, owner))),
    write: (owner, note, expected) => {
      const file = notesFile(dir, owner)
      const notes = readNotes(file)
      if ((notes.find((n) => n.key === note.key)?.revision ?? 0) !== expected) return Promise.resolve(fail('conflict'))
      store(file, [...notes.filter((n) => n.key !== note.key), note])
      return Promise.resolve(ok(undefined))
    },
    remove: (owner, key, expected) => {
      const file = notesFile(dir, owner)
      const notes = readNotes(file)
      if ((notes.find((n) => n.key === key)?.revision ?? 0) !== expected) return Promise.resolve(fail('conflict'))
      store(
        file,
        notes.filter((n) => n.key !== key),
      )
      return Promise.resolve(ok(undefined))
    },
  }
}
