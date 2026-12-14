import { fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { hm, toMinsk } from '@lc/plan-domain'
import { VERSION_DAYS, VERSION_GAP_MS, linesGone, type NoteVersion, type SessionNote } from '@lc/plan-domain/notes'
import { Button, RotateCcw, X } from '@lc/ui'
import { useEffect, useId, useState } from 'react'

import { MarkdownText } from '../../../shared/ui'
import type { Notes } from '../model/use-notes'

/** When a text was written, in Minsk time: `14 дек, 14:32`. */
export const writtenAt = (instant: string) => {
  const t = toMinsk(Date.parse(instant))
  return `${fmtShort(t)}, ${hm(t)}`
}

const reasonOf = (err: unknown) => (err instanceof Error ? err.message : String(err))

type Loading = { step: 'loading' } | { step: 'failed'; reason: string } | { step: 'ready'; versions: NoteVersion[] }

interface Props {
  noteKey: string
  /** The note as the page knows it; null while it is empty */
  note: SessionNote | null
  notes: Notes
  onClose: () => void
}

/**
 * A note's versions in its card, newest first: each names when its text was written, whether a clear took it, and how
 * many of its lines the note no longer has; the one picked is shown rendered, and Restore makes it the note again.
 */
export function NoteHistory({ noteKey, note, notes, onClose }: Props) {
  const [loading, setLoading] = useState<Loading>({ step: 'loading' })
  const [picked, setPicked] = useState<number | null>(null)
  const [restoring, setRestoring] = useState(false)
  const [outcome, setOutcome] = useState<{ ok: true } | { ok: false; reason: string } | null>(null)
  const titleId = useId()
  const { versions: load } = notes.source

  async function reload() {
    if (!load) return
    setLoading({ step: 'loading' })
    try {
      const versions = await load(noteKey)
      setLoading({ step: 'ready', versions })
      setPicked(versions[0]?.revision ?? null)
    } catch (err) {
      setLoading({ step: 'failed', reason: reasonOf(err) })
    }
  }

  // Read again whenever the note moves: the editor's last save, a restore, or a line from another device each keeps a
  // version the list would otherwise lack.
  const revision = note?.revision ?? 0
  useEffect(() => {
    void reload()
    // `reload` reads only the key and the source.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [noteKey, revision])

  const versions = loading.step === 'ready' ? loading.versions : []
  const shown = versions.find((v) => v.revision === picked) ?? null
  const current = note?.markdown ?? ''

  async function restore(version: NoteVersion) {
    if (!notes.restore) return
    setRestoring(true)
    setOutcome(null)
    try {
      await notes.restore(noteKey, version.revision)
      setOutcome({ ok: true })
    } catch (err) {
      setOutcome({ ok: false, reason: reasonOf(err) })
    } finally {
      setRestoring(false)
    }
  }

  return (
    <section className="grid min-w-0 gap-2.5 rounded-[10px] border border-line px-3.5 py-3" aria-labelledby={titleId}>
      <div className="flex items-center gap-2">
        <h4 id={titleId} className="text-[13px] font-semibold">
          {m.notes_history_title()}
        </h4>
        <Button
          className="ml-auto px-2 py-1 text-[13px]"
          icon={<X size={14} aria-hidden />}
          aria-label={m.notes_history_close()}
          onClick={onClose}
        />
      </div>
      <p className="text-[12.5px] text-muted">
        {m.notes_history_hint({ minutes: VERSION_GAP_MS / 60_000, days: VERSION_DAYS })}
      </p>
      {loading.step === 'loading' && (
        <p className="text-[13px] text-muted" role="status">
          {m.notes_history_loading()}
        </p>
      )}
      {loading.step === 'failed' && (
        <p className="flex flex-wrap items-center gap-2 text-[13px] text-today-ink" role="alert">
          {m.notes_history_failed({ reason: loading.reason })}
          <Button className="px-2.5 py-1 text-[13px]" onClick={() => void reload()}>
            {m.notes_retry()}
          </Button>
        </p>
      )}
      {loading.step === 'ready' && !versions.length && <p className="text-[13px]">{m.notes_history_empty()}</p>}
      {versions.length > 0 && (
        <ul className="grid gap-1" aria-label={m.notes_history_versions()}>
          {versions.map((v) => {
            const gone = linesGone(v.markdown, current)
            const on = v.revision === picked
            return (
              <li key={v.revision}>
                <button
                  type="button"
                  aria-pressed={on}
                  className={`flex w-full flex-wrap items-baseline gap-x-2 rounded-lg border px-2.5 py-1.5 text-left text-[13.5px] ${
                    on ? 'border-focus bg-surface-2' : 'border-line hover:bg-surface-2'
                  }`}
                  onClick={() => setPicked(v.revision)}
                >
                  <span className="font-medium">{writtenAt(v.updated)}</span>
                  {v.cleared && <span className="text-today-ink">{m.notes_version_cleared()}</span>}
                  {gone > 0 && (
                    <span className="ml-auto text-[12.5px] text-muted">{m.notes_version_gone({ count: gone })}</span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {shown && (
        <div
          role="region"
          aria-label={m.notes_version_preview({ time: writtenAt(shown.updated) })}
          className="max-h-72 min-w-0 overflow-y-auto rounded-[10px] bg-surface-2 px-3.5 py-3 text-[14px]/[1.55]"
        >
          <MarkdownText text={shown.markdown} />
        </div>
      )}
      {shown && notes.restore && (
        <Button
          primary
          className="flex items-center gap-1.5 justify-self-start px-3 py-1.5 text-[13.5px]"
          icon={<RotateCcw size={14} aria-hidden />}
          label={m.notes_restore_version()}
          disabled={restoring || shown.markdown === current}
          onClick={() => void restore(shown)}
        />
      )}
      <p className="text-[13px]" role="status">
        {outcome?.ok ? m.notes_restored() : ''}
      </p>
      {outcome && !outcome.ok && (
        <p className="text-[13px] text-today-ink" role="alert">
          {m.notes_history_failed({ reason: outcome.reason })}
        </p>
      )}
    </section>
  )
}
