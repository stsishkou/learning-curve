import { m } from '@lc/i18n/messages'
import { getLocale } from '@lc/i18n/runtime'
import type { BackupKind, BackupPreview, BackupStatus } from '@lc/plan-domain'
import { Button } from '@lc/ui'
import { useId, useState, type ReactNode } from 'react'

/** What the host does with a person's data as a file: the address to download it from, and the two uses of a file. */
export interface BackupSource {
  /** Where the zip of everything is downloaded from */
  readonly downloadUrl: string
  /** What restoring `file` would do, file by file; changes nothing. Rejects with the reason the file cannot be used */
  readonly preview: (file: File) => Promise<BackupPreview>
  /** Leaves the data exactly as `file` held it, whole or not at all. Rejects with the reason */
  readonly restore: (file: File) => Promise<BackupPreview>
  /** Reads the page again from what is stored now */
  readonly reload: () => void
}

interface Props {
  source: BackupSource
  /** Where the plan can be changed; a read-only copy offers the download alone */
  canRestore: boolean
}

const KIND: Record<BackupKind, () => string> = {
  plan: m.backup_kind_plan,
  edits: m.backup_kind_edits,
  history: m.backup_kind_history,
  notes: m.backup_kind_notes,
  versions: m.backup_kind_versions,
  focus: m.backup_kind_focus,
  library: m.backup_kind_library,
}

const STATUS: Record<BackupStatus, () => string> = {
  new: m.backup_status_new,
  replaced: m.backup_status_replaced,
  same: m.backup_status_same,
  removed: m.backup_status_removed,
}

const kilobytes = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024)).toLocaleString(getLocale())} KB`

const reasonOf = (err: unknown) => (err instanceof Error ? err.message : String(err))

type Step =
  | { kind: 'idle' }
  | { kind: 'reading' }
  | { kind: 'chosen'; file: File; preview: BackupPreview; working: boolean }
  | { kind: 'done' }
  | { kind: 'failed'; reason: string }

/**
 * Download everything a person would need to move or recover their data, and put such a file back: a chosen file is
 * read first and shown, what it holds and what each file of the data would become, and replaces the data only once
 * the person confirms.
 */
export function BackupPanel({ source, canRestore }: Props) {
  const [step, setStep] = useState<Step>({ kind: 'idle' })
  const input = useId()

  async function choose(file: File) {
    setStep({ kind: 'reading' })
    try {
      setStep({ kind: 'chosen', file, preview: await source.preview(file), working: false })
    } catch (err) {
      setStep({ kind: 'failed', reason: reasonOf(err) })
    }
  }

  async function restore(file: File, preview: BackupPreview) {
    setStep({ kind: 'chosen', file, preview, working: true })
    try {
      await source.restore(file)
      setStep({ kind: 'done' })
      source.reload()
    } catch (err) {
      setStep({ kind: 'failed', reason: reasonOf(err) })
    }
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <a
          className="hit rounded-[10px] border border-line bg-surface px-3.5 py-2 font-medium shadow-card hover:bg-surface-2"
          href={source.downloadUrl}
          download
        >
          {m.backup_download()}
        </a>
        {canRestore && (
          <>
            <input
              id={input}
              type="file"
              accept=".zip,application/zip"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.item(0)
                e.target.value = ''
                if (file) void choose(file)
              }}
            />
            <label
              htmlFor={input}
              className="hit cursor-pointer rounded-[10px] border border-line bg-surface px-3.5 py-2 font-medium shadow-card hover:bg-surface-2"
            >
              {m.backup_restore()}
            </label>
          </>
        )}
      </div>
      {!canRestore && <p className="text-[0.78125rem] text-muted">{m.backup_read_only()}</p>}
      <div role="status" className="grid gap-3 text-[0.8125rem]">
        {step.kind === 'reading' && <p className="text-muted">{m.backup_reading()}</p>}
        {step.kind === 'done' && <p className="text-done-ink">{m.backup_done()}</p>}
        {step.kind === 'failed' && <p className="text-today-ink">{m.backup_failed({ reason: step.reason })}</p>}
        {step.kind === 'chosen' && (
          <Held preview={step.preview} working={step.working}>
            <Button
              primary
              disabled={step.working}
              onClick={() => void restore(step.file, step.preview)}
              label={m.backup_confirm()}
            />
            <Button disabled={step.working} onClick={() => setStep({ kind: 'idle' })} label={m.cancel()} />
          </Held>
        )}
      </div>
    </div>
  )
}

function Held({ preview, working, children }: { preview: BackupPreview; working: boolean; children: ReactNode }) {
  const when = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(preview.created),
  )
  return (
    <div className="grid gap-2.5 rounded-[10px] border border-line px-3.5 py-3" aria-busy={working}>
      <p className="font-medium">
        {preview.app ? m.backup_made_by({ date: when, app: preview.app }) : m.backup_made({ date: when })}
      </p>
      <ul className="grid gap-1">
        {preview.rows.map((row) => (
          <li key={row.name} className="flex flex-wrap items-baseline gap-x-2">
            <span className="min-w-0 flex-1">
              {KIND[row.kind]()}
              {row.kind === 'library' && <span className="text-muted"> · {row.name.slice('library/'.length)}</span>}
            </span>
            <span className={row.status === 'removed' ? 'text-today-ink' : 'text-muted'}>{STATUS[row.status]()}</span>
            <span className="w-28 text-right text-muted tabular-nums">
              {m.backup_sizes({
                now: row.status === 'new' ? '—' : kilobytes(row.now),
                backed: row.status === 'removed' ? '—' : kilobytes(row.backed),
              })}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-muted">{m.backup_replaces()}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}
