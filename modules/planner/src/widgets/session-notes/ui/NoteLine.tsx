import { m } from '@lc/i18n/messages'
import type { Plan } from '@lc/plan-domain'
import { afterFinish, noteHeading, type NoteSection } from '@lc/plan-domain/notes'
import { Button, INPUT } from '@lc/ui'
import { useEffect, useId, useState } from 'react'

import type { Notes } from '../model/use-notes'
import { noteLocale } from '../model/use-notes'

/** How long the word that a line went in stays */
const ADDED_MS = 2500

/** One line typed into a field and appended to a section of a session's note, the server adding the time. */
function useLine(notes: Notes, uid: string, section: NoteSection) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  /** Appends the line; true once it is stored, so the field can close. */
  async function send(): Promise<boolean> {
    const line = text.trim()
    if (!line || sending) return false
    setSending(true)
    setError('')
    try {
      await notes.append(uid, section, line)
      setText('')
      return true
    } catch (err) {
      setError(m.notes_save_failed({ reason: err instanceof Error ? err.message : String(err) }))
      return false
    } finally {
      setSending(false)
    }
  }
  return { text, setText, sending, error, send }
}

/** While a session is timed: a line goes under Done, with the time, and the field is ready for the next. */
export function TimedNoteLine({ notes, uid }: { notes: Notes; uid: string }) {
  const line = useLine(notes, uid, 'done')
  const [added, setAdded] = useState(false)
  useEffect(() => {
    if (!added) return undefined
    const timer = setTimeout(() => setAdded(false), ADDED_MS)
    return () => clearTimeout(timer)
  }, [added])
  async function add() {
    setAdded(await line.send())
  }
  return (
    <form
      className="grid w-full max-w-[520px] gap-1"
      onSubmit={(e) => {
        e.preventDefault()
        void add()
      }}
    >
      <div className="flex items-center gap-2">
        <input
          className={`${INPUT} min-w-0 flex-1 text-[0.875rem]`}
          aria-label={m.notes_line_label()}
          placeholder={m.notes_line_placeholder({ section: noteHeading('done', noteLocale()) })}
          value={line.text}
          onChange={(e) => {
            line.setText(e.target.value)
            setAdded(false)
          }}
        />
        <Button type="submit" disabled={!line.text.trim() || line.sending} label={m.notes_line_add()} />
      </div>
      <p className="min-h-4 text-left text-[0.78125rem] text-muted" role="status">
        {line.error || (added && m.notes_line_added())}
      </p>
    </form>
  )
}

interface PromptProps {
  notes: Notes
  plan: Plan
  /** The session Finish just logged */
  uid: string
  /** The line is stored, or skipped */
  onClose: () => void
}

/**
 * After Finish, one optional line: where to start next time in the middle of a module, its key thing at its last
 * part. Enter stores it, Esc or Skip leaves the note as it is; the time is logged either way.
 */
export function FinishNotePrompt({ notes, plan, uid, onClose }: PromptProps) {
  const section = afterFinish(plan, uid) ?? 'next'
  const line = useLine(notes, uid, section)
  const id = useId()
  async function keep() {
    if (await line.send()) onClose()
  }
  return (
    <form
      className="grid w-full max-w-[520px] gap-1.5 rounded-xl bg-surface-2 p-3 text-left"
      onSubmit={(e) => {
        e.preventDefault()
        void keep()
      }}
    >
      <label htmlFor={id} className="text-[0.875rem] font-medium">
        {section === 'key' ? m.notes_finish_key() : m.notes_finish_next()}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          // Finish was the last press: the line is the one thing asked next.
          // oxlint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          // The card is the field's own surface-2: on it the field takes the page's surface, or only its border shows.
          className={`${INPUT} min-w-0 flex-1 bg-surface text-[0.875rem]`}
          value={line.text}
          onChange={(e) => line.setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return
            e.preventDefault()
            onClose()
          }}
        />
        <Button type="submit" primary disabled={!line.text.trim() || line.sending} label={m.notes_line_add()} />
        <Button onClick={onClose}>{m.notes_skip()}</Button>
      </div>
      <p className="text-[0.78125rem] text-muted" role={line.error ? 'alert' : undefined}>
        {line.error || m.notes_finish_hint()}
      </p>
    </form>
  )
}
