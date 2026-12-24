import { fmtDuration } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { sessionBrief, type PlanChange, type PlanEvent } from '@lc/plan-domain'
import { Button, ExternalLink, INPUT } from '@lc/ui'
import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { flushSync } from 'react-dom'

import { MarkdownText } from './Markdown'

type GoalDecide = Extract<PlanChange, { type: 'goal.decide' }>

interface Props {
  event: Pick<PlanEvent, 'uid' | 'title' | 'description' | 'goalDraft'>
  /**
   * `focus` and `card` show the whole brief; `line` only the goal, in at most two lines; `compact` the goal in one line and
   * the row of place and links, with no frame, for the side panel's small card
   */
  density: 'focus' | 'card' | 'line' | 'compact'
  /** Shows Open module and Open course; the card has a button of its own */
  links?: boolean | undefined
  /** Present for a person who can edit: answers the drafted goal with one `goal.decide`, rejecting with the reason */
  onDecide?: ((change: GoalDecide) => Promise<void>) | undefined
}

const LINK = 'hit inline-flex items-center gap-1 text-focus hover:underline'
const MINUTE = 60_000

/** What a session's text says before it starts: its goal or a draft waiting, its lines, its place, its links. */
export function SessionBrief({ event, density, links = false, onDecide }: Props) {
  // A kept draft takes its buttons away; the brief, which now shows the goal, takes the focus they had.
  const root = useRef<HTMLElement>(null)
  const brief = sessionBrief(event)
  const draft = event.goalDraft
  if (density === 'line') {
    return brief.goal ? (
      <span className="line-clamp-2 text-[0.78125rem]/[1.45] text-muted">
        {m.brief_goal_line({ goal: brief.goal })}
      </span>
    ) : null
  }
  const place = [
    brief.part ? m.brief_part({ index: brief.part.index, count: brief.part.count }) : '',
    brief.moduleMinutes ? m.brief_module_length({ time: fmtDuration(brief.moduleMinutes * MINUTE) }) : '',
  ].filter(Boolean)
  const anchors = links
    ? [
        ...(brief.moduleUrl ? [{ href: brief.moduleUrl, label: m.open_module() }] : []),
        ...(brief.courseUrl ? [{ href: brief.courseUrl, label: m.open_course() }] : []),
      ]
    : []
  const footer = (place.length > 0 || anchors.length > 0) && (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.78125rem] text-muted tabular-nums">
      {place.length > 0 && <span>{place.join(' · ')}</span>}
      {anchors.map(({ href, label }) => (
        <a key={href} className={LINK} href={href} target="_blank" rel="noreferrer">
          {label} <ExternalLink size={13} aria-hidden />
        </a>
      ))}
    </p>
  )
  // A draft waiting needs its buttons, which the compact brief has no room for: it shows the whole brief then.
  if (density === 'compact' && draft === undefined) {
    if (!brief.goal && !footer) return null
    return (
      <div className="grid gap-1">
        {brief.goal && (
          <span className="line-clamp-1 text-[0.78125rem]/[1.45] text-muted" title={brief.goal}>
            {m.brief_goal_line({ goal: brief.goal })}
          </span>
        )}
        {footer}
      </div>
    )
  }
  // Without a goal, a line or a draft there is nothing to read: the place and the links stay, in one row.
  if (!brief.goal && !brief.lines.length && draft === undefined) {
    return footer || null
  }
  const size = density === 'focus' ? 'text-[0.90625rem]/[1.5]' : 'text-[0.875rem]/[1.5]'
  return (
    <section
      ref={root}
      tabIndex={-1}
      className={`grid gap-1.5 rounded-[10px] border border-line-soft bg-surface-2 px-3.5 py-2.5 text-left ${size}`}
      aria-label={m.brief_title()}
    >
      {brief.goal && (
        <p>
          <span className="font-semibold">{m.brief_done_when()}:</span> {brief.goal}
        </p>
      )}
      {draft !== undefined && (
        <DraftGoal uid={event.uid} draft={draft} onDecide={onDecide} onKept={() => root.current?.focus()} />
      )}
      {brief.lines.length > 0 && <MarkdownText className="text-muted" text={brief.lines.join('\n')} />}
      {footer}
    </section>
  )
}

interface DraftProps {
  uid: string
  draft: string
  onDecide: Props['onDecide']
  /** After a goal is kept */
  onKept: () => void
}

/** A goal an agent drafted: Keep, Edit and Drop for a person who can edit, the text alone for anyone else. */
function DraftGoal({ uid, draft, onDecide, onKept }: DraftProps) {
  const ids = useId()
  const editButton = useRef<HTMLButtonElement>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function answer(change: GoalDecide) {
    if (!onDecide) return
    setBusy(true)
    setError('')
    try {
      await onDecide(change)
      setEditing(null)
      if (change.keep.length) onKept()
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(false)
    }
  }
  const keep = (goal: string) => void answer({ type: 'goal.decide', keep: [{ uid, goal: goal.trim() }], drop: [] })
  const drop = () => void answer({ type: 'goal.decide', keep: [], drop: [uid] })
  // The field and its buttons go with the edit; the focus goes back to the button that began it.
  const cancel = () => {
    flushSync(() => setEditing(null))
    editButton.current?.focus()
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && editing?.trim()) {
      e.preventDefault()
      keep(editing)
    }
    if (e.key === 'Escape') {
      // The field's Esc cancels the edit, not the dialog around it.
      e.stopPropagation()
      cancel()
    }
  }

  return (
    <div className="grid gap-1.5 rounded-lg border border-dashed border-focus/50 px-3 py-2">
      <p id={`${ids}-title`} className="text-[0.78125rem] font-semibold text-muted">
        {m.brief_draft_title()}
      </p>
      {editing === null ? (
        <p>«{draft}»</p>
      ) : (
        <input
          className={INPUT}
          aria-labelledby={`${ids}-title`}
          maxLength={300}
          autoComplete="off"
          enterKeyHint="done"
          // oxlint-disable-next-line jsx-a11y/no-autofocus -- the field replaces the button that was just pressed
          autoFocus
          value={editing}
          disabled={busy}
          onChange={(e) => setEditing(e.target.value)}
          onKeyDown={onKey}
        />
      )}
      {onDecide && (
        <div className="flex flex-wrap gap-2 text-[0.8125rem]">
          {editing === null ? (
            <>
              <Button className="py-1.5!" disabled={busy} onClick={() => keep(draft)}>
                {m.brief_keep()}
              </Button>
              <Button ref={editButton} className="py-1.5!" disabled={busy} onClick={() => setEditing(draft)}>
                {m.brief_edit_goal()}
              </Button>
              <Button className="py-1.5!" disabled={busy} onClick={drop}>
                {m.brief_drop()}
              </Button>
            </>
          ) : (
            <>
              <Button className="py-1.5!" primary disabled={busy || !editing.trim()} onClick={() => keep(editing)}>
                {m.brief_keep()}
              </Button>
              <Button className="py-1.5!" disabled={busy} onClick={cancel}>
                {m.cancel()}
              </Button>
            </>
          )}
        </div>
      )}
      {error && (
        <p className="text-[0.8125rem] text-today-ink" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
