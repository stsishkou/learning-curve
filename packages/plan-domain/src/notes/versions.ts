import { DAY } from '../core/dates'
import { isRecord } from '../core/edits'
import { NOTE_MAX_LENGTH, type SessionNote } from './note'

/**
 * A text a note had, kept when a write replaced it. `updated` and `revision` are the text's own, from when it was the
 * note; `kept` is the instant it stopped being the note. A version is named by its `key` and `revision`: a revision
 * of a note is kept once at most.
 */
export interface NoteVersion extends SessionNote {
  /** ISO instant */
  kept: string
  /** The text the note had when it was cleared: while the note is gone, it is in Deleted notes */
  cleared?: true
}

/** A cleared note while it can still be restored. */
export interface DeletedNote {
  version: NoteVersion
  /** Days until it is gone for good, at least 1 */
  daysLeft: number
}

/**
 * How a write keeps the text it replaces: a save only when the newest version of the note is `VERSION_GAP_MS` old,
 * a restore or an import that replaces always, so it can be undone, and a clear always, as the note's bin.
 */
export type KeepHow = 'save' | 'force' | 'clear'

/** The least time between two versions a save keeps */
export const VERSION_GAP_MS = 5 * 60_000
/** How long a version, and so a cleared note, is kept */
export const VERSION_DAYS = 30
/** The most versions of one note */
export const VERSIONS_PER_NOTE = 60
/** The most bytes of text, in UTF-8, of all versions together, so the file never grows like the plan's history */
export const VERSIONS_MAX_BYTES = 2 * 1024 * 1024
/** The version of the stored file of versions */
export const NOTE_VERSIONS_VERSION = 1

const keptAt = (v: NoteVersion) => Date.parse(v.kept)
// Of two kept in one millisecond, the later revision is the newer.
const oldestFirst = (a: NoteVersion, b: NoteVersion) => keptAt(a) - keptAt(b) || a.revision - b.revision
const newestFirst = (a: NoteVersion, b: NoteVersion) => oldestFirst(b, a)
const isLive = (v: NoteVersion, now: number) => keptAt(v) + VERSION_DAYS * DAY > now

/** The versions not yet 30 days old, oldest first. */
const liveVersions = (versions: readonly NoteVersion[], now: number): NoteVersion[] =>
  versions.filter((v) => isLive(v, now)).toSorted(oldestFirst)

/** The length of `text` in UTF-8, counted without encoding it. */
function utf8Length(text: string): number {
  let bytes = 0
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i)
    // A surrogate pair is one 4-byte character: 2 bytes for each half.
    bytes += code < 0x80 ? 1 : code < 0x800 || (code >= 0xd800 && code < 0xe000) ? 2 : 3
  }
  return bytes
}

/** Drops the oldest versions of a note past `VERSIONS_PER_NOTE`, then the oldest of all past `VERSIONS_MAX_BYTES`. */
function capped(sorted: readonly NoteVersion[]): NoteVersion[] {
  const perNote = new Map<string, number>()
  const kept = sorted
    .toReversed()
    .filter((v) => {
      const count = (perNote.get(v.key) ?? 0) + 1
      perNote.set(v.key, count)
      return count <= VERSIONS_PER_NOTE
    })
    .toReversed()
  const sizes = kept.map((v) => utf8Length(v.markdown))
  let total = sizes.reduce((sum, size) => sum + size, 0)
  let from = 0
  while (total > VERSIONS_MAX_BYTES && from < kept.length - 1) {
    total -= sizes[from] ?? 0
    from += 1
  }
  return kept.slice(from)
}

/**
 * The versions once `replaced` stopped being its note at `now`, kept as `how` says, with the versions 30 days old
 * dropped and the caps applied; null when that keeps nothing and drops nothing, so the stored versions stay as they
 * are. Blank text is never kept, and a text already kept for the note is kept once, at the latest time.
 */
export function keepVersion(
  versions: readonly NoteVersion[],
  replaced: SessionNote,
  now: number,
  how: KeepHow,
): NoteVersion[] | null {
  const live = liveVersions(versions, now)
  const unchanged = () => {
    const next = capped(live)
    return next.length === versions.length ? null : next
  }
  if (!replaced.markdown.trim()) return unchanged()
  const newest = live.findLast((v) => v.key === replaced.key)
  if (how === 'save' && newest && now - keptAt(newest) < VERSION_GAP_MS) return unchanged()
  if (live.some((v) => v.key === replaced.key && v.revision === replaced.revision)) return unchanged()
  const cleared: { cleared?: true } = how === 'clear' ? { cleared: true } : {}
  const { key, markdown, created, updated, revision } = replaced
  const others = live.filter((v) => v.key !== key || v.markdown !== markdown)
  return capped([
    ...others,
    { key, markdown, created, updated, revision, kept: new Date(now).toISOString(), ...cleared },
  ])
}

/** The versions of the note `key` not yet 30 days old, newest first. */
export const versionsOf = (versions: readonly NoteVersion[], key: string, now: number): NoteVersion[] =>
  versions.filter((v) => v.key === key && isLive(v, now)).toSorted(newestFirst)

/**
 * The notes that are gone and can still be restored, the most recently deleted first: per key with no stored note,
 * its newest version when a clear kept it.
 */
export function deletedNotes(
  versions: readonly NoteVersion[],
  notes: readonly SessionNote[],
  now: number,
): DeletedNote[] {
  const stored = new Set(notes.map((n) => n.key))
  const newest = new Map<string, NoteVersion>()
  for (const v of liveVersions(versions, now)) newest.set(v.key, v)
  return [...newest.values()]
    .filter((v) => v.cleared && !stored.has(v.key))
    .toSorted(newestFirst)
    .map((version) => ({
      version,
      daysLeft: Math.max(1, Math.ceil((keptAt(version) + VERSION_DAYS * DAY - now) / DAY)),
    }))
}

/** The highest revision a version of `key` had: a note written again goes on from it, 0 when there is none. */
export const lastRevision = (versions: readonly NoteVersion[], key: string): number =>
  versions.reduce((most, v) => (v.key === key ? Math.max(most, v.revision) : most), 0)

const linesOf = (markdown: string) =>
  markdown
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

/** How many non-blank lines of `markdown` the text `current` lacks, a line counted as often as it is missing. */
export function linesGone(markdown: string, current: string): number {
  const left = new Map<string, number>()
  for (const line of linesOf(current)) left.set(line, (left.get(line) ?? 0) + 1)
  let gone = 0
  for (const line of linesOf(markdown)) {
    const count = left.get(line) ?? 0
    if (count) left.set(line, count - 1)
    else gone += 1
  }
  return gone
}

const isInstant = (value: unknown): value is string => typeof value === 'string' && !Number.isNaN(Date.parse(value))

function readVersion(raw: unknown): NoteVersion | null {
  if (!isRecord(raw)) return null
  const { key, markdown, created, updated, revision, kept, cleared } = raw
  if (typeof key !== 'string' || !key || typeof markdown !== 'string') return null
  if (typeof created !== 'string' || typeof updated !== 'string' || !isInstant(kept)) return null
  if (typeof revision !== 'number' || !Number.isInteger(revision) || revision < 1) return null
  const mark: { cleared?: true } = cleared === true ? { cleared: true } : {}
  return { key, markdown: markdown.slice(0, NOTE_MAX_LENGTH), created, updated, revision, kept, ...mark }
}

/** The versions of a stored file, `{ version, versions }`; an entry that cannot be read is dropped, not fatal. */
export function parseNoteVersions(raw: unknown): NoteVersion[] {
  if (!isRecord(raw) || !Array.isArray(raw.versions)) return []
  return raw.versions.flatMap((entry) => {
    const version = readVersion(entry)
    return version ? [version] : []
  })
}
