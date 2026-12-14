import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import type { UserId } from '@lc/plan-domain'
import {
  NOTE_VERSIONS_VERSION,
  NOTES_VERSION,
  parseNotes,
  parseNoteVersions,
  type NoteVersion,
  type SessionNote,
} from '@lc/plan-domain/notes'
import { fail, LOCAL_OWNER, ok, type NotesStore, type Result } from '@lc/plan-service'

import { writeJsonAtomic } from './files'
import { holdLock } from './lock'

const folderOf = (dir: string, owner: UserId): string => (owner === LOCAL_OWNER ? dir : join(dir, 'people', owner))

/** A file that is missing, empty or broken holds nothing, rather than failing every call. */
function readOr<T>(file: string, parse: (raw: unknown) => T[]): T[] {
  try {
    return parse(JSON.parse(readFileSync(file, 'utf8')))
  } catch {
    return []
  }
}

/**
 * `readOr` before a write: a file that cannot be read is copied to `<file>.corrupt` first, since the write replaces it
 * with what was read, which is nothing.
 */
function readToWrite<T>(file: string, parse: (raw: unknown) => T[]): T[] {
  if (!existsSync(file)) return []
  const raw = readFileSync(file, 'utf8')
  try {
    return parse(JSON.parse(raw))
  } catch {
    if (raw.trim()) copyFileSync(file, `${file}.corrupt`)
    return []
  }
}

function store(file: string, value: unknown): void {
  mkdirSync(dirname(file), { recursive: true })
  writeJsonAtomic(file, value)
}

const storeNotes = (file: string, notes: readonly SessionNote[]) =>
  store(file, { version: NOTES_VERSION, notes: notes.toSorted((a, b) => a.key.localeCompare(b.key)) })

/**
 * Each person's session notes in `notes.json` and their versions in `note-versions.json`: `LOCAL_OWNER`'s in the data
 * directory, anyone else's in `people/<owner>/`. Never committed: it is the person's own writing, and changes with
 * every save. The versions have a file of their own so that reading the notes never reads their history.
 *
 * Beyond the port: each file is replaced by a rename. Every write holds `notes.lock` beside them (see `holdLock`)
 * from its read to its rename, because two processes write notes: the web server, and the MCP server adding a line.
 */
export function createFsNotes(dir: string): NotesStore {
  const paths = (owner: UserId) => {
    const folder = folderOf(dir, owner)
    return {
      notes: join(folder, 'notes.json'),
      versions: join(folder, 'note-versions.json'),
      lock: join(folder, 'notes.lock'),
    }
  }

  /** Writes `next` of the notes when the stored revision of `key` is `expected`. */
  const exchange = (owner: UserId, key: string, expected: number, next: (notes: SessionNote[]) => SessionNote[]) => {
    const file = paths(owner)
    return holdLock(file.lock, (): Promise<Result<void, 'conflict'>> => {
      const notes = readToWrite(file.notes, parseNotes)
      if ((notes.find((n) => n.key === key)?.revision ?? 0) !== expected) return Promise.resolve(fail('conflict'))
      storeNotes(file.notes, next(notes))
      return Promise.resolve(ok(undefined))
    })
  }

  return {
    read: (owner) => Promise.resolve(readOr(paths(owner).notes, parseNotes)),
    write: (owner, note, expected) =>
      exchange(owner, note.key, expected, (notes) => [...notes.filter((n) => n.key !== note.key), note]),
    remove: (owner, key, expected) => exchange(owner, key, expected, (notes) => notes.filter((n) => n.key !== key)),
    versions: (owner) => Promise.resolve(readOr(paths(owner).versions, parseNoteVersions)),
    changeVersions: (owner, change) => {
      const file = paths(owner)
      return holdLock(file.lock, () => {
        const versions: NoteVersion[] | null = change(readToWrite(file.versions, parseNoteVersions))
        // Most saves keep no version: the file, up to a few megabytes, is not written again for them.
        if (versions) store(file.versions, { version: NOTE_VERSIONS_VERSION, versions })
        return Promise.resolve()
      })
    },
  }
}
