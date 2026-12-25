import { isRecord } from './edits'
import { parseStoredFile } from './library'
import { isPlan } from './types'

/** The version of the archive's layout; a reader refuses one it does not know. */
export const BACKUP_FORMAT = 1

/** The text of each file a backup holds, by name: `edits.json`, `library/<id>.json`. */
export type BackupFiles = Readonly<Record<string, string>>

/** What a backup says of itself, in its `manifest.json`. */
export interface BackupManifest {
  readonly format: number
  /** When it was made, an ISO instant */
  readonly created: string
  /** The commit of the app that made it, when the host knew it */
  readonly app: string | null
  /** The names of its files */
  readonly files: readonly string[]
}

/** What a file of a backup is, for a list to say so. */
export type BackupKind = 'plan' | 'edits' | 'history' | 'notes' | 'versions' | 'focus' | 'library'

const FIXED: Readonly<Record<string, BackupKind>> = {
  'plan.json': 'plan',
  'edits.json': 'edits',
  'history.json': 'history',
  'notes.json': 'notes',
  'note-versions.json': 'versions',
  'focus.json': 'focus',
}

// A plan file's id becomes a file name: nothing but these characters may reach a disk.
const LIBRARY_FILE = /^library\/[a-z0-9][a-z0-9-]{0,60}\.json$/

/**
 * What a name in a backup is, or null when it is none of the data a backup holds. The calendar sign-ins (`local.json`),
 * what is read from the apps (`account-calendars.json`), their sync state (`sync.json`) and the addresses given to
 * others (`shares.json`) are never in one: they hold secrets, or only mean something beside those.
 */
export function backupKind(name: string): BackupKind | null {
  return FIXED[name] ?? (LIBRARY_FILE.test(name) ? 'library' : null)
}

/** The manifest of a backup of `files`, made at `created`. */
export function backupManifest(created: string, app: string | null, files: BackupFiles): BackupManifest {
  return { format: BACKUP_FORMAT, created, app, files: Object.keys(files).toSorted() }
}

/** A backup read from outside and found whole, or why it is not. */
export type ParsedBackup =
  | { readonly ok: true; readonly manifest: BackupManifest; readonly files: BackupFiles }
  | { readonly ok: false; readonly message: string }

const bad = (message: string): ParsedBackup => ({ ok: false, message })

function jsonOf(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/** Why a file's content is not what its name says, or null. */
function problemWith(name: string, kind: BackupKind, text: string): string | null {
  const value = jsonOf(text)
  if (value === undefined) return `${name} is not JSON`
  if (kind === 'plan') return isPlan(value) ? null : `${name} is not a plan`
  if (kind === 'library') return parseStoredFile(value) ? null : `${name} is not a plan file`
  return isRecord(value) || Array.isArray(value) ? null : `${name} holds neither an object nor a list`
}

/**
 * Reads a backup from its manifest and files as the outside gave them, untrusted: the format must be one this
 * version knows, the manifest must name exactly the files there are, and every file must be one a backup holds and
 * read as what its name says. Nothing of a backup that fails is used.
 */
export function parseBackup(manifest: unknown, files: BackupFiles): ParsedBackup {
  if (!isRecord(manifest)) return bad('The manifest is missing or unreadable')
  const { format, created, app, files: listed } = manifest
  if (typeof format !== 'number' || !Number.isInteger(format) || format < 1) return bad('The manifest has no format')
  if (format > BACKUP_FORMAT) return bad('This backup is from a newer version of the planner')
  if (typeof created !== 'string' || Number.isNaN(Date.parse(created))) return bad('The manifest has no date')
  if (!Array.isArray(listed) || !listed.every((name): name is string => typeof name === 'string')) {
    return bad('The manifest does not list its files')
  }
  const names = Object.keys(files).toSorted()
  if (listed.toSorted().join('\n') !== names.join('\n')) return bad('The files are not the ones the manifest lists')
  for (const name of names) {
    const kind = backupKind(name)
    if (kind === null) return bad(`${name} is not data a backup holds`)
    const problem = problemWith(name, kind, files[name] ?? '')
    if (problem) return bad(problem)
  }
  return { ok: true, manifest: { format, created, app: typeof app === 'string' ? app : null, files: names }, files }
}

/** What restoring does to one file. */
export type BackupStatus = 'new' | 'replaced' | 'same' | 'removed'

export interface BackupRow {
  readonly name: string
  readonly kind: BackupKind
  readonly status: BackupStatus
  /** Its size in the backup, in bytes; 0 for a file the restore removes */
  readonly backed: number
  /** Its size now, in bytes; 0 for a file that is not there */
  readonly now: number
}

/** What a backup holds and what restoring it would do, for a person to confirm. */
export interface BackupPreview {
  readonly created: string
  readonly app: string | null
  readonly rows: readonly BackupRow[]
}

/** The order a list shows them in: the plan first, the plan files last. */
const ORDER: readonly BackupKind[] = ['plan', 'edits', 'history', 'notes', 'versions', 'focus', 'library']

const bytes = (text: string): number => new TextEncoder().encode(text).length

/**
 * What restoring `backup` over `now` does, file by file: a file the backup holds is new, replaced or the same, and a
 * file that is there now and not in the backup is removed, since a restore leaves exactly what the backup held.
 */
export function backupPreview(manifest: BackupManifest, backup: BackupFiles, now: BackupFiles): BackupPreview {
  const names = [...new Set([...Object.keys(backup), ...Object.keys(now)])].toSorted()
  const rows = names.flatMap((name): BackupRow[] => {
    const kind = backupKind(name)
    if (kind === null) return []
    const [backed, current] = [backup[name], now[name]]
    const status: BackupStatus =
      backed === undefined ? 'removed' : current === undefined ? 'new' : backed === current ? 'same' : 'replaced'
    return [{ name, kind, status, backed: bytes(backed ?? ''), now: bytes(current ?? '') }]
  })
  rows.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))
  return { created: manifest.created, app: manifest.app, rows }
}

/** Whether `value`, read from the server's answer, is a preview. */
export function isBackupPreview(value: unknown): value is BackupPreview {
  return (
    isRecord(value) &&
    typeof value.created === 'string' &&
    Array.isArray(value.rows) &&
    value.rows.every((row) => isRecord(row) && typeof row.name === 'string' && backupKind(row.name) !== null)
  )
}
