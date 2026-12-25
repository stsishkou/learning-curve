import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal, type Plan, type PlanEvent } from '@lc/plan-domain'
import {
  NOTE_SECTIONS,
  connectedKeys,
  noteHeading,
  noteKeyOf,
  prepFor,
  sessionOfKey,
  type LastTime,
} from '@lc/plan-domain/notes'
import { Button, History, Pencil } from '@lc/ui'
import { useId, useState } from 'react'

import { MarkdownText } from '../../../shared/ui'
import type { Notes } from '../model/use-notes'
import { noteLocale } from '../model/use-notes'
import { NoteEditor } from './NoteEditor'
import { NoteHistory } from './NoteHistory'
import { RecallQuestions } from './RecallQuestions'
import { TutorPrompt } from './TutorPrompt'

const dayOf = (local: string) => fmtDay(parseLocal(local))

/** Where the last connected session said to start: shown where a session opens. */
export function LastTimeNote({ last, compact = false }: { last: LastTime; compact?: boolean }) {
  return (
    <section
      className="grid gap-1 rounded-[10px] border border-focus/40 bg-surface-2 px-3.5 py-2.5"
      aria-label={m.notes_from_last_time()}
    >
      <p className="text-[0.78125rem] text-muted">
        <span className="font-semibold text-ink">{m.notes_from_last_time()}</span> ·{' '}
        {m.notes_from_session({ title: last.title, date: dayOf(last.start) })}
      </p>
      <MarkdownText
        className={compact ? 'max-h-[4.5em] overflow-hidden text-[0.8125rem]/[1.5]' : 'text-[0.875rem]/[1.5]'}
        text={last.text}
      />
    </section>
  )
}

interface Props {
  plan: Plan
  /** A session: other events have no notes */
  event: PlanEvent
  notes: Notes
  /** The card is expanded: the editor and the rendered note side by side */
  expanded: boolean
}

/** What the note's place in the card shows: the note, its editor, or its history. */
type Mode = 'view' | 'edit' | 'history'

/**
 * A session's notes in its card: what the last connected session left for this one, this session's note (rendered,
 * with Edit and History), and the notes of the sessions connected to it, folded.
 */
export function SessionNotes({ plan, event, notes, expanded }: Props) {
  const [mode, setMode] = useState<Mode>('view')
  const editing = mode === 'edit'
  const titleId = useId()
  const historyId = useId()
  const key = noteKeyOf(event)
  const note = notes.byKey.get(key) ?? null
  const prep = prepFor(plan, notes.byKey, event.uid)
  const others = connectedKeys(plan, event.uid).flatMap((k) => {
    const written = notes.byKey.get(k)
    const session = sessionOfKey(plan, k)
    return written && session && written.markdown.trim() ? [{ key: k, session, note: written }] : []
  })
  // A review has no note of its own to draft questions from: its module's notes are what it goes back to.
  const promptNote =
    event.kind === 'review' && !note?.markdown.trim()
      ? others.map((o) => o.note.markdown.trim()).join('\n\n')
      : (note?.markdown ?? '')
  const size = expanded ? 'text-[0.9375rem]/[1.6]' : 'text-[0.875rem]/[1.55]'
  return (
    <div className="mt-3.5 grid gap-2.5">
      {prep?.last && <LastTimeNote last={prep.last} />}
      <RecallQuestions
        items={prep?.questions ?? []}
        review={event.kind === 'review'}
        onAnswer={notes.canWrite ? (item, verdict) => notes.recall(event.uid, item.key, item.text, verdict) : undefined}
      />
      <section className="grid gap-1.5" aria-labelledby={titleId}>
        <div className="flex items-center gap-2">
          <h3 id={titleId} className="text-[0.8125rem] font-semibold">
            {m.notes_title()}
          </h3>
          {notes.source.versions && (
            <Button
              id={historyId}
              className="ml-auto flex items-center gap-1.5 px-2.5 py-1 text-[0.8125rem]"
              aria-pressed={mode === 'history'}
              icon={<History size={14} aria-hidden />}
              label={m.notes_history()}
              onClick={() => setMode((now) => (now === 'history' ? 'view' : 'history'))}
            />
          )}
          {notes.canWrite && (
            <Button
              className={`${notes.source.versions ? '' : 'ml-auto '}flex items-center gap-1.5 px-2.5 py-1 text-[0.8125rem]`}
              aria-pressed={editing}
              icon={editing ? undefined : <Pencil size={14} aria-hidden />}
              label={editing ? m.notes_done_editing() : m.notes_edit()}
              onClick={() => setMode((now) => (now === 'edit' ? 'view' : 'edit'))}
            />
          )}
        </div>
        {mode === 'history' ? (
          <NoteHistory
            noteKey={key}
            note={note}
            notes={notes}
            onClose={() => {
              setMode('view')
              // The panel and its close button go away: focus returns to the button that opened it.
              document.getElementById(historyId)?.focus()
            }}
          />
        ) : editing ? (
          <NoteEditor
            noteKey={key}
            note={note}
            onSave={notes.save}
            label={m.notes_editor_label({ title: event.title })}
            wide={expanded}
          />
        ) : note?.markdown.trim() ? (
          <div className={`rounded-[10px] bg-surface-2 px-3.5 py-3 ${size} ${expanded ? 'max-w-[75ch]' : ''}`}>
            <MarkdownText text={note.markdown} />
          </div>
        ) : (
          <p className="text-[0.8125rem] text-muted">
            {m.notes_empty({
              sections: NOTE_SECTIONS.map((section) => noteHeading(section, noteLocale())).join(' · '),
            })}
          </p>
        )}
        <TutorPrompt plan={plan} event={event} note={promptNote} />
      </section>
      {others.some((o) => o.key !== key) && (
        <details className="group rounded-[10px] border border-line px-3.5 py-2">
          <summary className="cursor-pointer text-[0.8125rem] font-semibold">
            {m.notes_connected({ count: others.length })}
          </summary>
          <ol className="mt-2 grid gap-3">
            {others.map((o) => (
              <li key={o.key} className="grid gap-1" aria-current={o.key === key ? 'true' : undefined}>
                <p className="text-[0.78125rem] text-muted">
                  <span className={o.key === key ? 'font-semibold text-ink' : 'text-ink'}>{o.session.title}</span> ·{' '}
                  {dayOf(o.session.start)}
                  {o.key === key && ` · ${m.notes_this_session()}`}
                </p>
                {o.key !== key && <MarkdownText className="text-[0.84375rem]/[1.5]" text={o.note.markdown} />}
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  )
}
