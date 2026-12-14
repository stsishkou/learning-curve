import { courseShort, isSession, type Plan, type PlanEvent } from '../core'
import { sessionOfKey } from './connected'
import { NOTE_MAX_LENGTH, noteKeyOf, notesByKey, type SessionNote } from './note'

/** One Markdown file of an export: where it goes in the archive, and its text. */
export interface NoteFile {
  path: string
  text: string
}

/** What an import does with one file: adds its text under a divider (or as the note), replaces the note, or not. */
export type ImportAction = 'add' | 'replace' | 'skip'

/** A file offered for import: its name, its text, and what the person chose for it, else its row's default. */
export interface IncomingFile {
  name: string
  text: string
  action?: ImportAction | undefined
}

/**
 * How a file stands to its note: `new` (no note yet), `edited` (the note is as it was at the export the file came
 * from, and the file differs), `diverged` (the note changed since, or the file names no export), `same` (the note
 * already holds the file's text) or `unmatched` (no session and no stored note).
 */
export type ImportStatus = 'new' | 'edited' | 'diverged' | 'same' | 'unmatched'

/** What an import would do with one file. */
export interface ImportRow {
  name: string
  /** The note it goes to; null when it names no session of the plan and no stored note */
  key: string | null
  title: string
  status: ImportStatus
  /** The choices it offers, in a fixed order; none for `same` and `unmatched` */
  actions: ImportAction[]
  /** What it does: the file's choice when offered, else the default of its status */
  action: ImportAction
  /** The file's text is longer than a note holds: what it writes is cut at `NOTE_MAX_LENGTH` */
  long?: true
  /** Import only: the note changed while this file was written, so nothing of it was */
  failed?: true
}

const SLUG_MAX = 60

/** A file-name part from any text: lower case, letters and digits of any script, joined by `-`. */
export function noteSlug(text: string): string {
  const slug = text
    .toLocaleLowerCase()
    .replaceAll(/[^\p{L}\p{N}]+/gu, '-')
    .replaceAll(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX)
    .replace(/-+$/, '')
  return slug || 'note'
}

type Value = string | number | boolean | readonly string[]

// Strings are written as JSON, which YAML reads as a double-quoted scalar; dates and times stay bare, so Obsidian
// types them as dates.
const BARE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?Z?)?$/

function yamlLine(key: string, value: Value): string {
  if (typeof value === 'number' || typeof value === 'boolean') return `${key}: ${String(value)}`
  if (typeof value === 'string') return `${key}: ${BARE.test(value) ? value : JSON.stringify(value)}`
  return [`${key}:`, ...value.map((item) => `  - ${JSON.stringify(item)}`)].join('\n')
}

const LINK = /https?:\/\/[^\s<>()[\]"'`]+/g

/** The addresses a note's text links to, each once, in the order they appear. */
const linksOf = (markdown: string): string[] => [...new Set(markdown.match(LINK) ?? [])]

const seconds = (local: string) => `${local}:00`

function frontMatter(plan: Plan, note: SessionNote, sittings: readonly PlanEvent[]): [string, Value][] {
  const [first] = sittings
  const last = sittings.at(-1)
  const at = (key: string, value: Value | undefined): [string, Value][] =>
    value === undefined || (Array.isArray(value) && !value.length) ? [] : [[key, value]]
  const ends: [string, Value][] = [...at('created', note.created), ...at('updated', note.updated)]
  if (!first || !last) return [['uid', note.key], ...ends, ['removed', true]]
  const calendar = plan.calendars.find((c) => c.id === first.calendar)
  const logged = sittings.filter((e) => e.done && e.actual !== undefined)
  const done = sittings.every((e) => e.done)
  return [
    ['uid', note.key],
    ['title', first.title],
    ...at('course', calendar?.name),
    ['course_id', first.calendar],
    ['kind', first.kind],
    ['date', first.start.slice(0, 10)],
    ['start', seconds(first.start)],
    ['end', seconds(last.end)],
    ['timezone', plan.meta.timezone],
    ['done', done],
    ...at('actual_minutes', logged.length ? logged.reduce((sum, e) => sum + (e.actual ?? 0), 0) : undefined),
    ...at('began', first.began === undefined ? undefined : seconds(first.began)),
    ...at('unfinished', last.unfinished ? true : undefined),
    ...at('tags', calendar ? [courseShort(calendar), ...(calendar.labels ?? [])].map(noteSlug) : undefined),
    ...at('links', linksOf(note.markdown)),
    ...ends,
  ]
}

function pathOf(plan: Plan, note: SessionNote, root: PlanEvent | null): string {
  if (!root) return `_removed/${noteSlug(note.key)}.md`
  const calendar = plan.calendars.find((c) => c.id === root.calendar)
  const course = noteSlug(calendar ? courseShort(calendar) : root.calendar)
  const when = `${root.start.slice(0, 10)}-${root.start.slice(11, 13)}${root.start.slice(14, 16)}`
  return `${course}/${when}-${noteSlug(root.title)}.md`
}

/**
 * Every note as a Markdown file with flat YAML front matter, the format Obsidian, Hugo, Jekyll, Bear and Apple Notes
 * read: one folder per course, `YYYY-MM-DD-HHmm-<title>.md`, and the notes of sessions that are gone in `_removed/`.
 * The `uid` is what an import matches on; the name is for people.
 */
export function noteFiles(plan: Plan, notes: readonly SessionNote[]): NoteFile[] {
  const placed = notes.map((note) => {
    const sittings = plan.events
      .filter((e) => isSession(e) && noteKeyOf(e) === note.key)
      .toSorted((a, b) => a.start.localeCompare(b.start))
    const root = sittings.length ? sessionOfKey(plan, note.key) : null
    return { note, sittings, path: pathOf(plan, note, root) }
  })
  const taken = new Set<string>()
  return placed
    .toSorted((a, b) => a.path.localeCompare(b.path) || a.note.key.localeCompare(b.note.key))
    .map(({ note, sittings, path }) => {
      let unique = path
      for (let n = 2; taken.has(unique); n += 1) unique = path.replace(/\.md$/, `-${n}.md`)
      taken.add(unique)
      const head = frontMatter(plan, note, sittings).map(([key, value]) => yamlLine(key, value))
      const body = note.markdown.replace(/\s+$/, '')
      return { path: unique, text: ['---', ...head, '---', '', ...(body ? [body, ''] : [])].join('\n') }
    })
}

function scalar(raw: string): string {
  const value = raw.trim()
  if (value.startsWith('"')) {
    try {
      const parsed: unknown = JSON.parse(value)
      return typeof parsed === 'string' ? parsed : value
    } catch {
      return value.slice(1, -1)
    }
  }
  if (value.startsWith("'") && value.endsWith("'") && value.length > 1) return value.slice(1, -1).replaceAll("''", "'")
  return value
}

/** A note file read back: the `uid`, `title` and `updated` of its front matter, null when absent, and its body. */
export function parseNoteFile(text: string): {
  uid: string | null
  title: string | null
  updated: string | null
  body: string
} {
  const normalized = text.replace(/^﻿/, '').replaceAll(/\r\n?/g, '\n')
  const lines = normalized.split('\n')
  const close = lines[0] === '---' ? lines.findIndex((line, i) => i > 0 && (line === '---' || line === '...')) : -1
  if (close < 0) return { uid: null, title: null, updated: null, body: normalized }
  const fields = new Map<string, string>()
  for (const line of lines.slice(1, close)) {
    const match = /^([A-Za-z_][\w-]*):[ \t]*(.*)$/.exec(line)
    if (match?.[1] !== undefined && match[2] !== undefined) fields.set(match[1], scalar(match[2]))
  }
  const body = lines
    .slice(close + 1)
    .join('\n')
    .replace(/^\n/, '')
  return {
    uid: fields.get('uid') || null,
    title: fields.get('title') || null,
    updated: fields.get('updated') || null,
    body,
  }
}

const trimLines = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim()

/** The note holds the file's text already: whole lines of it, in one run. */
const holds = (markdown: string, body: string) => `\n${trimLines(markdown)}\n`.includes(`\n${trimLines(body)}\n`)

/** Two instants are one; text that is no instant is compared as it is. */
const sameInstant = (a: string, b: string) => {
  const [x, y] = [Date.parse(a), Date.parse(b)]
  return Number.isNaN(x) || Number.isNaN(y) ? a === b : x === y
}

/** A file's text added to a note: after the note's text, under a `---` divider; the file's text alone for no note. */
export function withImported(markdown: string, body: string): string {
  const head = markdown.replace(/\s+$/, '')
  const tail = body.replace(/^\s*\n/, '').replace(/\s+$/, '')
  return head ? `${head}\n\n---\n\n${tail}\n` : `${tail}\n`
}

const ORDER: readonly ImportAction[] = ['add', 'replace', 'skip']

/** What importing one file over the notes `stored` would do; see `importRows`. */
function importRow(
  { name, text, action: chosen }: IncomingFile,
  plan: Plan,
  stored: Map<string, SessionNote>,
): ImportRow {
  const file = parseNoteFile(text)
  const event = file.uid === null ? undefined : plan.events.find((e) => e.uid === file.uid && isSession(e))
  const key = event ? noteKeyOf(event) : file.uid !== null && stored.has(file.uid) ? file.uid : null
  const long: { long?: true } = file.body.trim().length > NOTE_MAX_LENGTH ? { long: true } : {}
  const row = (status: ImportStatus, title: string, offered: readonly ImportAction[], fallback: ImportAction) => {
    const actions = ORDER.filter((a) => offered.includes(a))
    const action = chosen && actions.includes(chosen) ? chosen : fallback
    return { name, key, title, status, actions, action, ...(actions.length ? long : {}) }
  }
  if (key === null) return row('unmatched', file.title ?? name, [], 'skip')
  const title = sessionOfKey(plan, key)?.title ?? file.title ?? name
  const note = stored.get(key)
  if (!file.body.trim()) return row('same', title, [], 'skip')
  if (!note) return row('new', title, ['add', 'skip'], 'add')
  const fits = withImported(note.markdown, file.body).length <= NOTE_MAX_LENGTH
  const offered: ImportAction[] = fits ? ['add', 'replace', 'skip'] : ['replace', 'skip']
  // Before `holds`: a file the person cut lines from still holds the note's remaining text, and the cut must win.
  const unchanged = file.updated !== null && sameInstant(note.updated, file.updated)
  if (unchanged && trimLines(note.markdown) !== trimLines(file.body)) return row('edited', title, offered, 'replace')
  if (holds(note.markdown, file.body)) return row('same', title, [], 'skip')
  return row('diverged', title, offered, fits ? 'add' : 'skip')
}

/**
 * What importing `files` would do: each file goes to the note of the session its `uid` names (a sitting's uid names
 * its session's), or to a stored note of that key; anything else matches nothing. A file replaces its note only when
 * the note's `updated` is the one the file carries, so nothing written since that export is lost; any other is added
 * under a divider. The choice a file carries wins when its row offers it. Each file is decided over the notes as the
 * files before it leave them.
 */
export function importRows(files: readonly IncomingFile[], plan: Plan, notes: readonly SessionNote[]): ImportRow[] {
  const stored = notesByKey(notes)
  return files.map((incoming) => {
    const row = importRow(incoming, plan, stored)
    if (row.key === null || row.action === 'skip') return row
    const body = parseNoteFile(incoming.text).body
    const before = stored.get(row.key)
    const markdown = row.action === 'replace' ? body : withImported(before?.markdown ?? '', body)
    // A written note no longer carries the `updated` of any export.
    stored.set(row.key, { key: row.key, markdown, created: '', updated: '', revision: (before?.revision ?? 0) + 1 })
    return row
  })
}
