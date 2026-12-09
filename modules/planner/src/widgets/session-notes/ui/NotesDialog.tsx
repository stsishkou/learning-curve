import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal, type Plan, type PlanEvent } from '@lc/plan-domain'
import { sessionOfKey, type ImportRow, type IncomingFile, type SessionNote } from '@lc/plan-domain/notes'
import { Button, calendarColor, Dot, Download, Modal, Trash2, Upload } from '@lc/ui'
import { useId, useState } from 'react'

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

/** What an import would do, or did, and with which files */
type Importing =
  | { step: 'preview'; files: IncomingFile[]; rows: ImportRow[] }
  | { step: 'done'; count: number }
  | { step: 'failed'; reason: string }

const STATUS: Record<ImportRow['status'], () => string> = {
  new: m.notes_import_new,
  changed: m.notes_import_changed,
  same: m.notes_import_same,
  unmatched: m.notes_import_unmatched,
}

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

/**
 * The session notes in one place: read by course and session, open a session's card from its note, delete the notes
 * whose session is gone, export every note as Markdown files and import them back, seeing first what an import does.
 */
export function NotesDialog({ plan, notes, open, onClose, onOpen }: Props) {
  const [importing, setImporting] = useState<Importing | null>(null)
  const [busy, setBusy] = useState(false)
  const hintId = useId()
  const { courses, gone } = grouped(plan, notes.byKey)
  const { exportUrl } = notes.source

  async function pick(files: File[]) {
    setBusy(true)
    try {
      const incoming = await readIncoming(files)
      setImporting({ step: 'preview', files: incoming, rows: await notes.source.previewImport(incoming) })
    } catch (err) {
      setImporting({ step: 'failed', reason: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(false)
    }
  }

  async function apply(files: IncomingFile[]) {
    setBusy(true)
    try {
      const rows = await notes.source.applyImport(files)
      setImporting({ step: 'done', count: rows.filter((r) => r.status === 'new' || r.status === 'changed').length })
    } catch (err) {
      setImporting({ step: 'failed', reason: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(false)
    }
  }

  const close = () => {
    setImporting(null)
    onClose()
  }
  const taken =
    importing?.step === 'preview' ? importing.rows.filter((r) => r.status === 'new' || r.status === 'changed') : []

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
      <p className="text-[13.5px] text-muted">{m.notes_dialog_hint()}</p>
      {notes.canWrite && (
        <p id={hintId} className="mt-1 text-[12.5px] text-muted">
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
              <h3 className="text-[13px] font-semibold">{m.notes_import_preview()}</h3>
              <ul className="grid gap-1 text-[13.5px]">
                {importing.rows.map((r) => (
                  <li key={r.name} className="flex flex-wrap gap-x-2">
                    <span className="min-w-0 font-medium">{r.key ? r.title : r.name}</span>
                    <span className="text-muted">{STATUS[r.status]()}</span>
                  </li>
                ))}
              </ul>
              {taken.length ? (
                <Button
                  primary
                  className="justify-self-start"
                  disabled={busy}
                  label={m.notes_import_apply({ count: taken.length })}
                  onClick={() => void apply(importing.files)}
                />
              ) : (
                <p className="text-[13.5px] text-muted">{m.notes_import_nothing()}</p>
              )}
            </>
          )}
          {importing.step === 'done' && (
            <p className="text-[13.5px]">{m.notes_import_done({ count: importing.count })}</p>
          )}
          {importing.step === 'failed' && (
            <p className="text-[13.5px] text-today-ink">{m.notes_import_failed({ reason: importing.reason })}</p>
          )}
        </section>
      )}

      {!courses.length && !gone.length && <p className="mt-3.5 text-[14px]">{m.notes_dialog_empty()}</p>}

      {courses.map(({ calendar, rows }) => (
        <section key={calendar.id} className="mt-4" aria-label={calendar.name}>
          <h3 className="flex items-center gap-2 text-[13px] font-semibold" style={calendarColor(calendar.color)}>
            <Dot className="size-2" /> {calendar.name}
          </h3>
          <ul className="mt-1.5 grid gap-1.5">
            {rows.map(({ note, session }) => (
              <li key={note.key} className="rounded-[10px] border border-line">
                <details>
                  <summary className="cursor-pointer px-3 py-2 text-[14px]">
                    <span className="font-medium">{session.title}</span>{' '}
                    <span className="text-[12.5px] text-muted">{fmtDay(parseLocal(session.start))}</span>
                  </summary>
                  <div className="grid gap-2 border-t border-line px-3 py-2.5">
                    <MarkdownText className="text-[14px]/[1.55]" text={note.markdown} />
                    <Button
                      className="justify-self-start px-2.5 py-1 text-[13px]"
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
          <h3 className="text-[13px] font-semibold text-muted">{m.notes_removed_group()}</h3>
          <ul className="mt-1.5 grid gap-1.5">
            {gone.map((note) => (
              <li key={note.key} className="grid gap-2 rounded-[10px] border border-line px-3 py-2.5">
                <MarkdownText className="text-[14px]/[1.55]" text={note.markdown} />
                {notes.canWrite && (
                  <Button
                    className="flex items-center gap-1.5 justify-self-start px-2.5 py-1 text-[13px] text-today-ink"
                    icon={<Trash2 size={14} aria-hidden />}
                    label={m.notes_delete()}
                    disabled={busy}
                    onClick={() => void notes.save(note.key, '', note.revision)}
                  />
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </Modal>
  )
}
