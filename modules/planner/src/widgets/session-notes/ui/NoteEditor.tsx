import { m } from '@lc/i18n/messages'
import { NOTE_SECTIONS, noteHeading, writeIn, type NoteSection, type SessionNote } from '@lc/plan-domain/notes'
import { Button } from '@lc/ui'
import { useEffect, useRef, useState } from 'react'

import { MarkdownText } from '../../../shared/ui'
import { loadMarkdownEditor } from '../lib/load-markdown-editor'
import type { MarkdownEditor } from '../lib/markdown-editor'
import type { NoteSaved } from '../model/source'
import { noteLocale } from '../model/use-notes'

/** How long typing pauses before the note is saved */
export const SAVE_PAUSE_MS = 800

type Status =
  | { kind: 'saved' }
  | { kind: 'dirty' }
  | { kind: 'saving' }
  | { kind: 'failed'; reason: string }
  | { kind: 'conflict'; theirs: SessionNote | null }

interface Props {
  noteKey: string
  /** The note as the page knows it; null while nothing is written */
  note: SessionNote | null
  onSave: (key: string, markdown: string, revision: number) => Promise<NoteSaved>
  /** What the editor is for, read out by a screen reader */
  label: string
  /** Put the editor and the rendered note side by side */
  wide?: boolean | undefined
}

/** The template's headings in the page's language: shown while the note is empty, never stored. */
export const templateHint = () =>
  NOTE_SECTIONS.map((section) => `## ${noteHeading(section, noteLocale())}`).join('\n\n')

/**
 * A session's note as Markdown source: it saves itself when typing pauses, when the editor loses focus and when it
 * closes, each time over the revision it was read at. When the note changed elsewhere meanwhile, both texts stay
 * until the person keeps theirs or takes the other.
 */
export function NoteEditor({ noteKey, note, onSave, label, wide = false }: Props) {
  const [text, setText] = useState(note?.markdown ?? '')
  const [status, setStatus] = useState<Status>({ kind: 'saved' })
  const [ready, setReady] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const editor = useRef<MarkdownEditor | null>(null)
  // What the next save sends and over which revision: refs, so the editor's handlers and a save on close, made with
  // the first render, see the latest.
  const latest = useRef({
    text: note?.markdown ?? '',
    base: note?.revision ?? 0,
    dirty: false,
    saving: false,
    conflict: false,
  })
  const store = useRef(onSave)
  store.current = onSave
  const timer = useRef<number | undefined>(undefined)
  // Read anew after a wait: typing may have changed it meanwhile.
  const typedSince = (): boolean => latest.current.dirty

  async function save() {
    window.clearTimeout(timer.current)
    const now = latest.current
    if (!now.dirty || now.saving || now.conflict) return
    now.saving = true
    now.dirty = false
    const sent = now.text
    setStatus({ kind: 'saving' })
    try {
      const saved = await store.current(noteKey, sent, now.base)
      if (!saved.ok) {
        now.dirty = true
        now.conflict = true
        setStatus({ kind: 'conflict', theirs: saved.note })
        return
      }
      now.base = saved.note?.revision ?? 0
      if (typedSince()) {
        setStatus({ kind: 'dirty' })
        schedule()
      } else {
        setStatus({ kind: 'saved' })
      }
    } catch (err) {
      now.dirty = true
      setStatus({ kind: 'failed', reason: err instanceof Error ? err.message : String(err) })
    } finally {
      now.saving = false
    }
  }

  function schedule() {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void save(), SAVE_PAUSE_MS)
  }

  function changed(next: string) {
    latest.current.text = next
    latest.current.dirty = true
    setText(next)
    if (latest.current.conflict) return
    setStatus({ kind: 'dirty' })
    schedule()
  }

  // One editor per note; it saves what is left when the card closes.
  useEffect(() => {
    let alive = true
    async function mount() {
      const { mountMarkdownEditor } = await loadMarkdownEditor()
      if (!alive || !host.current) return
      editor.current = mountMarkdownEditor(host.current, {
        text: latest.current.text,
        label,
        hint: templateHint(),
        onChange: changed,
        onBlur: () => void save(),
      })
      setReady(true)
      editor.current.focus()
    }
    void mount()
    return () => {
      alive = false
      editor.current?.destroy()
      editor.current = null
      setReady(false)
      void save()
    }
    // The editor is made once per note: `label` and the handlers read refs.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [noteKey])

  // A newer note read while nothing here waits to be saved replaces the text.
  useEffect(() => {
    const now = latest.current
    if (!note || now.dirty || now.saving || note.revision <= now.base) return
    now.text = note.markdown
    now.base = note.revision
    setText(note.markdown)
    editor.current?.replace(note.markdown)
  }, [note])

  function writeInSection(section: NoteSection) {
    const next = writeIn(latest.current.text, section, noteLocale())
    editor.current?.replace(next.markdown, next.at)
    editor.current?.focus()
    changed(next.markdown)
  }

  function keepMine(theirs: SessionNote | null) {
    latest.current = { ...latest.current, base: theirs?.revision ?? 0, dirty: true, conflict: false }
    void save()
  }

  function takeTheirs(theirs: SessionNote | null) {
    const markdown = theirs?.markdown ?? ''
    latest.current = { ...latest.current, text: markdown, base: theirs?.revision ?? 0, dirty: false, conflict: false }
    setText(markdown)
    editor.current?.replace(markdown)
    setStatus({ kind: 'saved' })
  }

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-1.5 text-[0.78125rem]">
        <span className="text-muted">{m.notes_write_in()}</span>
        {NOTE_SECTIONS.map((section) => (
          <button
            key={section}
            type="button"
            className="rounded-md border border-line px-2 py-0.5 hover:bg-surface-2"
            onClick={() => writeInSection(section)}
          >
            {noteHeading(section, noteLocale())}
          </button>
        ))}
        <span className="ml-auto text-muted" role="status">
          {status.kind === 'saving'
            ? m.notes_saving()
            : status.kind === 'dirty'
              ? m.notes_unsaved()
              : status.kind === 'saved'
                ? m.notes_saved()
                : ''}
        </span>
      </div>
      <div className={wide ? 'grid gap-3 lg:grid-cols-2' : 'grid'}>
        <div className="min-h-[9em] rounded-[10px] border border-line">
          <div ref={host} />
          {/* The text until the editor has loaded */}
          {!ready && <pre className="p-3 font-mono text-[0.875rem] whitespace-pre-wrap text-muted">{text}</pre>}
        </div>
        {wide && (
          <div
            className="rounded-[10px] bg-surface-2 px-3.5 py-3 text-[0.90625rem]/[1.55]"
            aria-label={m.notes_preview()}
          >
            {text.trim() ? <MarkdownText text={text} /> : <p className="text-muted">{m.notes_empty_preview()}</p>}
          </div>
        )}
      </div>
      {status.kind === 'failed' && (
        <p className="flex flex-wrap items-center gap-2 text-[0.8125rem] text-today-ink" role="alert">
          {m.notes_save_failed({ reason: status.reason })}
          <Button className="px-2.5 py-1 text-[0.8125rem]" onClick={() => void save()}>
            {m.notes_retry()}
          </Button>
        </p>
      )}
      {status.kind === 'conflict' && (
        <div className="grid gap-2 rounded-[10px] border border-today/50 px-3 py-2.5 text-[0.8125rem]" role="alert">
          <p>{m.notes_conflict()}</p>
          <div className="max-h-48 overflow-y-auto rounded-lg bg-surface-2 px-3 py-2">
            {status.theirs?.markdown.trim() ? (
              <MarkdownText text={status.theirs.markdown} />
            ) : (
              <p className="text-muted">{m.notes_conflict_removed()}</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button className="px-2.5 py-1 text-[0.8125rem]" onClick={() => keepMine(status.theirs)}>
              {m.notes_keep_mine()}
            </Button>
            <Button className="px-2.5 py-1 text-[0.8125rem]" onClick={() => takeTheirs(status.theirs)}>
              {m.notes_take_theirs()}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
