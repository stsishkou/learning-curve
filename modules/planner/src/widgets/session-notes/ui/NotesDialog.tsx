import { fmtDay, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal, toMinsk, type Plan, type PlanEvent } from '@lc/plan-domain'
import {
  VERSION_DAYS,
  sessionOfKey,
  type DeletedNote,
  type ImportAction,
  type ImportRow,
  type IncomingFile,
  type SessionNote,
} from '@lc/plan-domain/notes'
import { Button, calendarColor, Dot, Download, Modal, RotateCcw, Trash2, Upload } from '@lc/ui'
import { useEffect, useId, useRef, useState } from 'react'

import { MarkdownText } from '../../../shared/ui'
import { readIncoming } from '../lib/read-files'
import type { Notes } from '../model/use-notes'

interface Props {
  plan: Plan
  notes: Notes
  /** The parent owns it and sets it to false in `onClose` */
  open: boolean
  onClose: () => void
  /** Opens the card of the session a note is about */
  onOpen: (uid: string) => void
}

interface Row {
  note: SessionNote
  session: PlanEvent
}

/** What an import would do, or did, and with which files; `choices` are the person's, a file's by its place */
type Importing =
  | { step: 'preview'; files: IncomingFile[]; rows: ImportRow[]; choices: ImportAction[] }
  | { step: 'done'; count: number; failed: number }
  | { step: 'failed'; reason: string }

const STATUS: Record<ImportRow['status'], () => string> = {
  new: m.notes_import_new,
  edited: m.notes_import_edited,
  diverged: m.notes_import_diverged,
  same: m.notes_import_same,
  unmatched: m.notes_import_unmatched,
}

const ACTION: Record<ImportAction, () => string> = {
  add: m.notes_import_add,
  replace: m.notes_import_replace,
  skip: m.notes_import_skip,
}

const isAction = (value: string): value is ImportAction => value === 'add' || value === 'replace' || value === 'skip'

const reasonOf = (err: unknown) => (err instanceof Error ? err.message : String(err))

const BUTTON =
  'flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 py-2 font-medium whitespace-nowrap shadow-card hover:bg-surface-2'

/** Every note, by course and then by session in time; the notes whose session is gone come last, apart. */
function grouped(plan: Plan, notes: ReadonlyMap<string, SessionNote>) {
  const rows: Row[] = []
  const gone: SessionNote[] = []
  for (const note of notes.values()) {
    if (!note.markdown.trim()) continue
    const session = sessionOfKey(plan, note.key)
    if (session) rows.push({ note, session })
    else gone.push(note)
  }
  const courses = plan.calendars.flatMap((calendar) => {
    const own = rows
      .filter((r) => r.session.calendar === calendar.id)
      .toSorted((a, b) => a.session.start.localeCompare(b.session.start))
    return own.length ? [{ calendar, rows: own }] : []
  })
  return { courses, gone: gone.toSorted((a, b) => b.updated.localeCompare(a.updated)) }
}

/** Does something: a row that offers a choice, and whose choice is not Skip. */
const acts = (row: ImportRow, choice: ImportAction | undefined) => row.actions.length > 0 && choice !== 'skip'

/**
 * The session notes in one place: read by course and session, open a session's card from its note, delete the notes
 * whose session is gone, restore a deleted note, export every note as Markdown files and import them back, seeing
 * first what an import does with each file and choosing it per file.
 */
export function NotesDialog({ plan, notes, open, onClose, onOpen }: Props) {
  const [importing, setImporting] = useState<Importing | null>(null)
  const [busy, setBusy] = useState(false)
  const [deleted, setDeleted] = useState<DeletedNote[]>([])
  const [deletedFailed, setDeletedFailed] = useState<string | null>(null)
  /** What the last restore or delete did, said where focus goes once its button is gone */
  const [outcome, setOutcome] = useState<{ ok: true; said: string } | { ok: false; reason: string } | null>(null)
  const said = useRef<HTMLParagraphElement>(null)
  const hintId = useId()
  const { courses, gone } = grouped(plan, notes.byKey)
  const { exportUrl, deleted: loadDeleted } = notes.source

  async function reloadDeleted() {
    if (!loadDeleted) return
    try {
      setDeleted(await loadDeleted())
      setDeletedFailed(null)
    } catch (err) {
      setDeletedFailed(reasonOf(err))
    }
  }

  useEffect(() => {
    if (open) void reloadDeleted()
    // Read each time the dialog opens; `reloadDeleted` reads only the source.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  async function pick(files: File[]) {
    setBusy(true)
    try {
      const incoming = await readIncoming(files)
      const rows = await notes.source.previewImport(incoming)
      setImporting({ step: 'preview', files: incoming, rows, choices: rows.map((r) => r.action) })
    } catch (err) {
      setImporting({ step: 'failed', reason: reasonOf(err) })
    } finally {
      setBusy(false)
    }
  }

  async function apply(files: IncomingFile[], previewed: readonly ImportRow[], choices: readonly ImportAction[]) {
    setBusy(true)
    try {
      const rows = await notes.source.applyImport(
        files.map((file, i) => {
          const action = choices[i]
          // A default is not sent: the server decides it again over the note as it is now, so a line added since the
          // preview is not replaced.
          return action && action !== previewed[i]?.action ? { ...file, action } : file
        }),
      )
      const failed = rows.filter((r) => r.failed).length
      setImporting({ step: 'done', count: rows.filter((r) => acts(r, r.action)).length - failed, failed })
    } catch (err) {
      setImporting({ step: 'failed', reason: reasonOf(err) })
    } finally {
      setBusy(false)
    }
  }

  /**
   * Runs a change of one note, then reads Deleted notes again. Its row goes away with it, so focus moves to the line
   * that says what it did; a failure is said there, not thrown.
   */
  async function change(work: () => Promise<unknown>, done: string) {
    setBusy(true)
    setOutcome(null)
    try {
      await work()
      setOutcome({ ok: true, said: done })
      await reloadDeleted()
    } catch (err) {
      setOutcome({ ok: false, reason: reasonOf(err) })
    } finally {
      setBusy(false)
      said.current?.focus()
    }
  }

  const restore = (note: DeletedNote) => {
    const { restore: back } = notes
    if (back) void change(() => back(note.version.key, note.version.revision), m.notes_deleted_restored())
  }
  const remove = (note: SessionNote) =>
    void change(() => notes.save(note.key, '', note.revision), m.notes_deleted_removed())

  const close = () => {
    setImporting(null)
    onClose()
  }
  const choose = (i: number, action: ImportAction) =>
    setImporting((now) =>
      now?.step === 'preview' ? { ...now, choices: now.choices.map((c, j) => (j === i ? action : c)) } : now,
    )
  const taken = importing?.step === 'preview' ? importing.rows.filter((r, i) => acts(r, importing.choices[i])) : []

  return (
    <Modal
      open={open}
      size="wide"
      title={m.notes_dialog_title()}
      closeLabel={m.close()}
      footer={
        <div className="flex flex-wrap items-center gap-2">
          {exportUrl && (
            <a className={BUTTON} href={exportUrl} download>
              <Download size={16} aria-hidden /> {m.notes_export()}
            </a>
          )}
          {notes.canWrite && (
            <label className={`${BUTTON} focus-within:outline-2 focus-within:outline-focus`}>
              <Upload size={16} aria-hidden /> {m.notes_import()}
              <input
                type="file"
                multiple
                accept=".md,.markdown,.zip,text/markdown,application/zip"
                className="sr-only"
                aria-describedby={hintId}
                disabled={busy}
                onChange={(e) => {
                  const files = [...(e.target.files ?? [])]
                  e.target.value = ''
                  if (files.length) void pick(files)
                }}
              />
            </label>
          )}
          <Button className="ml-auto" onClick={close}>
            {m.close()}
          </Button>
        </div>
      }
      onClose={close}
    >
      <p className="text-[0.84375rem] text-muted">{m.notes_dialog_hint()}</p>
      {notes.canWrite && (
        <p id={hintId} className="mt-1 text-[0.78125rem] text-muted">
          {m.notes_import_pick()}
        </p>
      )}

      {importing && (
        <section
          className="mt-3.5 grid gap-2 rounded-[10px] bg-surface-2 px-3.5 py-3"
          aria-label={m.notes_import_preview()}
          role={importing.step === 'failed' ? 'alert' : 'status'}
        >
          {importing.step === 'preview' && (
            <>
              <h3 className="text-[0.8125rem] font-semibold">{m.notes_import_preview()}</h3>
              <ul className="grid gap-1.5 text-[0.84375rem]">
                {importing.rows.map((r, i) => {
                  const title = r.key ? r.title : r.name
                  const choice = importing.choices[i] ?? r.action
                  return (
                    // oxlint-disable-next-line react/no-array-index-key -- two files may share a name; a file is its place
                    <li key={i} className="sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-x-3 grid gap-1">
                      <p className="min-w-0">
                        <span className="font-medium break-words">{title}</span>{' '}
                        <span className="text-muted">{STATUS[r.status]()}</span>
                        {r.long && choice !== 'skip' && (
                          <span className="block text-[0.78125rem] text-today-ink">{m.notes_import_long()}</span>
                        )}
                      </p>
                      {r.actions.length > 0 && (
                        <select
                          className="sm:justify-self-end justify-self-start rounded-md border border-line bg-surface px-2 py-1 text-[0.8125rem]"
                          aria-label={m.notes_import_action_label({ title })}
                          value={choice}
                          disabled={busy}
                          onChange={(e) => {
                            const { value } = e.target
                            if (isAction(value)) choose(i, value)
                          }}
                        >
                          {r.actions.map((a) => (
                            <option key={a} value={a}>
                              {a === 'add' && r.status === 'new' ? m.notes_import_add_new() : ACTION[a]()}
                            </option>
                          ))}
                        </select>
                      )}
                    </li>
                  )
                })}
              </ul>
              <p className="text-[0.78125rem] text-muted">{m.notes_import_rule()}</p>
              {taken.length ? (
                <Button
                  primary
                  className="justify-self-start"
                  disabled={busy}
                  label={m.notes_import_apply({ count: taken.length })}
                  onClick={() => void apply(importing.files, importing.rows, importing.choices)}
                />
              ) : (
                <p className="text-[0.84375rem] text-muted">{m.notes_import_nothing()}</p>
              )}
            </>
          )}
          {importing.step === 'done' && (
            <p className={`text-[0.84375rem] ${importing.failed ? 'text-today-ink' : ''}`}>
              {importing.failed
                ? m.notes_import_partly({ count: importing.count, failed: importing.failed })
                : m.notes_import_done({ count: importing.count })}
            </p>
          )}
          {importing.step === 'failed' && (
            <p className="text-[0.84375rem] text-today-ink">{m.notes_import_failed({ reason: importing.reason })}</p>
          )}
        </section>
      )}

      <p
        ref={said}
        tabIndex={-1}
        role="status"
        className={`text-[0.84375rem] outline-none ${outcome ? 'mt-3.5' : ''} ${outcome && !outcome.ok ? 'text-today-ink' : ''}`}
      >
        {outcome && (outcome.ok ? outcome.said : m.notes_history_failed({ reason: outcome.reason }))}
      </p>

      {deletedFailed !== null && (
        <p className="mt-3.5 flex flex-wrap items-center gap-2 text-[0.84375rem] text-today-ink" role="alert">
          {m.notes_deleted_failed({ reason: deletedFailed })}
          <Button className="px-2.5 py-1 text-[0.8125rem]" onClick={() => void reloadDeleted()}>
            {m.notes_retry()}
          </Button>
        </p>
      )}

      {!courses.length && !gone.length && <p className="mt-3.5 text-[0.875rem]">{m.notes_dialog_empty()}</p>}

      {courses.map(({ calendar, rows }) => (
        <section key={calendar.id} className="mt-4" aria-label={calendar.name}>
          <h3 className="flex items-center gap-2 text-[0.8125rem] font-semibold" style={calendarColor(calendar.color)}>
            <Dot className="size-2" /> {calendar.name}
          </h3>
          <ul className="mt-1.5 grid gap-1.5">
            {rows.map(({ note, session }) => (
              <li key={note.key} className="rounded-[10px] border border-line">
                <details>
                  <summary className="cursor-pointer px-3 py-2 text-[0.875rem]">
                    <span className="font-medium">{session.title}</span>{' '}
                    <span className="text-[0.78125rem] text-muted">{fmtDay(parseLocal(session.start))}</span>
                  </summary>
                  <div className="grid gap-2 border-t border-line px-3 py-2.5">
                    <MarkdownText className="text-[0.875rem]/[1.55]" text={note.markdown} />
                    <Button
                      className="justify-self-start px-2.5 py-1 text-[0.8125rem]"
                      label={m.notes_open_session()}
                      onClick={() => {
                        close()
                        onOpen(session.uid)
                      }}
                    />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {gone.length > 0 && (
        <section className="mt-4" aria-label={m.notes_removed_group()}>
          <h3 className="text-[0.8125rem] font-semibold text-muted">{m.notes_removed_group()}</h3>
          <ul className="mt-1.5 grid gap-1.5">
            {gone.map((note) => (
              <li key={note.key} className="grid gap-2 rounded-[10px] border border-line px-3 py-2.5">
                <MarkdownText className="text-[0.875rem]/[1.55]" text={note.markdown} />
                {notes.canWrite && (
                  <Button
                    className="flex items-center gap-1.5 justify-self-start px-2.5 py-1 text-[0.8125rem] text-today-ink"
                    icon={<Trash2 size={14} aria-hidden />}
                    label={m.notes_delete()}
                    disabled={busy}
                    onClick={() => remove(note)}
                  />
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {deleted.length > 0 && (
        <section className="mt-4" aria-label={m.notes_deleted_group()}>
          <h3 className="text-[0.8125rem] font-semibold text-muted">{m.notes_deleted_group()}</h3>
          <p className="text-[0.78125rem] text-muted">{m.notes_deleted_hint({ days: VERSION_DAYS })}</p>
          <ul className="mt-1.5 grid gap-1.5">
            {deleted.map((d) => {
              const session = sessionOfKey(plan, d.version.key)
              const calendar = session && plan.calendars.find((c) => c.id === session.calendar)
              return (
                <li key={d.version.key} className="rounded-[10px] border border-line">
                  <details>
                    <summary className="cursor-pointer px-3 py-2 text-[0.875rem]">
                      <span style={calendarColor(calendar?.color)}>
                        {calendar && <Dot className="mr-1.5 inline-block size-2 align-middle" />}
                        <span className="font-medium">{session ? session.title : m.notes_deleted_no_session()}</span>
                      </span>{' '}
                      {session && (
                        <span className="text-[0.78125rem] text-muted">{fmtDay(parseLocal(session.start))} · </span>
                      )}
                      <span className="text-[0.78125rem] text-muted">
                        {m.notes_deleted_when({ date: fmtShort(toMinsk(Date.parse(d.version.kept))) })} ·{' '}
                        <span className="whitespace-nowrap">{m.trash_days_left({ count: d.daysLeft })}</span>
                      </span>
                    </summary>
                    <div className="grid gap-2 border-t border-line px-3 py-2.5">
                      <MarkdownText className="text-[0.875rem]/[1.55]" text={d.version.markdown} />
                    </div>
                  </details>
                  {notes.restore && (
                    <div className="px-3 pb-2.5">
                      <Button
                        className="flex items-center gap-1.5 px-2.5 py-1 text-[0.8125rem]"
                        icon={<RotateCcw size={14} aria-hidden />}
                        label={m.notes_restore()}
                        disabled={busy}
                        onClick={() => restore(d)}
                      />
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </Modal>
  )
}
