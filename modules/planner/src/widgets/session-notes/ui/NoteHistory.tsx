import { fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { hm, toMinsk } from '@lc/plan-domain'
import { VERSION_DAYS, VERSION_GAP_MS, linesGone, type NoteVersion, type SessionNote } from '@lc/plan-domain/notes'
import { Button, RotateCcw, X } from '@lc/ui'
import { useEffect, useId, useRef, useState } from 'react'

import { MarkdownText } from '../../../shared/ui'
import type { Notes } from '../model/use-notes'

/** When a text was written, in Minsk time: `14 дек, 14:32`, or `14 дек, 14:32:40` with its seconds. */
export const writtenAt = (instant: string, seconds = false) => {
  const at = Date.parse(instant)
  const t = toMinsk(at)
  // Minsk is a whole number of hours from UTC, so the seconds are the instant's own.
  const ss = seconds ? `:${String(new Date(at).getUTCSeconds()).padStart(2, '0')}` : ''
  return `${fmtShort(t)}, ${hm(t)}${ss}`
}

/** Each version's time: with seconds where another listed version was written in the same minute. */
function timesOf(versions: readonly NoteVersion[]): string[] {
  const minutes = versions.map((v) => writtenAt(v.updated))
  return versions.map((v, i) =>
    minutes.filter((minute) => minute === minutes[i]).length > 1 ? writtenAt(v.updated, true) : (minutes[i] ?? ''),
  )
}

const reasonOf = (err: unknown) => (err instanceof Error ? err.message : String(err))

/** Where reading the versions is; the versions last read stay listed while they are read again. */
type Loading = { step: 'loading' } | { step: 'failed'; reason: string } | { step: 'ready' }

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
  const [versions, setVersions] = useState<NoteVersion[] | null>(null)
  const [picked, setPicked] = useState<number | null>(null)
  const said = useRef<HTMLParagraphElement>(null)
  const [restoring, setRestoring] = useState(false)
  const [outcome, setOutcome] = useState<{ ok: true } | { ok: false; reason: string } | null>(null)
  const titleId = useId()
  const { versions: load } = notes.source

  async function reload() {
    if (!load) return
    setLoading({ step: 'loading' })
    try {
      const read = await load(noteKey)
      setVersions(read)
      setLoading({ step: 'ready' })
      // The version picked stays picked while it is listed, so a restore does not move the selection.
      setPicked((now) => (read.some((v) => v.revision === now) ? now : (read[0]?.revision ?? null)))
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

  const listed = versions ?? []
  const times = timesOf(listed)
  const shown = listed.find((v) => v.revision === picked) ?? null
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
      // The Restore button is disabled once the note is the version: focus goes to what the restore did.
      said.current?.focus()
    }
  }

  return (
    <section className="grid min-w-0 gap-2.5 rounded-[10px] border border-line px-3.5 py-3" aria-labelledby={titleId}>
      <div className="flex items-center gap-2">
        <h4 id={titleId} className="text-[0.8125rem] font-semibold">
          {m.notes_history_title()}
        </h4>
        <Button
          className="ml-auto px-2 py-1 text-[0.8125rem]"
          icon={<X size={14} aria-hidden />}
          aria-label={m.notes_history_close()}
          onClick={onClose}
        />
      </div>
      <p className="text-[0.78125rem] text-muted">
        {m.notes_history_hint({ minutes: VERSION_GAP_MS / 60_000, days: VERSION_DAYS })}
      </p>
      {loading.step === 'loading' && versions === null && (
        <p className="text-[0.8125rem] text-muted" role="status">
          {m.notes_history_loading()}
        </p>
      )}
      {loading.step === 'failed' && (
        <p className="flex flex-wrap items-center gap-2 text-[0.8125rem] text-today-ink" role="alert">
          {m.notes_history_failed({ reason: loading.reason })}
          <Button className="px-2.5 py-1 text-[0.8125rem]" onClick={() => void reload()}>
            {m.notes_retry()}
          </Button>
        </p>
      )}
      {loading.step === 'ready' && !listed.length && <p className="text-[0.8125rem]">{m.notes_history_empty()}</p>}
      {listed.length > 0 && (
        <ul className="grid gap-1" aria-label={m.notes_history_versions()} aria-busy={loading.step === 'loading'}>
          {listed.map((v, i) => {
            const gone = linesGone(v.markdown, current)
            const on = v.revision === picked
            return (
              <li key={v.revision}>
                <button
                  type="button"
                  aria-pressed={on}
                  className={`flex w-full flex-wrap items-baseline gap-x-2 rounded-lg border px-2.5 py-1.5 text-left text-[0.84375rem] ${
                    on ? 'border-focus bg-surface-2' : 'border-line hover:bg-surface-2'
                  }`}
                  onClick={() => setPicked(v.revision)}
                >
                  <span className="font-medium">{times[i]}</span>
                  {v.cleared && <span className="text-today-ink">{m.notes_version_cleared()}</span>}
                  {gone > 0 && (
                    <span className="ml-auto text-[0.78125rem] text-muted">
                      {m.notes_version_gone({ count: gone })}
                    </span>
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
          className="max-h-72 min-w-0 overflow-y-auto rounded-[10px] bg-surface-2 px-3.5 py-3 text-[0.875rem]/[1.55]"
        >
          <MarkdownText text={shown.markdown} />
        </div>
      )}
      {shown && notes.restore && (
        <Button
          primary
          className="flex items-center gap-1.5 justify-self-start px-3 py-1.5 text-[0.84375rem]"
          icon={<RotateCcw size={14} aria-hidden />}
          label={m.notes_restore_version()}
          disabled={restoring || shown.markdown === current}
          onClick={() => void restore(shown)}
        />
      )}
      <p
        ref={said}
        tabIndex={-1}
        className={`text-[0.8125rem] outline-none ${outcome && !outcome.ok ? 'text-today-ink' : ''}`}
        role="status"
      >
        {outcome && (outcome.ok ? m.notes_restored() : m.notes_history_failed({ reason: outcome.reason }))}
      </p>
    </section>
  )
}
