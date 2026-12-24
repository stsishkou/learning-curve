import { isSession, parseLocal, type Plan, type UserId } from '@lc/plan-domain'
import { focusQueue } from '@lc/plan-domain/focus'
import {
  appendTo,
  debriefFor,
  deletedNotes,
  importRows,
  keepVersion,
  keptRecall,
  knowledgeMap,
  lastRevision,
  NOTE_MAX_LENGTH,
  noteFiles,
  noteKeyOf,
  noteLine,
  notesByKey,
  parseNoteFile,
  prepFor,
  questionId,
  questionsOf,
  sessionOfKey,
  versionsOf,
  withImported,
  withRecall,
  type DeletedNote,
  type Debrief,
  type ImportRow,
  type IncomingFile,
  type KeepHow,
  type KnowledgeTopic,
  type NoteRecall,
  type NoteFile,
  type NoteLocale,
  type NoteSection,
  type NoteVersion,
  type SessionNote,
  type SessionNoteView,
  type SessionPrep,
} from '@lc/plan-domain/notes'

import type { Actor } from '../actor'
import type { PlanFailure } from '../failure'
import type { PlanPorts } from '../ports'
import { fail, ok, type Result } from '../result'
import { placeOf } from './place'
import type { PlanService } from './plans'

/** Every note of the plan's owner, and whether the caller may change them. */
export interface NotesView {
  readonly notes: readonly SessionNote[]
  readonly canWrite: boolean
}

/** How a line is added: a title for a link, and the language of a heading the note does not have yet. */
export interface AppendOptions {
  readonly title?: string | undefined
  readonly locale?: NoteLocale | undefined
}

/** A session's brief and the question its end will ask: what `get_brief` answers */
export interface BriefView {
  readonly session: { readonly uid: string; readonly title: string; readonly start: string }
  readonly prep: SessionPrep
  readonly debrief: Debrief
}

/**
 * The plan owner's notes on their sessions, kept apart from the plan. Only the owner reads them, and only where the
 * plan can be written may they change them: anyone else reads none and gets `forbidden` for a write. A write names
 * the revision it read and answers `conflict` when the note moved since. Every write keeps the text it replaces as a
 * version when `keepVersion` says so, and a clear keeps it as the note's place in Deleted notes.
 */
export interface NotesService {
  readonly list: (actor: Actor) => Promise<Result<NotesView, PlanFailure>>
  /** One note by its key; null when none is stored */
  readonly get: (actor: Actor, key: string) => Promise<Result<SessionNote | null, PlanFailure>>
  /** The note of the session `uid` belongs to; `not-found` when `uid` is no session */
  readonly session: (actor: Actor, uid: string) => Promise<Result<SessionNoteView, PlanFailure>>
  /**
   * Stores `markdown` as the note `key` over `revision` (0 for a new one) and answers it; blank text takes the note
   * away, into Deleted notes, and answers null. `invalid` for a key that is no session's and no stored note's, or a
   * text too long.
   */
  readonly save: (
    actor: Actor,
    key: string,
    markdown: string,
    revision: number,
  ) => Promise<Result<SessionNote | null, PlanFailure>>
  /**
   * Adds one line to `section` of the note of the session `uid` belongs to, read as it is stored now: for Done the
   * time leads it, and an address for Resources becomes a link. Answers the note.
   */
  readonly append: (
    actor: Actor,
    uid: string,
    section: NoteSection,
    text: string,
    options?: AppendOptions,
  ) => Promise<Result<SessionNote, PlanFailure>>
  /**
   * Marks a question of the note `key` as answered in the session `uid`: got it or again. The mark is kept with the
   * note and changes neither its text, its revision nor its time; answers the note. `not-found` for a session or a
   * question that is not there.
   */
  readonly recall: (actor: Actor, answer: NoteRecall) => Promise<Result<SessionNote, PlanFailure>>
  /**
   * The brief of the session `uid`, or of the next open session from `now` (Minsk wall-clock ms) when none is named,
   * with the question its end will ask; null when no session is open. Rules in `prepFor` and `debriefFor`; anyone but
   * the owner reads a brief with no note and no question. `not-found` when `uid` is no session.
   */
  readonly brief: (actor: Actor, now: number, uid?: string) => Promise<Result<BriefView | null, PlanFailure>>
  /**
   * Every topic of every course and how solid it stands at `now` (Minsk wall-clock ms), read from the sessions done,
   * the reviews done and the answers kept in the owner's notes (`knowledgeMap`); anyone but the owner reads it
   * without the notes.
   */
  readonly knowledge: (actor: Actor, now: number) => Promise<Result<KnowledgeTopic[], PlanFailure>>
  /** Every note as a Markdown file with front matter */
  readonly exportFiles: (actor: Actor) => Promise<Result<NoteFile[], PlanFailure>>
  /** What importing `files` would do, changing nothing */
  readonly previewImport: (actor: Actor, files: readonly IncomingFile[]) => Promise<Result<ImportRow[], PlanFailure>>
  /**
   * Does with each file what its row says (add, replace or skip), and answers the rows; a file whose note changed
   * while it was written is marked `failed`, and the files after it are still written.
   */
  readonly applyImport: (actor: Actor, files: readonly IncomingFile[]) => Promise<Result<ImportRow[], PlanFailure>>
  /** The versions of the note `key`, newest first; none for anyone but the owner */
  readonly versions: (actor: Actor, key: string) => Promise<Result<NoteVersion[], PlanFailure>>
  /** The cleared notes that can still be restored, the most recently deleted first */
  readonly deleted: (actor: Actor) => Promise<Result<DeletedNote[], PlanFailure>>
  /**
   * Makes the version `revision` of the note `key` its text again, keeping the text it replaces as a version, and
   * answers the note; `not-found` when no such version is kept.
   */
  readonly restore: (actor: Actor, key: string, revision: number) => Promise<Result<SessionNote, PlanFailure>>
}

interface Opened {
  readonly plan: Plan
  /** Whose notes these are; null for a caller who may not read them */
  readonly owner: UserId | null
  readonly canWrite: boolean
}

const invalid = (message: string): PlanFailure => ({ kind: 'invalid', index: 0, message })
const TOO_LONG = invalid(`A note holds at most ${NOTE_MAX_LENGTH} characters`)
const NO_SESSION: PlanFailure = { kind: 'not-found' }

const isSessionKey = (plan: Plan, key: string) => plan.events.some((e) => isSession(e) && noteKeyOf(e) === key)

export function createNotesService(ports: PlanPorts, plans: PlanService): NotesService {
  async function open(actor: Actor): Promise<Result<Opened, PlanFailure>> {
    const place = await placeOf(ports, actor)
    if (!place.ok) return place
    const read = await plans.read(actor)
    if (!read.ok) return read
    const { owner, access } = place.value
    const own = actor.kind === 'person' && actor.userId === owner
    return ok({ plan: read.value, owner: own ? owner : null, canWrite: own && access === 'owner' })
  }

  /** The caller's notes, when they may write them. */
  async function writable(actor: Actor): Promise<Result<Opened & { readonly owner: UserId }, PlanFailure>> {
    const opened = await open(actor)
    if (!opened.ok) return opened
    const { owner } = opened.value
    if (owner === null || !opened.value.canWrite) return fail({ kind: 'forbidden' })
    return ok({ ...opened.value, owner })
  }

  const stamp = () => new Date(ports.clock.now()).toISOString()

  /** Keeps `replaced` as a version, as `how` says, before a write takes its place. */
  const keep = (owner: UserId, replaced: SessionNote, how: KeepHow) =>
    ports.notes.changeVersions(owner, (versions) => keepVersion(versions, replaced, ports.clock.now(), how))

  /**
   * Writes `markdown` over `current` (null for none), keeping what it replaces first, so a crash between the two
   * leaves an extra version and loses nothing; blank text removes it into Deleted notes. A note written where none is
   * stored goes on from its last revision, so a page holding the old one never takes it for newer.
   */
  async function put(
    owner: UserId,
    key: string,
    markdown: string,
    current: SessionNote | null,
    how: Exclude<KeepHow, 'clear'> = 'save',
    created?: string,
  ): Promise<Result<SessionNote | null, PlanFailure>> {
    const revision = current?.revision ?? 0
    if (!markdown.trim()) {
      if (!current) return ok(null)
      await keep(owner, current, 'clear')
      const removed = await ports.notes.remove(owner, key, revision)
      return removed.ok ? ok(null) : fail({ kind: 'conflict' })
    }
    if (current && current.markdown !== markdown) await keep(owner, current, how)
    const now = stamp()
    const from = current ? revision : lastRevision(await ports.notes.versions(owner), key)
    const note: SessionNote = {
      key,
      markdown,
      created: current?.created ?? created ?? now,
      updated: now,
      revision: from + 1,
      ...keptRecall(markdown, current?.recall),
    }
    const written = await ports.notes.write(owner, note, revision)
    return written.ok ? ok(note) : fail({ kind: 'conflict' })
  }

  async function storedNote(owner: UserId, key: string): Promise<SessionNote | null> {
    const notes = await ports.notes.read(owner)
    return notes.find((n) => n.key === key) ?? null
  }

  return {
    list: async (actor) => {
      const opened = await open(actor)
      if (!opened.ok) return opened
      const { owner, canWrite } = opened.value
      return ok({ notes: owner === null ? [] : await ports.notes.read(owner), canWrite })
    },

    get: async (actor, key) => {
      const opened = await open(actor)
      if (!opened.ok) return opened
      const { owner } = opened.value
      return ok(owner === null ? null : await storedNote(owner, key))
    },

    session: async (actor, uid) => {
      const opened = await open(actor)
      if (!opened.ok) return opened
      const { plan, owner } = opened.value
      const event = plan.events.find((e) => e.uid === uid && isSession(e))
      if (!event) return fail(NO_SESSION)
      const key = noteKeyOf(event)
      const title = sessionOfKey(plan, key)?.title ?? event.title
      return ok({ key, title, note: owner === null ? null : await storedNote(owner, key) })
    },

    brief: async (actor, now, uid) => {
      const opened = await open(actor)
      if (!opened.ok) return opened
      const { plan, owner } = opened.value
      const event =
        uid === undefined
          ? focusQueue(plan, now).queue.find((e) => parseLocal(e.end) > now)
          : plan.events.find((e) => e.uid === uid && isSession(e))
      if (uid !== undefined && !event) return fail(NO_SESSION)
      if (!event) return ok(null)
      const notes = notesByKey(owner === null ? [] : await ports.notes.read(owner))
      const prep = prepFor(plan, notes, event.uid)
      const debrief = debriefFor(plan, notes, event.uid)
      if (!prep || !debrief) return fail(NO_SESSION)
      return ok({ session: { uid: event.uid, title: event.title, start: event.start }, prep, debrief })
    },

    knowledge: async (actor, now) => {
      const opened = await open(actor)
      if (!opened.ok) return opened
      const { plan, owner } = opened.value
      return ok(knowledgeMap(plan, owner === null ? [] : await ports.notes.read(owner), now))
    },

    save: async (actor, key, markdown, revision) => {
      const opened = await writable(actor)
      if (!opened.ok) return opened
      const { plan, owner } = opened.value
      if (markdown.length > NOTE_MAX_LENGTH) return fail(TOO_LONG)
      const current = await storedNote(owner, key)
      if (!current && !isSessionKey(plan, key)) return fail(invalid('No session has that note'))
      if ((current?.revision ?? 0) !== revision) return fail({ kind: 'conflict' })
      return put(owner, key, markdown, current)
    },

    append: async (actor, uid, section, text, options = {}) => {
      const opened = await writable(actor)
      if (!opened.ok) return opened
      const { plan, owner } = opened.value
      const event = plan.events.find((e) => e.uid === uid && isSession(e))
      if (!event) return fail(NO_SESSION)
      const line = noteLine(section, text, ports.clock.now(), options.title)
      if (!line) return fail(invalid('Write something to add'))
      const key = noteKeyOf(event)
      // A line is added to the note as it is stored, so a screen that read it earlier loses nothing: retried once.
      for (let attempt = 0; ; attempt += 1) {
        const current = await storedNote(owner, key)
        const markdown = appendTo(current?.markdown ?? '', section, line, options.locale ?? 'ru')
        if (markdown.length > NOTE_MAX_LENGTH) return fail(TOO_LONG)
        const written = await put(owner, key, markdown, current)
        if (written.ok && written.value) return ok(written.value)
        if (attempt > 0 || written.ok) return fail({ kind: 'conflict' })
      }
    },

    recall: async (actor, answer) => {
      const opened = await writable(actor)
      if (!opened.ok) return opened
      const { plan, owner } = opened.value
      const event = plan.events.find((e) => e.uid === answer.uid && isSession(e))
      if (!event) return fail(NO_SESSION)
      const current = await storedNote(owner, answer.key)
      const id = questionId(answer.question)
      if (!current || !questionsOf(current.markdown).some((q) => q.id === id)) return fail(NO_SESSION)
      const note = withRecall(current, id, { at: event.start, verdict: answer.verdict })
      const written = await ports.notes.write(owner, note, current.revision)
      return written.ok ? ok(note) : fail({ kind: 'conflict' })
    },

    exportFiles: async (actor) => {
      const opened = await open(actor)
      if (!opened.ok) return opened
      const { plan, owner } = opened.value
      return ok(owner === null ? [] : noteFiles(plan, await ports.notes.read(owner)))
    },

    previewImport: async (actor, files) => {
      const opened = await writable(actor)
      if (!opened.ok) return opened
      const { plan, owner } = opened.value
      return ok(importRows(files, plan, await ports.notes.read(owner)))
    },

    applyImport: async (actor, files) => {
      const opened = await writable(actor)
      if (!opened.ok) return opened
      const { plan, owner } = opened.value
      const rows: ImportRow[] = []
      for (const file of files) {
        // Decided against the note as stored now, so two files of one note see each other's writes.
        const notes = await ports.notes.read(owner)
        const [row] = importRows([file], plan, notes)
        if (!row) continue
        rows.push(row)
        if (row.key === null || row.action === 'skip') continue
        const body = parseNoteFile(file.text).body
        const stored = notesByKey(notes).get(row.key) ?? null
        const written =
          row.action === 'replace'
            ? await put(owner, row.key, body.slice(0, NOTE_MAX_LENGTH), stored, 'force')
            : await put(owner, row.key, withImported(stored?.markdown ?? '', body).slice(0, NOTE_MAX_LENGTH), stored)
        // A note that moved meanwhile loses this file, not the rest: the row says so, and the files before it stay.
        if (!written.ok) rows[rows.length - 1] = { ...row, failed: true }
      }
      return ok(rows)
    },

    versions: async (actor, key) => {
      const opened = await open(actor)
      if (!opened.ok) return opened
      const { owner } = opened.value
      return ok(owner === null ? [] : versionsOf(await ports.notes.versions(owner), key, ports.clock.now()))
    },

    deleted: async (actor) => {
      const opened = await open(actor)
      if (!opened.ok) return opened
      const { owner } = opened.value
      if (owner === null) return ok([])
      const [versions, notes] = await Promise.all([ports.notes.versions(owner), ports.notes.read(owner)])
      return ok(deletedNotes(versions, notes, ports.clock.now()))
    },

    restore: async (actor, key, revision) => {
      const opened = await writable(actor)
      if (!opened.ok) return opened
      const { owner } = opened.value
      const live = versionsOf(await ports.notes.versions(owner), key, ports.clock.now())
      const version = live.find((v) => v.revision === revision)
      if (!version) return fail({ kind: 'not-found' })
      const current = await storedNote(owner, key)
      if (current?.markdown === version.markdown) return ok(current)
      const written = await put(owner, key, version.markdown, current, 'force', version.created)
      if (!written.ok) return written
      return written.value ? ok(written.value) : fail({ kind: 'conflict' })
    },
  }
}
