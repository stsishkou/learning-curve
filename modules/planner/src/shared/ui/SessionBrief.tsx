import { fmtDuration } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { sessionBrief, type PlanChange, type PlanEvent } from '@lc/plan-domain'
import { Button, ExternalLink, INPUT } from '@lc/ui'
import { useId, useState, type KeyboardEvent } from 'react'

import { MarkdownText } from './Markdown'

type GoalDecide = Extract<PlanChange, { type: 'goal.decide' }>

interface Props {
  event: Pick<PlanEvent, 'uid' | 'title' | 'description' | 'goalDraft'>
  /** `focus` and `card` show the whole brief; `line` only the goal, in at most two lines */
  density: 'focus' | 'card' | 'line'
  /** Shows Open module and Open course; the card has a button of its own */
  links?: boolean | undefined
  /** Present for a person who can edit: answers the drafted goal with one `goal.decide`, rejecting with the reason */
  onDecide?: ((change: GoalDecide) => Promise<void>) | undefined
}

const LINK = 'inline-flex items-center gap-1 text-focus hover:underline'
const MINUTE = 60_000

/** What a session's text says before it starts: its goal or a draft waiting, its lines, its place, its links. */
export function SessionBrief({ event, density, links = false, onDecide }: Props) {
  const brief = sessionBrief(event)
  const draft = event.goalDraft
  if (density === 'line') {
    return brief.goal ? (
      <span className="line-clamp-2 text-[12.5px]/[1.45] text-muted">{m.brief_goal_line({ goal: brief.goal })}</span>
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
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted tabular-nums">
      {place.length > 0 && <span>{place.join(' · ')}</span>}
      {anchors.map(({ href, label }) => (
        <a key={href} className={LINK} href={href} target="_blank" rel="noreferrer">
          {label} <ExternalLink size={13} aria-hidden />
        </a>
      ))}
    </p>
  )
  // Without a goal, a line or a draft there is nothing to read: the place and the links stay, in one row.
  if (!brief.goal && !brief.lines.length && draft === undefined) {
    return footer || null
  }
  const size = density === 'focus' ? 'text-[14.5px]/[1.5]' : 'text-[14px]/[1.5]'
  return (
    <section
      className={`grid gap-1.5 rounded-[10px] border border-line-soft bg-surface-2 px-3.5 py-2.5 text-left ${size}`}
      aria-label={m.brief_title()}
    >
      {brief.goal && (
        <p>
          <span className="font-semibold">{m.brief_done_when()}:</span> {brief.goal}
        </p>
      )}
      {draft !== undefined && <DraftGoal uid={event.uid} draft={draft} onDecide={onDecide} />}
      {brief.lines.length > 0 && <MarkdownText className="text-muted" text={brief.lines.join('\n')} />}
      {footer}
    </section>
  )
}

/** A goal an agent drafted: Keep, Edit and Drop for a person who can edit, the text alone for anyone else. */
function DraftGoal({ uid, draft, onDecide }: { uid: string; draft: string; onDecide: Props['onDecide'] }) {
  const ids = useId()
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
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(false)
    }
  }
  const keep = (goal: string) => void answer({ type: 'goal.decide', keep: [{ uid, goal: goal.trim() }], drop: [] })
  const drop = () => void answer({ type: 'goal.decide', keep: [], drop: [uid] })

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && editing?.trim()) {
      e.preventDefault()
      keep(editing)
    }
    if (e.key === 'Escape') {
      // The field's Esc cancels the edit, not the dialog around it.
      e.stopPropagation()
      setEditing(null)
    }
  }

  return (
    <div className="grid gap-1.5 rounded-lg border border-dashed border-focus/50 px-3 py-2">
      <p id={`${ids}-title`} className="text-[12.5px] font-semibold text-muted">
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
        <div className="flex flex-wrap gap-2 text-[13px]">
          {editing === null ? (
            <>
              <Button className="py-1.5!" disabled={busy} onClick={() => keep(draft)}>
                {m.brief_keep()}
              </Button>
              <Button className="py-1.5!" disabled={busy} onClick={() => setEditing(draft)}>
                {m.edit()}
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
              <Button className="py-1.5!" disabled={busy} onClick={() => setEditing(null)}>
                {m.cancel()}
              </Button>
            </>
          )}
        </div>
      )}
      {error && (
        <p className="text-[13px] text-today-ink" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
